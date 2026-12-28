/**
 * "Schedule" (Aditya, 4 Nov 2026): pick a care partner's KYH calendar (their own care partner pre-selected) and send
 * the booking link by text or email, or copy it. The link fills in their name, email and phone; they pick a time and
 * pay as usual. The KYH tile then shows "Link sent · not booked yet" until they book.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { contactRecordApi, newRequestId, type BookingCalendar, type LinkChannel } from "@/services/contactRecordApi";
import { useToast } from "@/contexts/ToastContext";
import DialogShell, { copyText } from "./DialogShell";
import { FOCUS, fmtDay } from "./format";

interface Props {
  leadId: string;
  onClose: () => void;
  onSent: () => void;
}

export default function ScheduleDialog({ leadId, onClose, onSent }: Props) {
  const { success, error } = useToast();
  const [calendars, setCalendars] = useState<BookingCalendar[] | null>(null);
  const [profileId, setProfileId] = useState("");
  const [eventId, setEventId] = useState("");
  const [last, setLast] = useState<{ sentAt: string; bookedAt?: string } | undefined>();
  const [busy, setBusy] = useState(false);
  const requestId = useRef(newRequestId());

  useEffect(() => {
    void contactRecordApi.bookingCalendars(leadId).then((d) => {
      setCalendars(d.calendars);
      setLast(d.lastLink);
      const first = d.calendars.find((c) => c.profileId === d.defaultProfileId) ?? d.calendars[0];
      if (first) {
        setProfileId(first.profileId);
        setEventId(first.events[0]?.id ?? "");
      }
    }).catch(() => setCalendars([]));
  }, [leadId]);

  const cal = useMemo(() => calendars?.find((c) => c.profileId === profileId), [calendars, profileId]);

  const send = async (channel: LinkChannel) => {
    if (!profileId || !eventId) return;
    setBusy(true);
    try {
      const out = await contactRecordApi.sendBookingLink(leadId, { profileId, eventTypeId: eventId, channel, clientRequestId: requestId.current });
      if (out.status === "copied") {
        if (await copyText(out.link)) success("Link copied", "Paste it into WhatsApp or a message.");
        else error("Couldn't copy", out.link);
      } else if (out.status === "queued") success("Link waiting", `The text will send ${out.words}`);
      else success("Booking link sent");
      onSent();
      onClose();
    } catch (e: unknown) {
      error("Not sent", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
      requestId.current = newRequestId();
    }
  };

  const input = `mt-1 w-full rounded-md border border-[var(--on-border)] bg-transparent px-2 py-1.5 text-sm ${FOCUS}`;
  const btn = `rounded-md border border-[var(--on-border)] px-3 py-1.5 text-sm hover:bg-[var(--on-row-hover)] disabled:opacity-60 ${FOCUS}`;
  return (
    <DialogShell title="Send a booking link" onClose={onClose}>
      {last && <p className="text-sm">Last link sent {fmtDay(last.sentAt)} · {last.bookedAt ? `booked ${fmtDay(last.bookedAt)}` : "not booked yet"}</p>}
      {!calendars ? (
        <p className="text-sm text-[var(--on-text-muted)]">Loading calendars…</p>
      ) : calendars.length === 0 ? (
        <p className="text-sm text-[var(--on-warning)]">No care partner calendar takes KYH bookings right now.</p>
      ) : (
        <div className="space-y-3">
          <label className="block text-sm">Calendar
            <select value={profileId} onChange={(e) => { setProfileId(e.target.value); setEventId(calendars.find((c) => c.profileId === e.target.value)?.events[0]?.id ?? ""); }} className={input}>
              {calendars.map((c) => <option key={c.profileId} value={c.profileId}>{c.name}</option>)}
            </select>
          </label>
          {cal && cal.events.length > 1 && (
            <label className="block text-sm">Session
              <select value={eventId} onChange={(e) => setEventId(e.target.value)} className={input}>
                {cal.events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
              </select>
            </label>
          )}
          <p className="text-xs text-[var(--on-text-muted)]">Their name, email and phone are filled in on the booking page; they pick a time and pay as usual. The link works for 7 days or until they book.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-primary disabled={busy || !eventId} onClick={() => void send("sms")} className={`rounded-md bg-[var(--on-tab-active)] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60 ${FOCUS}`}>Send by text</button>
            <button type="button" disabled={busy || !eventId} onClick={() => void send("email")} className={btn}>Send by email</button>
            <button type="button" disabled={busy || !eventId} onClick={() => void send("copy")} className={btn}>Copy link</button>
          </div>
        </div>
      )}
    </DialogShell>
  );
}
