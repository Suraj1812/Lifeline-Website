/**
 * BulkEmailModal Component
 * Send email to multiple leads with template support
 */
import { useState, useEffect, useMemo } from "react";
import { X, Mail, Send, AlertCircle, AlertTriangle, Eye, EyeOff, Users, ChevronDown, ChevronUp, Calendar } from "lucide-react";
import {
  processTemplate,
  getAllEmailTemplates,
  trackTemplateUsage,
  type TemplateVariables,
} from "../../../services/emailService";
import { createCampaign, previewCampaignAudience } from "../../../services/emailCampaignService";
import type { AudiencePreview } from "../../../types/emailCampaign";
import type { Lead } from "../../../types/lead";
import type { EmailTemplate } from "../../../types/emailTemplate";
import CampaignProgress from "./CampaignProgress";

interface BulkEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  leads: Lead[];
  userId: string;
  userName: string;
}

export default function BulkEmailModal({
  isOpen,
  onClose,
  onSuccess,
  leads,
  userId,
  userName,
}: BulkEmailModalProps) {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [htmlBody, setHtmlBody] = useState("");
  const [isHtml, setIsHtml] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Progress state
  const [sending, setSending] = useState(false);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [showCampaignProgress, setShowCampaignProgress] = useState(false);

  // Schedule state
  const [scheduleMode, setScheduleMode] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [showSendDropdown, setShowSendDropdown] = useState(false);

  // Suppression state
  const [showSuppressedList, setShowSuppressedList] = useState(false);

  const suppressionInfo = useMemo(() => {
    const suppressed = leads.filter(
      (l) => l.emailSuppressionStatus && l.emailSuppressionStatus !== 'active'
    );
    const sendable = leads.filter(
      (l) => !l.emailSuppressionStatus || l.emailSuppressionStatus === 'active'
    );
    const byType: Record<string, number> = {};
    for (const l of suppressed) {
      const status = l.emailSuppressionStatus || 'unknown';
      byType[status] = (byType[status] || 0) + 1;
    }
    return { suppressed, sendable, byType };
  }, [leads]);

  // Email health guards: the server says who will really receive this (inactive leads
  // skipped, big sends in waves). If the check fails, sending works exactly as before.
  const [preview, setPreview] = useState<AudiencePreview | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [includeInactive, setIncludeInactive] = useState(false);
  const sendableIdsKey = useMemo(() => suppressionInfo.sendable.map((l) => l.id).join(","), [suppressionInfo.sendable]);

  useEffect(() => {
    if (!isOpen || !sendableIdsKey) {
      setPreview(null);
      if (!isOpen) setIncludeInactive(false);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      previewCampaignAudience(sendableIdsKey.split(","), includeInactive)
        .then((p) => { if (!cancelled) { setPreview(p); setPreviewFailed(false); } })
        .catch(() => { if (!cancelled) { setPreview(null); setPreviewFailed(true); } });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [isOpen, sendableIdsKey, includeInactive]);

  // Server numbers only when a guard is on; with the guards off the window works exactly as before.
  const guarded = !!preview && (preview.filterEnabled || preview.waves);
  const sendCount = guarded && preview
    ? (preview.filterEnabled && includeInactive ? preview.willReceiveIfIncludeInactive : preview.willReceive)
    : suppressionInfo.sendable.length;

  // Load templates
  useEffect(() => {
    if (isOpen) {
      loadTemplates();
    }
  }, [isOpen]);

  const loadTemplates = async () => {
    try {
      setLoadingTemplates(true);
      const data = await getAllEmailTemplates();
      setTemplates(data);
    } catch (err) {
      console.error("Error loading templates:", err);
    } finally {
      setLoadingTemplates(false);
    }
  };

  // Process template for a specific lead
  const processForLead = (text: string, lead: Lead): string => {
    const variables: TemplateVariables = {
      firstName: lead.firstName || "there",
      lastName: lead.lastName || "",
      email: lead.email,
      programName: lead.programInterest || "our program",
      companyName: "Lifeline Wellness Institute",
    };
    return processTemplate(text, variables);
  };

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId);

    if (templateId === "") {
      setSubject("");
      setBody("");
      setHtmlBody("");
      setIsHtml(false);
      return;
    }

    const template = templates.find((t) => t.id === templateId);
    if (template) {
      setSubject(template.subject);
      setBody(template.body);
      if (template.htmlBody) {
        setHtmlBody(template.htmlBody);
      } else {
        setHtmlBody("");
      }
      setIsHtml(template.isHtml);
    }
  };

  const handleSend = async () => {
    setError(null);

    if (!subject.trim()) {
      setError("Please enter a subject");
      return;
    }
    if (!body.trim() && !htmlBody.trim()) {
      setError("Please enter an email body");
      return;
    }

    if (scheduleMode && !scheduledAt) {
      setError("Please select a date and time for scheduling");
      return;
    }

    const leadsToSend = suppressionInfo.sendable;

    if (leadsToSend.length === 0 || sendCount === 0) {
      setError(preview?.filterEnabled && sendCount === 0
        ? "None of the selected leads has been active recently. Tick \"Include inactive people\" to send anyway."
        : "All selected leads are suppressed. No emails to send.");
      return;
    }

    const actionLabel = scheduleMode ? 'schedule emails for' : 'send emails to';
    if (sendCount > 50) {
      if (!window.confirm(`Are you sure you want to ${actionLabel} ${sendCount} leads?`)) {
        return;
      }
    }

    try {
      setSending(true);

      const result = await createCampaign({
        subject,
        body,
        htmlBody: isHtml ? htmlBody : undefined,
        isHtml,
        templateId: selectedTemplateId || undefined,
        leadIds: leadsToSend.map(l => l.id),
        scheduledAt: scheduleMode ? new Date(scheduledAt).toISOString() : undefined,
        includeInactive: preview?.filterEnabled ? includeInactive : undefined,
      });

      if (result.success) {
        // Track template usage
        if (selectedTemplateId) {
          try { await trackTemplateUsage(selectedTemplateId); } catch {}
        }

        if (scheduleMode) {
          // For scheduled campaigns, just show success and close
          onSuccess();
          onClose();
        } else {
          // For immediate campaigns, show the progress modal
          setCampaignId(result.campaignId);
          setShowCampaignProgress(true);
        }
      }
    } catch (err: any) {
      setError(err.message || (scheduleMode ? "Failed to schedule emails" : "Failed to send emails"));
    } finally {
      setSending(false);
    }
  };

  const handleCampaignProgressClose = () => {
    setShowCampaignProgress(false);
    setCampaignId(null);
    onSuccess();
    onClose();
  };

  if (!isOpen) return null;

  // Preview with first lead's data
  const previewLead = leads[0];
  const previewSubject = previewLead ? processForLead(subject, previewLead) : subject;
  const previewBody = previewLead ? processForLead(body, previewLead) : body;
  const previewHtmlBody = previewLead ? processForLead(htmlBody, previewLead) : htmlBody;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border sticky top-0 bg-white dark:bg-dark-bgSecondary z-10">
            <div className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-brand-primary" />
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Send Bulk Email
              </h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <div className="p-4 space-y-4">
            {/* Email health guards: who will really receive it */}
            {guarded && preview && (
              <div className="rounded-lg border border-gray-200 dark:border-dark-border p-3 text-sm space-y-1.5">
                <div className="flex justify-between gap-3 text-gray-700 dark:text-gray-300">
                  <span>Selected</span>
                  <span className="font-medium">{leads.length}</span>
                </div>
                <div className="flex justify-between gap-3 text-gray-700 dark:text-gray-300">
                  <span>Already unsubscribed, bounced or invalid</span>
                  <span className="font-medium">{suppressionInfo.suppressed.length + preview.suppressed}</span>
                </div>
                {preview.filterEnabled && (
                  <div className="flex justify-between gap-3 text-gray-700 dark:text-gray-300">
                    <span>Inactive {preview.activeDays}+ days (skipped to protect delivery)</span>
                    <span className="font-medium">{includeInactive ? 0 : preview.inactive}</span>
                  </div>
                )}
                <div className="flex justify-between gap-3 text-gray-900 dark:text-white">
                  <span>Will receive (about)</span>
                  <strong>{sendCount}</strong>
                </div>
                {preview.waves && (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Big send: goes out in {preview.waveCount} waves, {Math.round(preview.waveGapMinutes / 60 * 10) / 10} hours apart, most engaged first.
                  </p>
                )}
                {preview.filterEnabled && preview.inactive > 0 && (
                  <label className="flex items-start gap-2 pt-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeInactive}
                      onChange={(e) => setIncludeInactive(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      Include inactive people (+{preview.inactive}). They go in the last wave. This may hurt delivery for all Lifeline email.
                    </span>
                  </label>
                )}
              </div>
            )}
            {previewFailed && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Couldn't check recent activity. The count below may be high: the server still skips inactive and invalid addresses when it sends.
              </p>
            )}

            {/* Recipients count with suppression info (the guarded block above replaces it) */}
            {!guarded && (
            <div className="rounded-lg overflow-hidden">
              <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20">
                <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <span className="text-sm text-blue-700 dark:text-blue-400">
                  {suppressionInfo.suppressed.length > 0 ? (
                    <>
                      Sending to <strong>{suppressionInfo.sendable.length}</strong> of {leads.length} leads.{' '}
                      <span className="text-amber-600 dark:text-amber-400">
                        {suppressionInfo.suppressed.length} suppressed
                        {Object.keys(suppressionInfo.byType).length > 0 && (
                          <> ({Object.entries(suppressionInfo.byType).map(([type, count]) => `${count} ${type}`).join(', ')})</>
                        )}
                      </span>
                    </>
                  ) : (
                    <>
                      Sending to <strong>{leads.length}</strong> selected lead{leads.length > 1 ? 's' : ''}
                    </>
                  )}
                </span>
              </div>
              {suppressionInfo.suppressed.length > 0 && (
                <div className="border-t border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/10 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setShowSuppressedList(!showSuppressedList)}
                    className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400 hover:underline"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {showSuppressedList ? 'Hide' : 'Show'} suppressed leads
                    {showSuppressedList ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                  {showSuppressedList && (
                    <ul className="mt-2 space-y-1 max-h-32 overflow-y-auto">
                      {suppressionInfo.suppressed.map((lead) => (
                        <li key={lead.id} className="text-xs text-amber-600 dark:text-amber-500 flex items-center justify-between">
                          <span>{lead.firstName} {lead.lastName} ({lead.email})</span>
                          <span className="text-amber-500 dark:text-amber-600 capitalize">{lead.emailSuppressionStatus}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            )}

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            {/* Template selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Template
              </label>
              {loadingTemplates ? (
                <div className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-gray-500">
                  Loading templates...
                </div>
              ) : (
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                >
                  <option value="">Custom Email</option>
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Subject */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                placeholder="Email subject..."
              />
            </div>

            {/* Preview Toggle */}
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Message
              </label>
              <button
                type="button"
                onClick={() => setShowPreview(!showPreview)}
                className="flex items-center gap-1 text-sm text-brand-primary hover:underline"
              >
                {showPreview ? (
                  <>
                    <EyeOff className="w-4 h-4" />
                    Hide Preview
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" />
                    Preview
                  </>
                )}
              </button>
            </div>

            {/* Editor / Preview */}
            {showPreview ? (
              <div className="rounded-lg border border-gray-200 dark:border-dark-border overflow-hidden">
                <div className="px-4 py-2 bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border">
                  <span className="text-xs text-gray-500 dark:text-gray-400">Preview for: {previewLead?.firstName || 'Lead'}</span>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {previewSubject || "No subject"}
                  </p>
                </div>
                <div className="p-4 bg-white dark:bg-dark-bgSecondary min-h-[150px]">
                  {isHtml && previewHtmlBody ? (
                    <iframe
                      srcDoc={`
                        <!DOCTYPE html>
                        <html>
                        <head>
                          <meta charset="UTF-8">
                          <style>
                            body {
                              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                              font-size: 14px;
                              line-height: 1.6;
                              color: #333;
                              margin: 0;
                              padding: 0;
                            }
                          </style>
                        </head>
                        <body>${previewHtmlBody}</body>
                        </html>
                      `}
                      sandbox="allow-same-origin"
                      className="w-full min-h-[150px] border-0"
                      title="Email Preview"
                    />
                  ) : (
                    <div className="whitespace-pre-wrap font-mono text-sm text-gray-700 dark:text-gray-300">
                      {previewBody || "No content"}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <textarea
                value={isHtml ? htmlBody : body}
                onChange={(e) => isHtml ? setHtmlBody(e.target.value) : setBody(e.target.value)}
                rows={8}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white font-mono text-sm
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none"
                placeholder="Email body..."
              />
            )}

            <p className="text-xs text-gray-500 dark:text-gray-400">
              Variables: {"{{firstName}}"}, {"{{lastName}}"}, {"{{email}}"}, {"{{programName}}"}
            </p>

            {/* Schedule date picker */}
            {scheduleMode && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Schedule Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  min={new Date(Date.now() + 2 * 60000).toISOString().slice(0, 16)}
                  max={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Must be at least 1 minute in the future, up to 30 days ahead
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <button
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                  text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
              >
                Cancel
              </button>
              <div className="flex-1 flex relative">
                <button
                  onClick={handleSend}
                  disabled={sending || sendCount === 0}
                  className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-l-lg
                    hover:bg-opacity-90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {scheduleMode ? (
                    <>
                      <Calendar className="w-4 h-4" />
                      Schedule {sendCount} Lead{sendCount !== 1 ? 's' : ''}
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Send to {sendCount} Lead{sendCount !== 1 ? 's' : ''}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSendDropdown(!showSendDropdown)}
                  disabled={sending}
                  className="px-2 py-2 bg-brand-primary text-white rounded-r-lg border-l border-white/20
                    hover:bg-opacity-90 disabled:opacity-50 transition-colors"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                {showSendDropdown && (
                  <div className="absolute bottom-full right-0 mb-1 bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg shadow-lg overflow-hidden z-20 min-w-[160px]">
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleMode(false);
                        setShowSendDropdown(false);
                      }}
                      className={`w-full px-4 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-dark-bg ${!scheduleMode ? 'text-brand-primary font-medium' : 'text-gray-700 dark:text-gray-300'}`}
                    >
                      <Send className="w-4 h-4" />
                      Send Now
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleMode(true);
                        setShowSendDropdown(false);
                      }}
                      className={`w-full px-4 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-dark-bg ${scheduleMode ? 'text-brand-primary font-medium' : 'text-gray-700 dark:text-gray-300'}`}
                    >
                      <Calendar className="w-4 h-4" />
                      Schedule for Later
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign progress modal */}
      <CampaignProgress
        isOpen={showCampaignProgress}
        campaignId={campaignId || ''}
        onClose={handleCampaignProgressClose}
      />
    </>
  );
}
