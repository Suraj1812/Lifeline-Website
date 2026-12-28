/**
 * "Request missing info" (Aditya, 4 Nov 2026): untick any question, then send by text or email, or copy the link
 * to paste into WhatsApp. One open request per person; it can be resent once ("Resend (1 left)").
 */
import { useEffect, useRef, useState } from "react";
import { contactRecordApi, newRequestId, type AskField, type InfoRequestStatus, type LinkChannel } from "@/services/contactRecordApi";
import type { MissingField } from "@/types/contactRecord";
import { useToast } from "@/contexts/ToastContext";
import DialogShell, { copyText } from "./DialogShell";
import { FOCUS, fmtDay } from "./format";

interface Props {
  leadId: string;
  missing: MissingField[];
  onClose: () => void;
  onSent: () => void;
}

const ASKABLE: Partial<Record<MissingField, { field: AskField; label: string }>> = {
  language: { field: "language", label: "Language" },
  healthConcerns: { field: "healthConcerns", label: "Health concerns" },
  allergies: { field: "allergies", label: "Allergies" },
  birthday: { field: "birthday", label: "Birthday" },
  gender: { field: "gender", label: "Gender" },
  address: { field: "zip", label: "ZIP code (city and state are filled from it)" },
};
const ORDER: MissingField[] = ["language", "healthConcerns", "allergies", "birthday", "gender", "address"];

export default function RequestInfoDialog({ leadId, missing, onClose, onSent }: Props) {
  const { success, error } = useToast();
  const options = ORDER.filter((m) => missing.includes(m) && ASKABLE[m]).map((m) => ASKABLE[m]!);
  const [picked, setPicked] = useState<Set<AskField>>(new Set(options.map((o) => o.field)));
  const [status, setStatus] = useState<InfoRequestStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const requestId = useRef(newRequestId());

  useEffect(() => {
    void contactRecordApi.infoRequestStatus(leadId).then(setStatus).catch(() => setStatus({}));
  }, [leadId]);

  const open = !!status?.live && !status.answered;
  const send = async (channel: LinkChannel, resend = false) => {
    setBusy(true);
    try {
      const out = await contactRecordApi.sendInfoRequest(leadId, { fields: [...picked], channel, clientRequestId: requestId.current, ...(resend ? { resend: true } : {}) });
      if (out.status === "copied") {
        if (await copyText(out.link)) success("Link copied", "Paste it into WhatsApp or a message.");
        else error("Couldn't copy", out.link);
      } else if (out.status === "queued") success("Request waiting", `The text will send ${out.words}`);
      else success("Request sent");
      onSent();
      onClose();
    } catch (e: unknown) {
      error("Not sent", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
      requestId.current = newRequestId();
    }
  };

  const btn = `rounded-md border border-[var(--on-border)] px-3 py-1.5 text-sm hover:bg-[var(--on-row-hover)] disabled:opacity-60 ${FOCUS}`;
  return (
    <DialogShell title="Request missing info" onClose={onClose}>
      {status?.createdAt && (
        <p className="text-sm">
          Sent {fmtDay(status.createdAt)} · {status.answered ? "answered" : open ? "not answered yet" : "expired"}
          {open ? ` · ${status.sendsLeft ?? 0} send${status.sendsLeft === 1 ? "" : "s"} left` : ""}
        </p>
      )}
      {open ? (
        <div className="space-y-2">
          <p className="text-sm text-[var(--on-text-muted)]">The open request can be sent again (the old link stops working).</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !status?.sendsLeft} onClick={() => void send("sms", true)} className={btn}>Resend by text</button>
            <button type="button" disabled={busy || !status?.sendsLeft} onClick={() => void send("email", true)} className={btn}>Resend by email</button>
            <button type="button" disabled={busy || !status?.sendsLeft} onClick={() => void send("copy", true)} className={btn}>Copy a new link</button>
          </div>
        </div>
      ) : options.length === 0 ? (
        <p className="text-sm text-[var(--on-text-muted)]">Nothing on this contact can be asked on the form (phone and email are needed to send it).</p>
      ) : (
        <div className="space-y-3">
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium mb-1">Questions to ask (only these, and only while still empty)</legend>
            {options.map((o) => (
              <label key={o.field} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={picked.has(o.field)}
                  onChange={(e) => setPicked((p) => {
                    const n = new Set(p);
                    if (e.target.checked) n.add(o.field);
                    else n.delete(o.field);
                    return n;
                  })}
                  className={FOCUS}
                />
                {o.label}
              </label>
            ))}
          </fieldset>
          <p className="text-xs text-[var(--on-text-muted)]">The text starts with your name, e.g. &ldquo;Miguelina at Lifeline: please complete your profile (1 minute)…&rdquo;, in Spanish for Spanish speakers.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-primary disabled={busy || picked.size === 0} onClick={() => void send("sms")} className={`rounded-md bg-[var(--on-tab-active)] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60 ${FOCUS}`}>Send by text</button>
            <button type="button" disabled={busy || picked.size === 0} onClick={() => void send("email")} className={btn}>Send by email</button>
            <button type="button" disabled={busy || picked.size === 0} onClick={() => void send("copy")} className={btn}>Copy link</button>
          </div>
        </div>
      )}
    </DialogShell>
  );
}
