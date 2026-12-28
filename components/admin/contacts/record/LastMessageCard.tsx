/**
 * The newest message with this person (WhatsApp, email, call or text) and who handled it when recorded.
 * If the newest message is from the customer: amber "Waiting for reply · N days" (Aditya, 4 Nov 2026).
 */
import { MessageCircle, Mail, Phone, MessageSquare } from "lucide-react";
import type { LastMessage } from "@/types/contactRecord";
import { FOCUS, fmtDayTime } from "./format";

interface Props {
  message?: LastMessage;
  failed: boolean;
  loading: boolean;
  onOpenMessages: () => void;
}

const ICON = { whatsapp: MessageCircle, email: Mail, call: Phone, sms: MessageSquare };
const NAME = { whatsapp: "WhatsApp", email: "Email", call: "Call", sms: "Text" };

export default function LastMessageCard({ message, failed, loading, onOpenMessages }: Props) {
  return (
    <section aria-labelledby="last-h" className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4">
      <h2 id="last-h" className="text-sm font-semibold mb-2">Last message</h2>
      {loading && !message && !failed ? (
        <div className="h-10 rounded bg-[var(--on-row-hover)] animate-pulse motion-reduce:animate-none" />
      ) : failed && !message ? (
        <p className="text-sm text-[var(--on-warning)]">Couldn&rsquo;t load messages.</p>
      ) : !message ? (
        <p className="text-sm text-[var(--on-text-muted)]">No messages found.</p>
      ) : (
        <div className="space-y-1">
          {message.waitingDays !== undefined && (
            <div className="inline-block rounded px-1.5 py-0.5 text-xs font-medium text-[var(--on-warning)] bg-[var(--on-warning-soft)]">
              Waiting for reply · {message.waitingDays === 0 ? "today" : `${message.waitingDays} day${message.waitingDays > 1 ? "s" : ""}`}
            </div>
          )}
          <div className="flex items-center gap-1.5 text-xs text-[var(--on-text-muted)]">
            {(() => {
              const Icon = ICON[message.channel];
              return <Icon className="w-3.5 h-3.5" aria-hidden="true" />;
            })()}
            {NAME[message.channel]} · {message.direction === "in" ? "from them" : "to them"} · {fmtDayTime(message.at)}
          </div>
          {message.preview && <p className="text-sm break-words">{message.preview}</p>}
          {message.handledBy && <p className="text-xs text-[var(--on-text-muted)]">Handled by {message.handledBy}</p>}
          {failed && <p className="text-xs text-[var(--on-warning)]">Some messages couldn&rsquo;t be read; this may not be the latest.</p>}
        </div>
      )}
      <button type="button" onClick={onOpenMessages} className={`mt-2 text-xs text-[var(--on-blue-strong)] hover:underline ${FOCUS}`}>
        Open all messages →
      </button>
    </section>
  );
}
