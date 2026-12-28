/**
 * Top of the contact page Overview: the latest inquiry — program, where it came from, when, and what the person
 * wrote, in full. Hidden when there is nothing to show (no form, booking or message on record).
 */
import type { Lead } from "@/types/lead";
import { useProgramNames } from "@/hooks/useProgramNames";
import { hasInquiry, inquiryFor } from "@/services/contacts/inquiry";
import { fmtDayTime } from "./format";

export default function LatestInquiryCard({ lead }: { lead: Lead }) {
  const names = useProgramNames();
  const inq = inquiryFor(lead, names);
  if (!hasInquiry(inq)) return null;
  const head = [inq.program, inq.label].filter(Boolean).join(" · ") || "Inquiry";
  return (
    <section aria-labelledby="latest-inquiry-title" className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] px-4 py-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h2 id="latest-inquiry-title" className="text-sm font-semibold text-[var(--on-text)]">Latest inquiry</h2>
        <span className="text-sm text-[var(--on-text)]">{head}</span>
        {inq.at && <span className="text-xs text-[var(--on-text-muted)]">· {fmtDayTime(inq.at)}</span>}
      </div>
      {inq.text ? (
        <p className="mt-1.5 text-sm text-[var(--on-text)] whitespace-pre-wrap break-words">{inq.text}</p>
      ) : (
        <p className="mt-1.5 text-sm text-[var(--on-text-muted)]">No message was written.</p>
      )}
    </section>
  );
}
