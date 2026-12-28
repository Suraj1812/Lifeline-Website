/**
 * Work statuses for the CRM Status field (`customFields.status`), shared by the website and the server.
 *
 * The Status field holds two kinds of values side by side (Aditya, 9 Dec 2026: "why make two"):
 *  - the old Ontraport lifecycle values (Prospect, ALUMNI, Evaluation, Customer, Confirmed, ...);
 *  - the five work values below, which say whether a person still needs help from the team.
 *
 * Rules:
 *  - A person who sends a form or makes a booking gets "New Inquiry" when Status is empty, or when it is
 *    "Handled" (they came back). Lifecycle values are never overwritten by an inquiry.
 *  - A store purchase or subscription sets "Customer" when Status is empty or one of the work values.
 *
 * Note for future automations: the graph publisher emits at most 5 field events per write, counting top-level
 * fields first, and a brand-new contact emits only `lead-created`. An automation that must start when Status
 * becomes "New Inquiry" cannot rely on a `field-updated` event; trigger on the form or booking instead.
 *
 * Pure: no Firebase, no browser APIs.
 */

export const WORK_STATUSES = [
  "New Inquiry",
  "Needs a Call",
  "Interested in a Program",
  "Follow-Up Needed",
  "Handled",
] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];

export const NEW_INQUIRY: WorkStatus = "New Inquiry";
export const HANDLED: WorkStatus = "Handled";

/** People who still need the team: every work value except Handled. */
export const NEEDS_HELP: readonly WorkStatus[] = WORK_STATUSES.filter((s) => s !== HANDLED);

/** Option colours for the Field Editor and the list chips. Darker shades: the chip label uses the normal text
 *  colour, so these only tint the dot and the chip background. */
export const WORK_STATUS_COLORS: Record<WorkStatus, string> = {
  "New Inquiry": "#7c3aed",
  "Needs a Call": "#d97706",
  "Interested in a Program": "#2563eb",
  "Follow-Up Needed": "#ea580c",
  Handled: "#16a34a",
};

function norm(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isEmptyStatus(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
}

/** True for the five work values, ignoring case and surrounding spaces. */
export function isWorkStatus(value: unknown): boolean {
  const v = norm(value);
  return v !== "" && WORK_STATUSES.some((s) => s.toLowerCase() === v);
}

/**
 * The status an inquiry should write, or null to leave Status as it is.
 * New contact: "New Inquiry" when Status is empty. Existing contact: also when Status is "Handled".
 */
export function inquiryStatusFor(current: unknown, isNew: boolean): WorkStatus | null {
  if (isEmptyStatus(current)) return NEW_INQUIRY;
  if (!isNew && norm(current) === HANDLED.toLowerCase()) return NEW_INQUIRY;
  return null;
}

/** May a purchase or subscription set Status to "Customer"? Yes when it is empty or a work value. */
export function customerAllowed(current: unknown): boolean {
  return isEmptyStatus(current) || isWorkStatus(current);
}

/** The Ontraport lifecycle part of Status: work values read as empty (for residential status displays). */
export function lifecycleStatusOf(value: unknown): string | undefined {
  if (isEmptyStatus(value) || isWorkStatus(value)) return undefined;
  return String(value);
}

/** Fixed labels for where an inquiry came from. Never copy free text (a health condition) into a label. */
export const INQUIRY_LABELS: Record<string, string> = {
  "contact-form": "Contact form",
  "program-interest": "Program interest form",
  "health-condition": "Health page",
  "landing-page-ads": "Landing page",
  "cp-booking": "Care partner booking",
  booking: "Booking",
  "callback-request": "Callback request",
  chatbot: "Chat callback",
};

export function inquiryLabelFor(source: string | undefined): string {
  if (!source) return "Inquiry";
  return INQUIRY_LABELS[source] ?? "Inquiry";
}

/** The `lastInquiry` map without its time; each side adds `at` as a Firestore Timestamp. */
export interface LastInquiryFields {
  source: string;
  label: string;
  program?: string;
}

/** Builds the map with no undefined values (Firestore rejects undefined and fails the whole write). */
export function buildLastInquiry(input: { source: string; labelKey?: string; program?: unknown }): LastInquiryFields {
  const out: LastInquiryFields = {
    source: input.source,
    label: inquiryLabelFor(input.labelKey ?? input.source),
  };
  if (typeof input.program === "string" && input.program.trim() !== "") out.program = input.program.trim();
  return out;
}
