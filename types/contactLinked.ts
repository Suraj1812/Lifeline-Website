/**
 * Shape of GET /api/contacts/:id/linked — the unified contact record.
 *
 * Mirrors what functions/src/api/contacts.ts returns. Read-only: nothing here is ever
 * written back.
 *
 * PHI: identifiers for OTHER people (the duplicate-contact list, the identifier echo) arrive
 * masked. This person's own details do not — the app account's email and phone, and the
 * shipping address and companion under `shipping`, are sent in full, because staff cannot
 * contact or ship to a masked value and would only retype it from another tab. The endpoint
 * is gated on `leads.view` and every read is audit-logged.
 */

/**
 * certain — an explicit stored link or the auth system (app ID, Firebase Auth)
 * strong  — a unique identifier (email in either storage form, lead id, customer id)
 * weak    — phone only. Shared within families; never proof of identity.
 */
export type MatchConfidence = "certain" | "strong" | "weak";

export interface MatchProvenance {
  key: string;
  display: string;
  confidence: MatchConfidence;
}

export interface LinkedRecord {
  id: string;
  confidence: MatchConfidence;
}

export interface LinkedContact extends LinkedRecord {
  name: string;
  email: string;
  stage: string | null;
  source: string | null;
  createdAt: string | null;
}

export interface LinkedEnrollment extends LinkedRecord {
  /** "crm" = lifeline_program_enrollments; "app" = users.paymentHistory. */
  source: "crm" | "app";
  programSlug: string | null;
  /** Residential is encoded as an "r" segment in programConfig.pathName ("tyh - r - a"). */
  isResidential?: boolean;
  /** TYH with a batch letter but no "r" segment — the digital course rather than a placement. */
  isDigital?: boolean;
  /** Cohort letter from the same path string, e.g. "A". */
  batch?: string | null;
  fromProgram?: string | null;
  status: string | null;
  amountPaidCents: number | null;
  currency: string;
  /**
   * True when the currency was inferred from the user's location rather than stored.
   * Only Stripe writes a correct currency; hand-entered payments default to "inr" even
   * for US customers (130 such entries, including 3 paid by US-only Zelle).
   */
  currencyInferred: boolean;
  paymentMethod?: string | null;
  enrolledAt: string | null;
}

export interface LinkedOrder extends LinkedRecord {
  orderNumber: string | null;
  paymentStatus: string | null;
  totalDollars: number | null;
  createdAt: string | null;
}

export interface LinkedBooking extends LinkedRecord {
  programSlug: string | null;
  paymentStatus: string | null;
  amountPaidCents: number | null;
  startTime: string | null;
}

/** A shipping address flattened to primitives; null street means we never held one. */
export interface ShippingAddressLine {
  street: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  country: string | null;
}

/**
 * Where a programme kit ships and whether it ever did — from the enrollment document,
 * which is authoritative, NOT the lead's `customFields.address_*` mirror.
 *
 * Only enrolments that ship appear here. `requiresShipping === undefined` counts as
 * shipping: legacy DYH enrolments predate the flag and every automatic path skips them.
 */
export interface LinkedShipping extends LinkedRecord {
  programSlug: string | null;
  status: string | null;
  requiresShipping: boolean;
  detailsCompleted: boolean;
  address: ShippingAddressLine | null;
  /**
   * no_address  — never collected; the customer closed the tab after paying
   * not_queued  — we hold an address but ShipStation was never given the order
   * queued      — sent to ShipStation
   * shipped     — a tracking number exists
   */
  state: "no_address" | "not_queued" | "queued" | "shipped";
  shipStationOrderId: string | null;
  trackingNumber: string | null;
  /** Set when a push failed; the error used to be swallowed as "non-blocking". */
  pushError: string | null;
  /** Builds the link that lets the customer supply a missing address themselves. */
  resumeSessionId: string | null;
  companion: {
    name: string | null;
    email: string | null;
    phone: string | null;
    usePrimaryAddress: boolean;
    /** Only when it differs from the buyer's — otherwise null, since that is shown above. */
    address: ShippingAddressLine | null;
  } | null;
}

export interface LinkedAppSubscription {
  id: string;
  isActive: boolean | null;
  startDate: string | null;
  endDate: string | null;
}

export interface LinkedActivity {
  id: string;
  type: string | null;
  title: string | null;
  createdAt: string | null;
}

export interface AppAccount {
  uid: string;
  name: string | null;
  email: string;
  phone: string | null;
  createdAt: string | null;
  assignedAp: string | null;
  /** Human-readable care partner name; falls back to null when the id cannot be resolved. */
  assignedApName: string | null;
  crmLeadId: string | null;
  registeredProgram: string | null;
  isResidential: boolean;
  isDigital: boolean;
  batch: string | null;
  matchedBy: MatchProvenance;
}

export type ExclusionReason =
  | "not-paid"
  | "phone-only-match"
  | "suspect-amount"
  | "no-amount";

export interface MoneySummary {
  totalCents: number;
  bySource: Partial<Record<"order" | "enrollment" | "booking" | "invoice" | "payment", number>>;
  includedCount: number;
  excluded: { reason: ExclusionReason; count: number; cents: number }[];
  lines: { id: string; source: string; cents: number; included: boolean; reason?: ExclusionReason }[];
}

export interface SuppressionState {
  self: { marketing: string; delivery: string };
  effective: { marketing: string; delivery: string };
  conflicts: { leadId: string; field: "marketing" | "delivery"; value: string }[];
}

export interface AppActivity {
  total: number;
  counts: {
    assessments?: number;
    questionnaires?: number;
    programAdmissions?: number;
    programInterests?: number;
    programFeedback?: number;
    journeyFeedback?: number;
    attachments?: number;
  };
  recent: {
    assessments?: Array<{ id: string; domain: string | null; subDomain: string | null; score: unknown; completed: boolean; takenAt: string | null }>;
    admissions?: Array<{ id: string; programTitle: string | null; status: string | null; riskScore: unknown; submittedAt: string | null }>;
    interests?: Array<{ id: string; programTitle: string | null; programType: string | null; shownAt: string | null }>;
    feedback?: Array<{ id: string; programType: string | null; rating: unknown; submittedAt: string | null }>;
  };
}

export interface ContactLinkedResponse {
  /** Set when the lifeline_ops kill switch is on. No other field is populated. */
  disabled?: boolean;
  leadId: string;
  resolvedAt: string;
  identifiers: { email: string | null; phone: string | null; uids: string[] };
  appAccount: AppAccount | null;
  /** What the person has DONE in the app. Null when no app account resolved. */
  appActivity: AppActivity | null;
  /** More than one app account matched. Shown side by side — never auto-picked. */
  ambiguousAppAccounts: { uid: string; matchedBy: MatchProvenance }[];
  otherContacts: LinkedContact[];
  enrollments: LinkedEnrollment[];
  orders: LinkedOrder[];
  bookings: LinkedBooking[];
  shipping: LinkedShipping[];
  appSubscriptions: LinkedAppSubscription[];
  activity: LinkedActivity[];
  channels: { emailLogCount: number; whatsappConversationId: string | null };
  channelStatus: {
    app: string;
    athome: { dyh: boolean; tyh: boolean; syh: boolean };
    kyh: boolean;
    orders: boolean;
    whatsapp: boolean;
    residential: boolean;
  };
  money: MoneySummary;
  /** App payments not statable in USD — shown, never converted, never in the total. */
  moneyNotInUsd: {
    id: string;
    programSlug: string | null;
    amountCents: number | null;
    currency: string;
  }[];
  suppression: SuppressionState;
  /** Collections where a result cap was hit — so a short list never reads as complete. */
  truncated: string[];
  /** Sections that errored. Render these as "couldn't load", NEVER as empty. */
  failures: string[];
}
