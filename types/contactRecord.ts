/**
 * The contact page Overview, as the server sends it. Functions cannot import from the repo root, so the website keeps
 * a byte-identical copy at types/contactRecord.ts and a test fails if they drift.
 *
 * Dates are ISO strings. Money is in cents. Nothing here is written to Firestore.
 */

export type JourneyKey = "kyh" | "dyh" | "tyh" | "syh_eyh" | "residential" | "store" | "workshops" | "app";

/** How a tile is coloured: finished, in progress, not started, stopped, or needs attention. */
export type JourneyTone = "done" | "active" | "notyet" | "cancelled" | "attention";

/** One record behind a tile, shown when the tile is opened. */
export interface TileItem {
  at?: string;
  text: string;
  detail?: string;
}

export interface JourneyTile {
  key: JourneyKey;
  label: string;
  /** Machine state, e.g. "done_paid", "faithful", "none". */
  state: string;
  /** What the tile says, e.g. "Done · paid", "Faithful", "—". */
  stateLabel: string;
  /** How many records of this kind (bookings, enrollments, orders…). */
  count: number;
  /** One short line under the state, e.g. "14 Mar 2026 · paid" or "Next due 9 Nov". */
  detail?: string;
  tone: JourneyTone;
  /** True when a source this tile needs could not be read: the page says "Couldn't load", never "—". */
  failed: boolean;
  /** Extra words for flags on this tile, e.g. ["Reorder due"] or ["Lapsed"]. */
  flags: string[];
  /** The records behind the state, newest first (up to 10), shown when the tile is opened. */
  items: TileItem[];
}

export interface ValueWithSource {
  value: string;
  /** Where it came from, in words: "CRM", "App profile", "KYH intake 14 Mar 2026"… */
  source: string;
  at?: string;
}

export interface QuickFacts {
  birthday?: ValueWithSource;
  language?: string;
  carePartner?: string;
  referralCode?: string;
  currentProgram?: string;
  healthConcerns: ValueWithSource[];
  heardAboutUs?: string;
  /** Rule (Aditya, 4 Nov): newest shipping address from a paid enrollment or store order, else the CRM fields. */
  address?: { line: string; city?: string; state?: string; zip?: string; source: string; at?: string };
  allergies: {
    status: "listed" | "none-reported" | "not-recorded";
    items: ValueWithSource[];
    noneReportedFrom: ValueWithSource[];
  };
  medications: ValueWithSource[];
  spend: { programsCents: number; storeCents: number };
  customerSince?: string;
  lastActivityAt?: string;
}

export interface LastMessage {
  channel: "whatsapp" | "email" | "sms" | "call";
  direction: "in" | "out";
  at: string;
  /** A short preview (WhatsApp/SMS text, email subject, call outcome). */
  preview?: string;
  /** Staff name when the record says who handled it. */
  handledBy?: string;
  /** Set when the newest message is from the customer: days since it arrived. */
  waitingDays?: number;
}

export interface StoreOrderRow {
  id: string;
  at?: string;
  items: string;
  totalCents: number;
  source: "Website" | "In person" | "Other";
}

export interface StoreHistory {
  orders: StoreOrderRow[];
  orderCount: number;
  spendCents: number;
  /** Middle value of the gaps between paid orders, in days (needs 2+ orders). */
  usualGapDays?: number;
  nextDueAt?: string;
  topProducts: string[];
}

export interface OverviewTask {
  id: string;
  title: string;
  dueAt?: string;
  assignedToName?: string;
  overdue: boolean;
}

export type MissingField = "birthday" | "gender" | "language" | "healthConcerns" | "allergies" | "address" | "phone" | "email";

export interface OverviewBanner {
  kind: "duplicate" | "possibleMatch" | "staffOrTest" | "sendingPaused" | "deceased";
  text: string;
  /** Lead ids for the duplicate / possible-match links. */
  leadIds?: string[];
}

export interface HeaderChip {
  text: string;
  tone: JourneyTone | "alert";
}

export type SectionName = "timeline" | "messages" | "questionnaires" | "sessions" | "residential" | "marketing" | "system";

/** A folded row on the Overview: its title and one summary line; the rows load when it is opened. */
export interface FoldedRow {
  name: SectionName;
  title: string;
  summary: string;
}

export interface SectionRow {
  at?: string;
  label: string;
  value?: string;
  /** Where the row came from or who wrote it. */
  source?: string;
}

export interface SectionGroup {
  heading?: string;
  rows: SectionRow[];
}

export interface SectionView {
  name: SectionName;
  title: string;
  groups: SectionGroup[];
  /** True when more rows exist than are shown. */
  truncated: boolean;
  failures: string[];
}

export interface ContactOverview {
  leadId: string;
  /** Canonical (oldest) contact of this person; differs from leadId on a duplicate. */
  personId: string;
  leadIds: string[];
  clientId?: number;
  customerSince?: string;
  chips: HeaderChip[];
  banners: OverviewBanner[];
  quick: QuickFacts;
  lastMessage?: LastMessage;
  tasks: OverviewTask[];
  missing: MissingField[];
  tiles: JourneyTile[];
  store?: StoreHistory;
  folded: FoldedRow[];
  /** Source sections that could not be read. */
  failures: string[];
  computedAt: string;
  /** Ontraport marks this person deceased: the page refuses every send. */
  isDeceased: boolean;
  /** Server time spent, for the speed log. */
  ms: number;
}
