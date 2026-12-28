/**
 * The "latest inquiry" shown in the Contacts list, the side panel and the contact page: which program, where it
 * came from, the person's own words and when. Reads fields that already exist; `lastInquiry` (written by forms
 * and bookings since Dec 2026) adds a reliable source/time, older contacts fall back to their first-touch fields.
 */
import type { Lead } from "@/types/lead";
import { inquiryLabelFor } from "@/functions/src/shared/inquiryStatus";

/** Program id or slug (lower case) → short display name. */
export type ProgramNames = Map<string, string>;

export interface InquiryView {
  /** Program display name, or the stored value when it is not a known program. */
  program?: string;
  /** Raw program value (id or slug) for filtering. */
  programKey?: string;
  /** Where it came from, e.g. "Contact form". */
  label?: string;
  /** The person's own words, when they wrote any. */
  text?: string;
  /** ISO time of the inquiry (latest form/booking, else when the contact was added). */
  at?: string;
}

/** Sources whose first touch counts as an inquiry when there is no `lastInquiry` yet. */
const INQUIRY_SOURCES = new Set([
  "contact-form", "program-interest", "health-condition", "landing-page-ads", "cp-booking", "booking", "callback-request",
]);

export function programNameFor(value: string | undefined, names: ProgramNames): string | undefined {
  const v = (value ?? "").trim();
  if (!v) return undefined;
  return names.get(v) ?? names.get(v.toLowerCase()) ?? v;
}

/** The person's own words: contact message, health page concern, or landing-page goal. */
export function inquiryText(lead: Lead): string | undefined {
  for (const t of [lead.message, lead.concern, lead.goal]) {
    if (typeof t === "string" && t.trim()) return t.trim();
  }
  return undefined;
}

export function inquiryFor(lead: Lead, names: ProgramNames): InquiryView {
  const li = lead.lastInquiry;
  const programKey = (li?.program || lead.programInterest || "").trim() || undefined;
  const fromSource = li?.source ?? (INQUIRY_SOURCES.has(lead.source) ? lead.source : undefined);
  return {
    program: programNameFor(programKey, names),
    programKey,
    label: li?.label ?? (fromSource ? inquiryLabelFor(fromSource) : undefined),
    text: inquiryText(lead),
    at: li?.at ?? (fromSource ? lead.createdAt : undefined),
  };
}

/** True when there is anything worth showing. */
export function hasInquiry(v: InquiryView): boolean {
  return !!(v.program || v.label || v.text);
}
