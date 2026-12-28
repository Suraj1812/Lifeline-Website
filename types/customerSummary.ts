/**
 * One Record contract: the per-person summary that every One Record track reads and writes.
 * Spec: docs/superpowers/specs/2026-10-15-one-customer-one-record-design.md, section 4.
 * Journey fields (G0): G journey tracking design 2026-10-29, section 5.9 — profile.firstTouch and
 * lastTouch, activity, app, the 'web' history source and the Attribution type.
 * Saved summary (A1, design 2026-11-05): states, lists (ListId), hash, flags.isDeceased, profile.healthUnmapped;
 * history, channels.lead, missingInfo and suppression became optional (not written in release 1).
 *
 * Two byte-identical copies exist: types/customerSummary.ts (website, imported as
 * @/types/customerSummary) and functions/src/customer/types.ts (Cloud Functions; their
 * tsconfig compiles src/ only, so they cannot import from the repo root).
 * functions/tests/customer/typesContract.test.ts fails if the copies differ.
 *
 * Attribution has the same fields as Touch in functions/src/shared/attributionRules.ts. The copies
 * sit at different depths, so they cannot import it; the same test pins the two shapes together.
 *
 * Facts only: no name, email or phone. Money units follow functions/src/utils/contactMoney.ts:
 * orders.total is dollars x100; everything else is already cents.
 */

export type ChannelKey =
  | 'residential' | 'kyh' | 'dyh' | 'tyh' | 'syh' | 'eyh' | 'store' | 'workshops' | 'app' | 'lead';

export type ResidentialState = 'none' | 'interested' | 'evaluation' | 'booked' | 'attended' | 'alumni' | 'cancelled';
export type KyhState = 'none' | 'booked' | 'done_paid' | 'done_free';
export type ProgramState = 'none' | 'enrolled' | 'active' | 'completed' | 'unknown' | 'unpaid' | 'cancelled'; // dyh, tyh, syh; 'unknown' = the page's "Paid", 'unpaid' = "Not paid"
export type EyhState = 'none' | 'active' | 'graduated';
export type StoreState = 'none' | 'one_time' | 'repeat' | 'faithful';
export type WorkshopState = 'none' | 'registered' | 'attended';
export type AppState = 'none' | 'account' | 'program';
export type LeadState = 'new' | 'contacted' | 'customer';
export type ListId = 'faithful' | 'faithful_no_program' | 'bought_no_program' | 'reorder_due' | 'graduates_gone_quiet' | 'kyh_no_next_step';

/** The facts the six lists are cut from (saved summary A1, decisions D2–D5, D12–D14). */
export interface SummaryStates {
  startsLater: boolean;              // a program is 'enrolled' (D12)
  isGraduate: boolean;               // D3
  graduatedAt?: string;
  goneQuiet: boolean;                // D4 (graduates only)
  hadProgramOrResidential: boolean;  // D14
  reorderDue: boolean;               // store tile flag "Reorder due"
  lapsed: boolean;                   // store tile flag "Lapsed"
  kyhDoneAt?: string;                // latest past KYH done
  kyhNextStep: boolean;              // D5
}

export interface ChannelHistoryEntry {
  state: string;
  at: string;          // ISO
  source: 'order' | 'booking' | 'enrollment' | 'registration' | 'app' | 'web' | 'lead' | 'ontraport' | 'cp';
  sourceId: string;
}

export interface ChannelStatus<S extends string = string> {
  state: S;
  since?: string;      // ISO, when the current state began
  count: number;       // how many records of this channel
  lastAt?: string;     // ISO
  history?: ChannelHistoryEntry[]; // newest first, capped at 50 (not written in release 1)
}

/** Where a visitor came from at one point in time (same fields as attributionRules.ts Touch). */
export interface Attribution {
  channel: string;
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  clickIds?: { gclid?: string; gbraid?: string; wbraid?: string; fbclid?: string; msclkid?: string };
  landingPath?: string;
  referrerHost?: string;
  at: string;          // ISO
}

export interface CustomerSummary {
  leadId: string;
  env: 'live' | 'staging';
  personKey: string;            // the person's canonical lead id (Ask's oldest contact); equals leadId on the canonical card
  isCanonical: boolean;
  duplicateLeadIds: string[];
  clientId: number | null;      // person's lowest client ID
  channels: {
    residential: ChannelStatus<ResidentialState>;
    kyh: ChannelStatus<KyhState>;
    dyh: ChannelStatus<ProgramState>;
    tyh: ChannelStatus<ProgramState>;
    syh: ChannelStatus<ProgramState>;
    eyh: ChannelStatus<EyhState>;
    store: ChannelStatus<StoreState>;
    workshops: ChannelStatus<WorkshopState>;
    app: ChannelStatus<AppState>;
    lead?: ChannelStatus<LeadState>;  // not written in release 1
  };
  programs: Array<{
    slug: string;
    status: ProgramState | EyhState;
    startedAt?: string;
    endedAt?: string;
    source: 'website' | 'app' | 'cp' | 'ontraport';
    amountCents?: number;
  }>;
  store: {
    orderCount: number;
    orderCount12m: number;
    firstOrderAt?: string;
    lastOrderAt?: string;
    usualGapDays?: number;      // median gap, needs 2+ orders
    nextReorderDueAt?: string;  // lastOrderAt + usualGapDays
    topProducts: Array<{ productId?: string; name: string; qty: number }>; // max 5
    dataFrom: '2026-02-12' | 'ontraport';
  };
  app?: {                       // G0; absent until app activity is read
    firstOpenAt?: string;       // ISO
    opens30d: number;           // days with an app open in the last 30 (from openDays)
    topFeatures: string[];      // most used first
  };
  money: { programsCents: number; storeCents: number; ontraportCents: number; excludedCount: number };
  profile: {
    language?: 'en' | 'es';     // langOf (customer/sendContext.ts); absent when unknown
    healthTags: string[];       // the approved health list (customerSummary/healthList.ts), plain text (Aditya, 5 Nov)
    healthUnmapped: number;     // condition values that matched no tag (counted, never echoed)
    heardAboutUs?: string;
    referralCode?: string;
    carePartnerId?: string;
    address?: { city?: string; state?: string; zip?: string; country?: string; source: string }; // A1 writes { state, source } only
    birthdayKnown: boolean;
    gender?: string;
    firstTouch?: Attribution;   // G0; where they first came from
    lastTouch?: Attribution;    // G0; their latest non-direct source
  };
  missingInfo?: Array<'birthday' | 'gender' | 'language' | 'healthConcerns' | 'address' | 'phone' | 'email'>;
  lastCheckupAt?: string;
  lastContact?: { channel: 'email' | 'whatsapp' | 'sms' | 'call' | 'campaign'; at: string; direction?: 'in' | 'out' };
  activity?: {                  // G0; absent until journey activity is read
    lastActivityAt?: string;    // ISO, newest activity of any kind ("gone quiet" reads this)
    lastActivityKind?: ChannelHistoryEntry['source'];
    lastWebVisitAt?: string;    // ISO
    lastAppOpenAt?: string;     // ISO
  };
  states: SummaryStates;
  lists: ListId[];              // list ids this person is on (canonical lead only)
  suppression?: { emailSuppressedAny: boolean; waOptOutAny: boolean; smsOptOutAny: boolean };
  flags: { isStaffOrTest: boolean; isLifelinePerson: boolean; possibleMatches: number; isDeceased: boolean };
  rulesVersion: number;
  computedAt: string;
  sourceLeadUpdatedAt?: string;
  failures: string[];           // section names that could not be read
  hash: string;                 // sha256 of the card without hash and computedAt (unchanged cards are not rewritten)
}
