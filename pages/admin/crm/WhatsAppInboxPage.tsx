/**
 * WhatsAppInboxPage — two-pane WhatsApp inbox for the CRM (rendered inside AdminLayout).
 *
 * Left:  live conversation list (newest first) with display name, decrypted last-message
 *        preview, relative time, and an unread badge.
 * Right: <WhatsAppThread /> for the selected conversation.
 *
 * The selected conversation is driven entirely by the ?c=<conversationId> query param so
 * that the notification email's deep link auto-selects the right thread, and selecting a
 * conversation keeps the URL shareable.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MessageSquare, Search, ExternalLink } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { subscribeConversations } from "@/services/firestoreWhatsApp";
import type { WhatsAppConversation } from "@/types/whatsapp";
import WhatsAppThread from "@/components/admin/crm/whatsapp/WhatsAppThread";

/** "now" / "5m" / "3h" / "2d" / "Jun 4" — compact relative time for the list. */
function formatRelative(iso: string): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Date.now() - t;
  const min = 60_000;
  const hr = 3_600_000;
  const day = 86_400_000;
  if (diff < min) return "now";
  if (diff < hr) return `${Math.floor(diff / min)}m`;
  if (diff < day) return `${Math.floor(diff / hr)}h`;
  if (diff < 7 * day) return `${Math.floor(diff / day)}d`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function WhatsAppInboxPage() {
  const { error } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("c");

  const [conversations, setConversations] = useState<WhatsAppConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");

  useEffect(() => {
    let unsub: () => void = () => {};
    try {
      unsub = subscribeConversations((convs) => {
        setConversations(convs);
        setLoading(false);
      });
    } catch (e) {
      setLoading(false);
      error("Failed to load conversations", e instanceof Error ? e.message : undefined);
    }
    return () => unsub();
  }, [error]);

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [conversations]
  );

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q)
    );
  }, [conversations, searchText]);

  const selectedConv = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId]
  );

  const selectConversation = (id: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("c", id);
        return next;
      },
      { replace: false }
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <MessageSquare className="w-6 h-6 text-green-500" />
        <div>
          <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">WhatsApp Inbox</h1>
          <p className="text-sm text-gray-400 dark:text-gray-500">
            {totalUnread > 0 ? `${totalUnread} unread` : "All caught up"}
          </p>
        </div>
      </div>

      {/* Two-pane shell */}
      <div className="flex h-[calc(100vh-12rem)] min-h-[420px] rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden bg-white dark:bg-dark-bgSecondary">
        {/* Left: conversation list */}
        <div className="w-full sm:w-80 lg:w-96 shrink-0 flex flex-col border-r border-gray-200 dark:border-dark-border">
          {/* Search */}
          <div className="p-3 border-b border-gray-200 dark:border-dark-border">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search conversations…"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                  focus:outline-none focus:ring-2 focus:ring-green-500/50"
              />
            </div>
          </div>

          {/* List */}
          <div className="flex-1 min-h-0 overflow-y-auto">
            {loading ? (
              <div className="py-16 text-center text-sm text-gray-400 dark:text-gray-500">
                Loading conversations…
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center text-sm text-gray-400 dark:text-gray-500">
                {conversations.length === 0 ? "No conversations yet." : "No matches."}
              </div>
            ) : (
              filtered.map((c) => {
                const isActive = c.id === selectedId;
                const preview =
                  (c.lastDirection === "outbound" ? "You: " : "") +
                  (c.lastMessageText || "—");
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectConversation(c.id)}
                    className={`w-full text-left px-3 py-3 border-b border-gray-100 dark:border-dark-border/60
                      transition-colors flex gap-3 ${
                        isActive
                          ? "bg-green-50 dark:bg-green-900/20"
                          : "hover:bg-gray-50 dark:hover:bg-dark-bg"
                      }`}
                  >
                    <div className="shrink-0 w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                      <span className="text-green-700 dark:text-green-400 font-semibold text-sm">
                        {(c.displayName || c.phone || "?").trim().charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {c.needsHuman && (
                            <span
                              className="shrink-0 w-2 h-2 rounded-full bg-orange-500"
                              title="Handed off to your team — needs a human"
                              aria-label="Needs human attention"
                            />
                          )}
                          <span className="font-medium text-gray-900 dark:text-white truncate">
                            {c.displayName || c.phone}
                          </span>
                        </div>
                        <span className="shrink-0 text-[11px] text-gray-400 dark:text-gray-500">
                          {formatRelative(c.lastMessageAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span
                          className={`truncate text-sm ${
                            c.unreadCount > 0
                              ? "text-gray-800 dark:text-gray-200 font-medium"
                              : "text-gray-500 dark:text-gray-400"
                          }`}
                        >
                          {preview}
                        </span>
                        {c.unreadCount > 0 && (
                          <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-green-500 text-white
                            text-[11px] font-semibold flex items-center justify-center">
                            {c.unreadCount > 99 ? "99+" : c.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: thread */}
        <div className="hidden sm:flex flex-1 min-w-0 flex-col">
          {selectedId ? (
            <>
              {/* Thread header */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary">
                <div className="min-w-0">
                  <div className="font-semibold text-gray-900 dark:text-white truncate">
                    {selectedConv?.displayName || selectedConv?.phone || selectedId}
                  </div>
                  <div className="text-xs text-gray-400 dark:text-gray-500 truncate">
                    {selectedConv?.phone || selectedId}
                  </div>
                </div>
                {selectedConv?.leadId && (
                  <Link
                    to={`/admin/crm/leads/${selectedConv.leadId}`}
                    className="shrink-0 inline-flex items-center gap-1.5 text-sm text-green-600 dark:text-green-400 hover:underline"
                  >
                    View contact <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
              <WhatsAppThread
                key={selectedId}
                conversationId={selectedId}
                leadId={selectedConv?.leadId ?? null}
                phone={selectedConv?.phone}
                className="flex-1 min-h-0"
              />
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-400 dark:text-gray-500 px-6">
              <MessageSquare className="w-12 h-12 mb-3 opacity-40" />
              <p className="text-sm">Select a conversation to view messages.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
