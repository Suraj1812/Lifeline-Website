/**
 * An Ask conversation: every message, oldest first, each with its steps and answer (or Ask's question with
 * one-tap answers), then a reply box under the last one. Replies send with ⌘/Ctrl+Enter, like the main box.
 */
import { useEffect, useRef, useState } from "react";
import { Loader2, MessageCircleQuestion, Send } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { askApi } from "@/services/askApi";
import type { AskJobView } from "@/types/ask";
import AskAnswer from "@/components/admin/crm/ask/AskAnswer";

interface Props {
  job: AskJobView;
  stalled: boolean;
  onRerun: (newJobId: string) => void;
  onReplied: () => void;
}

const ACTIVE = new Set(["queued", "running"]);

function who(t: AskJobView): string {
  return t.senderName ? t.senderName.split("@")[0] : "Someone";
}

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function AskThread({ job, stalled, onRerun, onReplied }: Props) {
  const { error } = useToast();
  const turns = job.thread && job.thread.length ? job.thread : [job];
  const last = turns[turns.length - 1];
  const lastWorking = ACTIVE.has(last.status) && !stalled;
  const waiting = last.status === "waiting" && !!last.asked;
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  // A sent reply keeps the buttons off until its message shows up, so a second tap or ⌘Enter cannot send it twice.
  const sendingRef = useRef(false);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const atLimit = job.threadLimitUsd !== undefined && (job.threadCostUsd ?? 0) >= job.threadLimitUsd;

  // Newest at the bottom: follow the conversation when a message is added; the sent reply has arrived.
  useEffect(() => {
    setSentAt(null);
    if (turns.length > 1) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length]);
  const busy = sending || sentAt !== null;
  // Never stay locked: if the new message somehow does not show up, the buttons come back after 15 s.
  useEffect(() => {
    if (sentAt === null) return;
    const t = setTimeout(() => setSentAt(null), 15_000);
    return () => clearTimeout(t);
  }, [sentAt]);

  // A question from Welly is never missed: the tab title says so while it waits.
  useEffect(() => {
    if (!waiting) return;
    const before = document.title;
    document.title = "(1) Welly is waiting";
    return () => {
      document.title = before;
    };
  }, [waiting]);

  const send = async (reply: string) => {
    const t = reply.trim();
    if (!t || sendingRef.current || sentAt !== null) return;
    sendingRef.current = true;
    setSending(true);
    try {
      await askApi.reply(job.threadId ?? job.id, t);
      setText("");
      setSentAt(Date.now());
      onReplied();
    } catch (e: unknown) {
      error("Could not send", e instanceof Error ? e.message : undefined);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {turns.map((t, i) => {
        const isLast = i === turns.length - 1;
        const working = ACTIVE.has(t.status) && !(isLast && stalled);
        return (
          <article key={t.id} className="flex flex-col gap-4 rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4">
            <header className="flex flex-col gap-1">
              <p className="text-xs text-[var(--on-text-muted)]">{who(t)} {i === 0 ? "asked" : "replied"} · {when(t.createdAt)}</p>
              <h2 className="text-base font-semibold text-[var(--on-text)] whitespace-pre-wrap">{t.question}</h2>
            </header>
            <ol role="status" aria-live="polite" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--on-text-muted)]">
              {t.steps.map((s, k) => <li key={`${s.at}-${k}`}>✓ {s.label}</li>)}
              {working && <li className="inline-flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" /> Working…</li>}
            </ol>
            {isLast && stalled && <p className="text-sm text-amber-700 dark:text-amber-300">This question stopped responding. Use Run again below.</p>}
            {(t.status === "failed" || t.status === "refused" || t.status === "partial") && t.error && (
              <p className="text-sm text-red-700 dark:text-red-300" role="alert">{t.error}</p>
            )}
            {t.status === "waiting" && t.asked ? (
              <section aria-label="Ask's question" className="flex flex-col gap-3 rounded-md border border-[var(--on-blue)]/40 bg-[var(--on-blue-soft)]/40 p-3">
                <p className="flex items-start gap-2 text-sm font-medium text-[var(--on-text)]">
                  <MessageCircleQuestion className="w-4 h-4 mt-0.5 shrink-0 text-[var(--on-blue)]" aria-hidden="true" /> {t.asked.question}
                </p>
                {isLast && (
                  <div className="flex flex-wrap gap-2">
                    {t.asked.options.map((o) => (
                      <button key={o} type="button" disabled={busy} onClick={() => void send(o)}
                        className="rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] px-3 py-1.5 text-sm text-[var(--on-text)] hover:bg-[var(--on-row-hover)] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--on-blue)]">
                        {o}
                      </button>
                    ))}
                    <button type="button" onClick={() => boxRef.current?.focus()}
                      className="rounded-md px-3 py-1.5 text-sm text-[var(--on-blue-strong)] hover:underline">
                      Something else…
                    </button>
                  </div>
                )}
              </section>
            ) : (
              !working && <AskAnswer job={t} {...(i === 0 ? { onRerun } : {})} />
            )}
            {!working && t.status !== "waiting" && (
              <p className="text-xs text-[var(--on-text-muted)]">
                Answered by {t.providers.join(" → ") || "—"} · ${t.costUsd.toFixed(3)} · AI can make mistakes; the table comes from the records.
              </p>
            )}
          </article>
        );
      })}
      <div ref={endRef} />

      {!lastWorking && (
        atLimit ? (
          <p className="text-sm text-[var(--on-text-muted)]">This conversation reached its ${job.threadLimitUsd} limit. Ask a new question above to keep going.</p>
        ) : (
          <form
            onSubmit={(e) => { e.preventDefault(); void send(text); }}
            className="flex flex-col gap-2"
          >
            <label htmlFor="ask-reply" className="sr-only">{waiting ? "Your answer" : "Reply or follow up"}</label>
            <textarea
              id="ask-reply"
              ref={boxRef}
              rows={2}
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(text);
              }}
              placeholder={waiting ? "Type your own answer…" : "Reply or ask a follow-up…"}
              className="w-full rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] px-3 py-2 text-[15px] text-[var(--on-text)] focus:outline-none focus:ring-2 focus:ring-[var(--on-blue)]/40"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[var(--on-text-muted)]">
                ⌘/Ctrl + Enter to send{job.threadLimitUsd !== undefined ? ` · this conversation: $${(job.threadCostUsd ?? 0).toFixed(2)} of $${job.threadLimitUsd}` : ""}
              </span>
              <button type="submit" disabled={busy || !text.trim()}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--on-blue)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--on-blue)]">
                {sending ? <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" /> : <Send className="w-4 h-4" />} Send
              </button>
            </div>
          </form>
        )
      )}
    </div>
  );
}
