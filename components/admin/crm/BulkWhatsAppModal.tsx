/**
 * BulkWhatsAppModal
 * Two ways to reach many contacts on WhatsApp:
 *  1. Approved template (recommended) — sends an approved Meta template to every contact via the
 *     WhatsApp Business API as a background campaign. Works for COLD contacts (24h window not open).
 *  2. Custom message — the legacy path: opens WhatsApp Web per lead with a pre-filled message.
 *     Only works reliably for contacts inside the 24h window; needs no template.
 */
import { useState, useEffect, useRef } from "react";
import { X, MessageCircle, AlertCircle, AlertTriangle, ExternalLink, Send, CheckCircle } from "lucide-react";
import { firestoreLeadActivitiesApi } from "../../../services/firestoreLeadActivities";
import { firestoreWhatsAppTemplatesApi } from "@/services/firestoreWhatsAppTemplates";
import { sendWhatsApp } from "@/services/whatsappService";
import { apiRequest } from "@/services/api";
import type { WhatsAppTemplate } from "@/types/whatsappTemplate";
import type { Lead } from "../../../types/lead";
import BulkActionProgress from "./BulkActionProgress";

interface BulkWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  leads: Lead[];
  userId: string;
  userName: string;
}

const WHATSAPP_DELAY_MS = 3000;
const CUSTOM = "__custom__";

interface CampaignResultRow {
  leadId: string | null;
  status: string | null;
  skipReason: string | null;
  error: string | null;
}
interface CampaignStatus {
  id: string;
  status: string | null;
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  error: string | null;
  results: CampaignResultRow[];
}

const SKIP_REASON_LABELS: Record<string, string> = {
  opted_out: "Opted out of WhatsApp",
  no_phone: "No phone number",
  no_opt_in: "Not opted in",
  marketing_category_disabled: "Marketing templates disabled",
};

export default function BulkWhatsAppModal({ isOpen, onClose, onSuccess, leads, userId, userName }: BulkWhatsAppModalProps) {
  const [approved, setApproved] = useState<WhatsAppTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(CUSTOM);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [campaignSending, setCampaignSending] = useState(false);
  const [campaign, setCampaign] = useState<CampaignStatus | null>(null);
  const pollAliveRef = useRef(false);

  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState({
    total: 0, processed: 0, success: 0, failed: 0,
    errors: [] as Array<{ id: string; error: string }>,
    status: "processing" as "processing" | "complete" | "error",
  });

  // Load approved templates when the modal opens (default to the first one if any exist).
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setNotice(null);
    firestoreWhatsAppTemplatesApi
      .listActive()
      .then((ts) => {
        const ok = ts.filter((t) => t.status === "APPROVED");
        setApproved(ok);
        setSelectedTemplateId(ok.length ? ok[0].id : CUSTOM);
      })
      .catch(() => setApproved([]));
  }, [isOpen]);

  const eligibleLeads = leads.filter((lead) => lead.phone && lead.phone.trim());
  const optedInLeads = eligibleLeads.filter((lead) => lead.whatsappOptIn);
  const notOptedInCount = eligibleLeads.length - optedInLeads.length;
  const noPhoneCount = leads.length - eligibleLeads.length;
  // The campaign worker skips explicit opt-outs (whatsappConsent.granted === false) —
  // show that BEFORE sending instead of silently dropping recipients in the background.
  const optedOutLeads = eligibleLeads.filter((lead) => lead.whatsappConsent?.granted === false);
  const sendableLeads = eligibleLeads.filter((lead) => lead.whatsappConsent?.granted !== false);
  const leadName = (id: string | null): string => {
    const l = id ? leads.find((x) => x.id === id) : undefined;
    return l ? `${l.firstName || ""} ${l.lastName || ""}`.trim() || l.email || id || "Unknown" : id || "Unknown";
  };
  const isTemplate = selectedTemplateId !== CUSTOM;
  const selectedTemplate = approved.find((t) => t.id === selectedTemplateId) || null;

  const processMessage = (msg: string, lead: Lead): string =>
    msg
      .replace(/\{\{firstName\}\}/g, lead.firstName || "there")
      .replace(/\{\{lastName\}\}/g, lead.lastName || "")
      .replace(/\{\{senderName\}\}/g, userName || "Lifeline Team");

  const generateWhatsAppURL = (phone: string, text: string): string => {
    const formattedPhone = phone.replace(/[^\d+]/g, "").replace(/^\+/, "");
    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
  };

  const handleTemplateChange = (id: string) => {
    setSelectedTemplateId(id);
    setError(null);
    setNotice(null);
  };

  // Poll the campaign until the background worker finishes, so the sender sees the real
  // per-recipient outcome (sent / skipped+reason / failed+error) — not just "queued".
  const pollCampaign = async (id: string) => {
    pollAliveRef.current = true;
    for (let attempt = 0; attempt < 60 && pollAliveRef.current; attempt++) {
      await new Promise((r) => setTimeout(r, 3000));
      if (!pollAliveRef.current) return;
      try {
        const c = await apiRequest<CampaignStatus>(`/whatsapp/campaigns/${id}`, { method: "GET", requireAuth: true });
        if (!pollAliveRef.current) return;
        setCampaign(c);
        if (c.status === "completed" || c.status === "failed") return;
      } catch {
        // transient — keep polling
      }
    }
  };
  useEffect(() => () => { pollAliveRef.current = false; }, []);
  useEffect(() => {
    if (!isOpen) { pollAliveRef.current = false; setCampaign(null); }
  }, [isOpen]);

  // ── Path 1: approved-template campaign (API, works for cold contacts) ──
  const handleSendCampaign = async () => {
    setError(null);
    if (!selectedTemplate) { setError("Pick an approved template."); return; }
    const leadIds = sendableLeads.map((l) => l.id);
    if (leadIds.length === 0) {
      setError(optedOutLeads.length > 0
        ? "All selected contacts with phone numbers have opted out of WhatsApp."
        : "None of the selected contacts have a phone number.");
      return;
    }
    setCampaignSending(true);
    try {
      const created = await apiRequest<{ id: string }>("/whatsapp/campaigns", {
        method: "POST",
        requireAuth: true,
        body: { name: `Bulk: ${selectedTemplate.displayName}`, templateId: selectedTemplate.id, leadIds },
      });
      setNotice(`Campaign started — ${leadIds.length} contact${leadIds.length > 1 ? "s" : ""} queued. Waiting for send results…`);
      onSuccess();
      void pollCampaign(created.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start the campaign.");
    } finally {
      setCampaignSending(false);
    }
  };

  // ── Path 2: custom message via WhatsApp Web (legacy) ──
  const handleSendCustom = async () => {
    setError(null);
    if (!message.trim()) { setError("Please enter a message."); return; }
    const targetLeads = optedInLeads.length > 0 ? optedInLeads : eligibleLeads;
    if (targetLeads.length === 0) { setError("No selected leads have phone numbers."); return; }
    if (targetLeads.length > 20 && !window.confirm(`This will open ${targetLeads.length} WhatsApp windows (one every 3 seconds). Continue?`)) return;

    try {
      setSending(true);
      setProgress({ total: targetLeads.length, processed: 0, success: 0, failed: 0, errors: [], status: "processing" });
      const errors: Array<{ id: string; error: string }> = [];
      let successCount = 0;
      let failedCount = 0;
      for (let i = 0; i < targetLeads.length; i++) {
        const lead = targetLeads[i];
        try {
          const processed = processMessage(message, lead);
          const result = await sendWhatsApp({ phone: lead.phone!, leadId: lead.id, freeformMessage: processed });
          if (result.fallbackToWaMe) {
            window.open(generateWhatsAppURL(lead.phone!, processed), "_blank");
            await firestoreLeadActivitiesApi.logWhatsApp(lead.id, processed, userId, userName);
            successCount++;
          } else if (result.success) {
            successCount++;
          } else {
            failedCount++;
            errors.push({ id: lead.id, error: `${lead.firstName}: ${result.error || "Failed to send"}` });
          }
        } catch (err: unknown) {
          failedCount++;
          errors.push({ id: lead.id, error: `${lead.firstName}: ${err instanceof Error ? err.message : "Unknown error"}` });
        }
        setProgress({ total: targetLeads.length, processed: i + 1, success: successCount, failed: failedCount, errors, status: "processing" });
        if (i < targetLeads.length - 1) await new Promise((r) => setTimeout(r, WHATSAPP_DELAY_MS));
      }
      setProgress((p) => ({ ...p, status: failedCount > 0 ? "error" : "complete" }));
      if (successCount > 0) onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to open WhatsApp");
      setProgress((p) => ({ ...p, status: "error" }));
    }
  };

  const handleProgressClose = () => {
    setSending(false);
    setProgress({ total: 0, processed: 0, success: 0, failed: 0, errors: [], status: "processing" });
    if (progress.success > 0) onClose();
  };

  if (!isOpen) return null;

  const recipientCount = isTemplate ? sendableLeads.length : (optedInLeads.length > 0 ? optedInLeads.length : eligibleLeads.length);

  return (
    <>
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-green-500" />
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Send Bulk WhatsApp</h2>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"><X className="w-5 h-5" /></button>
          </div>

          <div className="p-4 space-y-4">
            {/* How it works — changes by mode */}
            <div className={`flex items-start gap-2 p-3 rounded-lg ${isTemplate ? "bg-green-50 dark:bg-green-900/20" : "bg-blue-50 dark:bg-blue-900/20"}`}>
              {isTemplate ? <Send className="w-5 h-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" /> : <ExternalLink className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />}
              <div className={`text-sm ${isTemplate ? "text-green-700 dark:text-green-400" : "text-blue-700 dark:text-blue-400"}`}>
                <p className="font-medium">How it works</p>
                <p>{isTemplate
                  ? "Sends an approved template to every contact through the WhatsApp API as a background campaign — works even for contacts who haven't messaged you."
                  : "Opens WhatsApp Web for each lead (one every 3 seconds) with your pre-filled message. Only reliable for recent conversations."}</p>
              </div>
            </div>

            {/* Recipients */}
            <div className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-dark-bg rounded-lg">
              <MessageCircle className="w-5 h-5 text-gray-500" />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                <strong>{eligibleLeads.length}</strong> contact{eligibleLeads.length !== 1 ? "s" : ""} with a phone number
                {!isTemplate && optedInLeads.length > 0 && <> · <strong>{optedInLeads.length}</strong> opted-in</>}
              </span>
            </div>
            {!isTemplate && notOptedInCount > 0 && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span className="text-sm text-amber-700 dark:text-amber-400">
                  {notOptedInCount} haven't opted-in.{optedInLeads.length === 0 && " Included since none have opted-in."}
                </span>
              </div>
            )}
            {/* Pre-send skip summary — say who will NOT get the message and why, up front */}
            {isTemplate && (optedOutLeads.length > 0 || noPhoneCount > 0) && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-700 dark:text-amber-400">
                  <p className="font-medium">Will be skipped:</p>
                  {noPhoneCount > 0 && <p>{noPhoneCount} without a phone number</p>}
                  {optedOutLeads.length > 0 && (
                    <p>
                      {optedOutLeads.length} opted out of WhatsApp:{" "}
                      {optedOutLeads.slice(0, 5).map((l) => `${l.firstName || ""} ${l.lastName || ""}`.trim() || l.email).join(", ")}
                      {optedOutLeads.length > 5 ? ` +${optedOutLeads.length - 5} more` : ""}
                    </p>
                  )}
                </div>
              </div>
            )}
            {/* Live campaign results from the background worker */}
            {campaign && (
              <div className="p-3 bg-gray-50 dark:bg-dark-bg rounded-lg text-sm space-y-1">
                <p className="font-medium text-gray-900 dark:text-white">
                  {campaign.status === "completed" ? "Campaign finished" : campaign.status === "failed" ? "Campaign failed" : "Sending…"}
                  {" — "}{campaign.sent} sent · {campaign.skipped} skipped · {campaign.failed} failed
                </p>
                {campaign.error && <p className="text-red-600 dark:text-red-400">{campaign.error}</p>}
                {campaign.results.filter((r) => r.status !== "sent").slice(0, 20).map((r, i) => (
                  <p key={i} className={r.status === "failed" ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}>
                    {leadName(r.leadId)}: {r.status === "failed"
                      ? (r.error || "failed")
                      : (SKIP_REASON_LABELS[r.skipReason || ""] || r.skipReason || "skipped")}
                  </p>
                ))}
              </div>
            )}

            {error && <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</div>}
            {notice && <div className="p-3 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-lg text-sm flex items-center gap-2"><CheckCircle className="w-4 h-4" />{notice}</div>}

            {/* Template selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Template</label>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              >
                {approved.length > 0 && (
                  <optgroup label="Approved templates (sent via WhatsApp API)">
                    {approved.map((t) => <option key={t.id} value={t.id}>{t.displayName}</option>)}
                  </optgroup>
                )}
                <option value={CUSTOM}>Custom message (opens WhatsApp Web)</option>
              </select>
              {approved.length === 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">No approved templates yet — create + submit one in WhatsApp Templates to send API campaigns to cold contacts.</p>
              )}
            </div>

            {/* Template preview OR custom message box */}
            {isTemplate && selectedTemplate ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Preview</label>
                <div className="px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
                  {selectedTemplate.headerText && <div className="font-semibold mb-1">{selectedTemplate.headerText}</div>}
                  {selectedTemplate.bodyText}
                  {selectedTemplate.footerText && <div className="text-xs text-gray-500 mt-1">{selectedTemplate.footerText}</div>}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Variables (e.g. {"{{firstName}}"}) are filled per contact automatically. Approved templates can't be edited here — edit them in WhatsApp Templates.</p>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Message</label>
                <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none" placeholder="Your WhatsApp message..." />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Variables: {"{{firstName}}"}, {"{{lastName}}"}, {"{{senderName}}"}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <button onClick={onClose} className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors">
                {notice ? "Close" : "Cancel"}
              </button>
              {!notice && (
                isTemplate ? (
                  <button onClick={handleSendCampaign} disabled={campaignSending || !selectedTemplate || eligibleLeads.length === 0} className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
                    <Send className="w-4 h-4" /> {campaignSending ? "Starting…" : `Send campaign to ${recipientCount}`}
                  </button>
                ) : (
                  <button onClick={handleSendCustom} disabled={sending || eligibleLeads.length === 0} className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
                    <MessageCircle className="w-4 h-4" /> Open WhatsApp for {recipientCount}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      <BulkActionProgress
        isOpen={sending}
        title="Opening WhatsApp"
        total={progress.total}
        processed={progress.processed}
        success={progress.success}
        failed={progress.failed}
        status={progress.status}
        errors={progress.errors}
        onClose={handleProgressClose}
      />
    </>
  );
}
