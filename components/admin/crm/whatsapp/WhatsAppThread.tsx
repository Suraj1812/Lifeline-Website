/**
 * WhatsAppThread — the right-hand message pane of the WhatsApp inbox.
 *
 * Renders the live message history for a single conversation (outbound right,
 * inbound left, with delivery-status ticks for outbound) and a composer.
 *
 * Sending rules (enforced server-side too — this is just the UI gate):
 *   - Inside the 24h customer-service window (isWithinCsw(cswExpiresAt)) → free-form
 *     replies are allowed.
 *   - Window closed → free-form is disabled and the operator must send an APPROVED
 *     template instead.
 *
 * Data layer: services/firestoreWhatsApp.ts (subscribeMessages / sendMessage /
 * markConversationRead). The single conversation doc is subscribed directly here
 * only to read the live cswExpiresAt (and a phone fallback).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Send,
  Check,
  CheckCheck,
  Clock,
  AlertCircle,
  Lock,
  RefreshCw,
  FileText,
  Workflow,
} from "lucide-react";
import { doc, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/services/firebase";
import { COLLECTIONS } from "@/services/collectionNames";
import { useToast } from "@/contexts/ToastContext";
import {
  subscribeMessages,
  sendMessage,
  markConversationRead,
} from "@/services/firestoreWhatsApp";
import { isWithinCsw } from "@/types/whatsapp";
import type { WhatsAppMessage, WhatsAppMessageStatus } from "@/types/whatsapp";
import type { WhatsAppTemplate } from "@/types/whatsappTemplate";
import { whatsappFlowsApi } from "@/services/whatsappFlowsApi";
import type { WhatsAppFlow } from "@/types/whatsappFlow";

interface Props {
  conversationId: string;
  leadId?: string | null;
  phone?: string;
  className?: string;
}

const API_BASE = import.meta.env.VITE_API_URL || "/api";

/** Firestore Timestamp-like shape (has a toDate()). */
type TimestampLike = { toDate?: () => Date };

/** Convert a Firestore Timestamp (or pre-stored ISO string) to ISO, preserving null. */
function toIsoOrNull(value: unknown): string | null {
  const iso = (value as TimestampLike | null | undefined)?.toDate?.()?.toISOString?.();
  if (iso) return iso;
  return typeof value === "string" ? value : null;
}

/** "3:45 PM" — time-of-day for a message bubble footer. */
function formatMsgTime(iso: string): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Load APPROVED WhatsApp templates from the backend (mirrors whatsappService auth pattern). */
async function fetchApprovedTemplates(): Promise<WhatsAppTemplate[]> {
  const user = auth?.currentUser;
  if (!user) throw new Error("Not authenticated");
  const token = await user.getIdToken();
  const res = await fetch(`${API_BASE}/whatsapp/templates`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Failed to load templates");
  }
  const data = await res.json();
  const all: WhatsAppTemplate[] = Array.isArray(data.templates) ? data.templates : [];
  // MARKETING excluded — Meta doesn't deliver marketing templates to US numbers (Apr 2025 pause).
  return all.filter((t) => t.status === "APPROVED" && t.category !== "MARKETING");
}

/** Delivery-status ticks for outbound bubbles (green bubble → white-ish glyphs). */
function StatusTicks({ status }: { status: WhatsAppMessageStatus }) {
  switch (status) {
    case "queued":
      return <Clock className="w-3.5 h-3.5 opacity-70" aria-label="Queued" />;
    case "sent":
      return <Check className="w-3.5 h-3.5 opacity-70" aria-label="Sent" />;
    case "delivered":
      return <CheckCheck className="w-3.5 h-3.5 opacity-70" aria-label="Delivered" />;
    case "read":
      return <CheckCheck className="w-3.5 h-3.5 text-sky-300" aria-label="Read" />;
    case "failed":
      return <AlertCircle className="w-3.5 h-3.5 text-red-200" aria-label="Failed" />;
    default:
      return null;
  }
}

export default function WhatsAppThread({ conversationId, leadId, phone, className }: Props) {
  const { error, success } = useToast();

  const [messages, setMessages] = useState<WhatsAppMessage[]>([]);
  const [csw, setCsw] = useState<string | null>(null);
  const [convPhone, setConvPhone] = useState("");
  const [nowTick, setNowTick] = useState(Date.now());

  // Free-form composer
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  // Template composer (used when the window is closed)
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [templateParams, setTemplateParams] = useState<Record<string, string>>({});

  // Conversation flows: bot mute state + start-flow picker
  const [botPaused, setBotPaused] = useState(false);
  const [flowsList, setFlowsList] = useState<WhatsAppFlow[] | null>(null);
  const [showFlowPicker, setShowFlowPicker] = useState(false);
  const [startingFlow, setStartingFlow] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const lastSeenInboundId = useRef<string | null>(null);

  const targetPhone = useMemo(
    () => (phone || convPhone || conversationId || "").trim(),
    [phone, convPhone, conversationId]
  );
  const windowOpen = isWithinCsw(csw, nowTick);

  // Tick every 30s so the window closes live without a refresh.
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // Live messages for this conversation.
  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeMessages(conversationId, (msgs) => {
      setMessages(msgs);
      // Mark read whenever the most recent message is a (new) inbound one.
      const last = msgs[msgs.length - 1];
      if (last && last.direction === "inbound" && lastSeenInboundId.current !== last.id) {
        lastSeenInboundId.current = last.id;
        void markConversationRead(conversationId);
      }
    });
    return () => unsub();
  }, [conversationId]);

  // Live conversation doc → cswExpiresAt + phone fallback. Mark read on mount.
  useEffect(() => {
    if (!db || !conversationId) return;
    lastSeenInboundId.current = null;
    void markConversationRead(conversationId);
    const ref = doc(db, COLLECTIONS.whatsappConversations, conversationId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        const data = snap.data();
        setCsw(toIsoOrNull(data?.cswExpiresAt));
        setConvPhone(typeof data?.phone === "string" ? data.phone : "");
        setBotPaused(data?.botPaused === true);
      },
      (e) => console.error("WhatsAppThread conversation doc error:", e)
    );
    return () => unsub();
  }, [conversationId]);

  // Auto-scroll to newest message.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "auto" });
  }, [messages.length]);

  // Lazy-load approved templates the first time the window is closed. Fetch ONCE (ref-guarded):
  // the previous version listed loadingTemplates in its deps, so setting it re-ran the effect,
  // whose cleanup cancelled the in-flight fetch → "Loading templates…" wedged forever. The 30s
  // nowTick re-render made it worse. A ref guard fetches once and never self-cancels.
  const templatesFetchStartedRef = useRef(false);
  useEffect(() => {
    if (windowOpen || templatesFetchStartedRef.current) return;
    templatesFetchStartedRef.current = true;
    setLoadingTemplates(true);
    fetchApprovedTemplates()
      .then((t) => {
        setTemplates(t);
        setTemplatesLoaded(true);
      })
      .catch((e) => {
        templatesFetchStartedRef.current = false; // allow a retry on the next window-closed render
        error("Couldn't load templates", e instanceof Error ? e.message : undefined);
      })
      .finally(() => setLoadingTemplates(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowOpen]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId]
  );

  const handleSelectTemplate = useCallback(
    (id: string) => {
      setSelectedTemplateId(id);
      const tpl = templates.find((t) => t.id === id);
      const next: Record<string, string> = {};
      (tpl?.variables ?? []).forEach((v) => {
        next[v] = "";
      });
      setTemplateParams(next);
    },
    [templates]
  );

  const handleSendFreeform = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;
    if (!targetPhone) {
      error("No phone number", "This conversation has no phone number to reply to.");
      return;
    }
    setSending(true);
    try {
      const res = await sendMessage({ phone: targetPhone, leadId: leadId ?? null, freeformMessage: text });
      if (res.success) {
        setInput("");
      } else {
        error("Message not sent", res.error || "WhatsApp send failed.");
      }
    } finally {
      setSending(false);
    }
  }, [input, sending, targetPhone, leadId, error]);

  const handleSendTemplate = useCallback(async () => {
    if (sending) return;
    if (!selectedTemplate) {
      error("Select a template", "Choose an approved template to send.");
      return;
    }
    if (!targetPhone) {
      error("No phone number", "This conversation has no phone number to reply to.");
      return;
    }
    const vars = selectedTemplate.variables ?? [];
    const missing = vars.find((v) => !templateParams[v]?.trim());
    if (missing) {
      error("Missing template field", `Please fill in "${missing}".`);
      return;
    }
    setSending(true);
    try {
      const res = await sendMessage({
        phone: targetPhone,
        leadId: leadId ?? null,
        templateId: selectedTemplate.id,
        parameters: templateParams,
      });
      if (res.success) {
        success("Template sent");
        setSelectedTemplateId("");
        setTemplateParams({});
      } else {
        error("Template not sent", res.error || "WhatsApp send failed.");
      }
    } finally {
      setSending(false);
    }
  }, [sending, selectedTemplate, targetPhone, leadId, templateParams, error, success]);

  const handleComposerKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void handleSendFreeform();
      }
    },
    [handleSendFreeform]
  );

  const openFlowPicker = useCallback(async () => {
    setShowFlowPicker((v) => !v);
    if (flowsList === null) {
      try {
        const res = await whatsappFlowsApi.list();
        setFlowsList((res.items || []).filter((f) => f.status === "published"));
      } catch {
        setFlowsList([]);
      }
    }
  }, [flowsList]);

  const handleStartFlow = useCallback(
    async (flowId: string) => {
      if (startingFlow || !targetPhone) return;
      setStartingFlow(true);
      try {
        await whatsappFlowsApi.start(flowId, { phone: targetPhone, ...(leadId ? { leadId } : {}) });
        success("Flow started");
        setShowFlowPicker(false);
      } catch (e) {
        error("Couldn't start flow", e instanceof Error ? e.message : undefined);
      } finally {
        setStartingFlow(false);
      }
    },
    [startingFlow, targetPhone, leadId, success, error]
  );

  const handleResumeBot = useCallback(async () => {
    try {
      await whatsappFlowsApi.resumeBot(conversationId);
      success("Bot resumed");
    } catch (e) {
      error("Couldn't resume bot", e instanceof Error ? e.message : undefined);
    }
  }, [conversationId, success, error]);

  return (
    <div className={`flex flex-col h-full min-h-0 bg-gray-50 dark:bg-dark-bg ${className ?? ""}`}>
      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-2">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-gray-400 dark:text-gray-500">
            No messages yet.
          </div>
        ) : (
          messages.map((m) => {
            const isOut = m.direction === "outbound";
            return (
              <div key={m.id} className={`flex flex-col ${isOut ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 shadow-sm text-sm whitespace-pre-wrap break-words ${
                    isOut
                      ? "bg-green-500 text-white rounded-br-sm"
                      : "bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white border border-gray-100 dark:border-dark-border rounded-bl-sm"
                  }`}
                >
                  {m.type === "template" && (
                    <span
                      className={`inline-flex items-center gap-1 mb-1 text-[11px] font-medium ${
                        isOut ? "text-green-50/90" : "text-gray-400 dark:text-gray-500"
                      }`}
                    >
                      <FileText className="w-3 h-3" />
                      {m.templateName || "Template"}
                    </span>
                  )}
                  <div>{m.body || <span className="italic opacity-70">[no text]</span>}</div>
                  <div
                    className={`mt-1 flex items-center gap-1 justify-end text-[10px] ${
                      isOut ? "text-green-50/80" : "text-gray-400 dark:text-gray-500"
                    }`}
                  >
                    <span>{formatMsgTime(m.createdAt)}</span>
                    {isOut && <StatusTicks status={m.status} />}
                  </div>
                </div>
                {/* Failed deliveries must be unmissable — outside the bubble, solid red. */}
                {isOut && m.status === "failed" && (
                  <div className="max-w-[75%] mt-1 flex items-start gap-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                    <span>Not delivered{m.error ? ` — ${m.error}` : ""}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Bot state banner + Start-flow picker */}
      {botPaused && (
        <div className="flex items-center justify-between px-4 py-2 bg-amber-50 dark:bg-amber-900/20 border-t border-amber-200 dark:border-amber-800 text-[12px] text-amber-800 dark:text-amber-200">
          <span>🤖 Bot is off for this conversation (handed off to your team).</span>
          <button onClick={() => void handleResumeBot()} className="font-semibold underline hover:no-underline">
            Resume bot
          </button>
        </div>
      )}
      {showFlowPicker && (
        <div className="px-4 py-2 border-t border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary">
          {flowsList === null ? (
            <div className="text-[12px] text-gray-400">Loading flows…</div>
          ) : flowsList.length === 0 ? (
            <div className="text-[12px] text-gray-400">No published flows yet — create one under WhatsApp Flows.</div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {flowsList.map((f) => (
                <button
                  key={f.id}
                  disabled={startingFlow}
                  onClick={() => void handleStartFlow(f.id)}
                  className="px-2.5 py-1 text-[12px] rounded-full border border-green-300 dark:border-green-700 text-green-700 dark:text-green-300 hover:bg-green-50 dark:hover:bg-green-900/20 disabled:opacity-50"
                >
                  ▶ {f.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Composer */}
      <div className="border-t border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-3">
        <div className="flex justify-end mb-2">
          <button
            type="button"
            onClick={() => void openFlowPicker()}
            className="inline-flex items-center gap-1 text-[12px] text-green-600 dark:text-green-400 hover:underline"
          >
            <Workflow className="w-3.5 h-3.5" />
            {showFlowPicker ? "Hide flows" : "Start a flow"}
          </button>
        </div>
        {windowOpen ? (
          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              rows={2}
              placeholder="Type a message…  (Enter to send, Shift+Enter for a new line)"
              className="flex-1 resize-none rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm px-3 py-2
                focus:outline-none focus:ring-2 focus:ring-green-500/50"
            />
            <button
              type="button"
              onClick={() => void handleSendFreeform()}
              disabled={sending || !input.trim()}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-green-500 text-white text-sm
                font-medium hover:bg-green-600 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
              {sending ? "Sending…" : "Send"}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
              <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Reply window closed — send an approved template to re-open the conversation.
              </p>
            </div>

            {loadingTemplates ? (
              <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                <RefreshCw className="w-4 h-4 animate-spin" /> Loading templates…
              </div>
            ) : templates.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                No approved templates available.
              </p>
            ) : (
              <>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleSelectTemplate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                    focus:outline-none focus:ring-2 focus:ring-green-500/50"
                >
                  <option value="">Select an approved template…</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.displayName || t.name}
                    </option>
                  ))}
                </select>

                {selectedTemplate && (
                  <>
                    {selectedTemplate.bodyText && (
                      <div className="text-xs text-gray-500 dark:text-gray-400 whitespace-pre-wrap rounded-lg
                        border border-gray-100 dark:border-dark-border bg-gray-50 dark:bg-dark-bg p-2">
                        {selectedTemplate.bodyText}
                      </div>
                    )}
                    {(selectedTemplate.variables ?? []).map((v) => (
                      <input
                        key={v}
                        value={templateParams[v] ?? ""}
                        onChange={(e) =>
                          setTemplateParams((prev) => ({ ...prev, [v]: e.target.value }))
                        }
                        placeholder={v}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                          bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                          focus:outline-none focus:ring-2 focus:ring-green-500/50"
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => void handleSendTemplate()}
                      disabled={sending || !selectedTemplateId}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg
                        bg-green-500 text-white text-sm font-medium hover:bg-green-600 disabled:opacity-50 transition-colors"
                    >
                      <Send className="w-4 h-4" />
                      {sending ? "Sending…" : "Send template"}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
