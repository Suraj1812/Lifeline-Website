/**
 * LeadEmailHistory Component
 * Shows per-lead email engagement history with delivery timelines
 */
import { useState, useEffect } from "react";
import { Mail, ChevronDown, ChevronRight, ExternalLink, Bot } from "lucide-react";
import { getLeadEmailHistory } from "../../../services/emailService";

interface Props {
  leadId: string;
}

interface EmailHistoryItem {
  emailMessageId: string;
  to: string;
  subject: string;
  templateId?: string;
  sentAt: string;
  status: string;
  deliveryTimeline: Array<{ event: string; timestamp: string; isBot?: boolean; url?: string }>;
  openCount: number;
  clickCount: number;
  botOpenCount: number;
}

const STATUS_COLORS: Record<string, string> = {
  sent: 'text-gray-500',
  delivered: 'text-blue-600',
  opened: 'text-green-600',
  clicked: 'text-green-700',
  bounced: 'text-red-600',
  complained: 'text-red-700',
  unsubscribed: 'text-gray-600',
};

const STATUS_BG: Record<string, string> = {
  sent: 'bg-gray-100 dark:bg-gray-800',
  delivered: 'bg-blue-50 dark:bg-blue-900/20',
  opened: 'bg-green-50 dark:bg-green-900/20',
  clicked: 'bg-green-50 dark:bg-green-900/20',
  bounced: 'bg-red-50 dark:bg-red-900/20',
  complained: 'bg-red-50 dark:bg-red-900/20',
  unsubscribed: 'bg-gray-100 dark:bg-gray-800',
};

const EVENT_LABELS: Record<string, string> = {
  email_sent: 'Sent',
  email_accepted: 'Accepted',
  email_delivered: 'Delivered',
  email_opened: 'Opened',
  email_clicked: 'Clicked',
  email_bounced: 'Bounced',
  email_complained: 'Complained',
  email_temporary_failure: 'Temp Failure',
  email_unsubscribed: 'Unsubscribed',
};

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' +
           d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  } catch { return iso; }
}

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  } catch { return iso; }
}

export default function LeadEmailHistory({ leadId }: Props) {
  const [emails, setEmails] = useState<EmailHistoryItem[]>([]);
  const [stats, setStats] = useState<{ totalSent: number; totalDelivered: number; totalOpened: number; totalClicked: number; openRate: number; clickRate: number }>({ totalSent: 0, totalDelivered: 0, totalOpened: 0, totalClicked: 0, openRate: 0, clickRate: 0 });
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    loadHistory();
  }, [leadId]);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await getLeadEmailHistory(leadId);
      setEmails(data.emails);
      setStats(data.stats);
    } catch (err) {
      console.error("Error loading email history:", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 text-gray-500">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-primary mr-2" />
        Loading email history...
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500 dark:text-gray-400">
        <Mail className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p>No emails sent to this lead yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats bar */}
      <div className="flex flex-wrap gap-4 text-sm">
        <div className="flex items-center gap-1.5">
          <span className="text-gray-500 dark:text-gray-400">Sent:</span>
          <span className="font-semibold text-gray-900 dark:text-white">{stats.totalSent}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-gray-500 dark:text-gray-400">Opens:</span>
          <span className="font-semibold text-green-600">{stats.openRate}%</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-gray-500 dark:text-gray-400">Clicks:</span>
          <span className="font-semibold text-green-700">{stats.clickRate}%</span>
        </div>
      </div>

      {/* Email list */}
      <div className="space-y-2">
        {emails.map((email) => (
          <div key={email.emailMessageId} className={`rounded-lg border border-gray-200 dark:border-dark-border overflow-hidden ${STATUS_BG[email.status] || ''}`}>
            {/* Email row */}
            <button
              onClick={() => setExpandedId(expandedId === email.emailMessageId ? null : email.emailMessageId)}
              className="w-full flex items-center gap-3 p-3 text-left hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              {expandedId === email.emailMessageId ? (
                <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
              ) : (
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              )}
              <Mail className={`w-4 h-4 shrink-0 ${STATUS_COLORS[email.status] || 'text-gray-500'}`} />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 dark:text-white truncate text-sm">{email.subject || '(no subject)'}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {email.status.charAt(0).toUpperCase() + email.status.slice(1)}
                  {email.openCount > 0 && ` · ${email.openCount} open${email.openCount > 1 ? 's' : ''}`}
                  {email.clickCount > 0 && ` · ${email.clickCount} click${email.clickCount > 1 ? 's' : ''}`}
                  {email.botOpenCount > 0 && ` · +${email.botOpenCount} bot`}
                </p>
              </div>
              <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0">{formatDate(email.sentAt)}</span>
            </button>

            {/* Expanded: delivery timeline */}
            {expandedId === email.emailMessageId && email.deliveryTimeline.length > 0 && (
              <div className="border-t border-gray-200 dark:border-dark-border px-4 py-3 bg-white/50 dark:bg-dark-bg/50">
                <div className="space-y-2">
                  {email.deliveryTimeline.map((evt, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-gray-400 shrink-0" />
                      <span className={`font-medium ${STATUS_COLORS[evt.event.replace('email_', '')] || 'text-gray-600'}`}>
                        {EVENT_LABELS[evt.event] || evt.event}
                      </span>
                      {evt.isBot && (
                        <span className="flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                          <Bot className="w-3 h-3" /> bot
                        </span>
                      )}
                      {evt.url && (
                        <a href={evt.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-0.5 text-blue-600 hover:underline truncate max-w-[200px]">
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          {(() => { try { return new URL(evt.url).pathname; } catch { return evt.url; } })()}
                        </a>
                      )}
                      <span className="text-gray-400 ml-auto">{formatTimestamp(evt.timestamp)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
