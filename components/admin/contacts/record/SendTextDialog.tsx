/**
 * Send a text from the shared Lifeline line. Shows first whether texting is possible and why not (opted out,
 * paused, no number…); outside 8 am–9 pm their time the text waits and the dialog says when it will go.
 * "Reply STOP to opt out." is added by the server. Staff can also turn texts off or on for this number.
 */
import { useEffect, useRef, useState } from "react";
import { contactRecordApi, newRequestId, type TextStatus } from "@/services/contactRecordApi";
import { useToast } from "@/contexts/ToastContext";
import DialogShell from "./DialogShell";
import { FOCUS } from "./format";

interface Props {
  leadId: string;
  canChangeOptOut: boolean;
  onClose: () => void;
  onSent: () => void;
}

/** GSM texts are 160 characters (153 each when split); anything else (e.g. accents, emoji) is 70 (67). */
function segments(text: string): { count: number; unicode: boolean } {
  const unicode = /[^\x20-\x7E\n\r£¥èéùìòÇØøÅåÄÖÑÜäöñüà]/.test(text);
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  const len = text.length + 23;
  return { count: len <= single ? 1 : Math.ceil(len / multi), unicode };
}

export default function SendTextDialog({ leadId, canChangeOptOut, onClose, onSent }: Props) {
  const { success, error } = useToast();
  const [status, setStatus] = useState<TextStatus | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const requestId = useRef(newRequestId());

  const load = () => void contactRecordApi.textStatus(leadId).then(setStatus).catch(() => setStatus({ canText: false, reason: "Couldn't check texting right now.", optedOut: false }));
  useEffect(load, [leadId]);

  const send = async () => {
    setBusy(true);
    try {
      const out = await contactRecordApi.sendText(leadId, text.trim(), requestId.current);
      if (out.status === "queued") success("Text waiting", `Will send ${out.words}`);
      else success("Text sent");
      onSent();
      onClose();
    } catch (e: unknown) {
      error("Text not sent", e instanceof Error ? e.message : "Please try again.");
      requestId.current = newRequestId(); // a retry is a new send, not "already sent"
    } finally {
      setBusy(false);
    }
  };

  const toggleOptOut = async (optedOut: boolean) => {
    setBusy(true);
    try {
      await contactRecordApi.setTextOptOut(leadId, optedOut);
      success(optedOut ? "Texts turned off for this number" : "Texts turned back on");
      load();
    } catch (e: unknown) {
      error("Could not update", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const seg = segments(text);
  return (
    <DialogShell title="Send a text" onClose={onClose}>
      {status?.optedOutByReply && (
        <p className="text-xs text-[var(--on-text-muted)]">They replied STOP. Only they can turn texts back on, by replying START.</p>
      )}
      {!status ? (
        <p className="text-sm text-[var(--on-text-muted)]">Checking…</p>
      ) : !status.canText ? (
        <p className="text-sm text-[var(--on-warning)]">{status.reason}</p>
      ) : status.quietNow ? (
        <p className="text-sm text-[var(--on-text-muted)]">{status.zoneKnown === false ? "Their time zone isn\u2019t known, so texts go out 12–8 pm Eastern" : <>It&rsquo;s outside 8 am–9 pm for them</>}; the text will send {status.sendAfterWords}.</p>
      ) : null}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={560}
        rows={4}
        disabled={!status?.canText}
        aria-label="Text message"
        className={`w-full rounded-md border border-[var(--on-border)] bg-transparent px-2 py-1.5 text-sm disabled:opacity-60 ${FOCUS}`}
      />
      <p className="text-xs text-[var(--on-text-muted)]">
        {text.length} characters · {seg.count} text{seg.count > 1 ? "s" : ""}{seg.unicode ? " (accents or emoji make texts shorter)" : ""} · &ldquo;Reply STOP to opt out.&rdquo; is added.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {canChangeOptOut && status && !status.optedOutByReply && (
          <button type="button" disabled={busy} onClick={() => void toggleOptOut(!status.optedOut)} className={`text-xs text-[var(--on-blue-strong)] hover:underline ${FOCUS}`}>
            {status.optedOut ? "Turn texts back on for this number" : "Mark SMS opt-out"}
          </button>
        )}
        <div className="flex gap-2 ml-auto">
          <button type="button" onClick={onClose} className={`rounded-md border border-[var(--on-border)] px-3 py-1.5 text-sm ${FOCUS}`}>Cancel</button>
          <button type="button" data-primary disabled={busy || !status?.canText || !text.trim()} onClick={() => void send()} className={`rounded-md bg-[var(--on-tab-active)] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60 ${FOCUS}`}>
            {busy ? "Sending…" : status?.quietNow ? "Send when allowed" : "Send text"}
          </button>
        </div>
      </div>
    </DialogShell>
  );
}
