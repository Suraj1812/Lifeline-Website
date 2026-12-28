/**
 * Ask — shapes the CRM Ask page shares with the server (functions/src/ask/types.ts).
 * Keep them identical; the stored job document stays server-only.
 */

export type ProviderId = "gemini" | "claude" | "openai";
export const PROVIDER_IDS: readonly ProviderId[] = ["gemini", "claude", "openai"];

/** `waiting` = Ask asked the people in the conversation a question and is waiting for a reply. */
export type AskStatus = "queued" | "running" | "done" | "partial" | "failed" | "cancelled" | "refused" | "waiting";
export type AskRegion = "global" | "india";

export type FilterOp = "eq" | "neq" | "in" | "contains" | "gte" | "lte" | "between" | "exists" | "missing";

export interface AskFilter {
  field: string;
  op: FilterOp;
  value?: string | number | boolean | Array<string | number>;
}

export interface AskSort {
  field: string;
  dir: "asc" | "desc";
}

export interface CellValue {
  text: string;
  from?: string;
  flag?: "high" | "low" | "missing" | "earlier-stay";
}

export interface AskColumn {
  key: string;
  label: string;
  isAi?: boolean;
}

export interface AskRow {
  personId: string;
  leadId?: string;
  cells: Record<string, CellValue>;
}

export interface AskTable {
  columns: AskColumn[];
  rows: AskRow[];
}

/** One progress line. Labels hold counts only, never names or health values. */
export interface AskStep {
  at: string;
  label: string;
}

/** What GET /api/ask/:jobId returns (decrypted for the viewer). */
export interface AskJobView {
  id: string;
  status: AskStatus;
  question: string;
  createdAt: string;
  finishedAt?: string;
  steps: AskStep[];
  summary?: string;
  filtersText?: string[];
  notes?: string[];
  table?: AskTable;
  unchecked?: string[];
  providers: ProviderId[];
  costUsd: number;
  error?: string;
  uid: string;
  /** Conversation: the first question's job id, this message's place in it and who wrote it. */
  threadId?: string;
  turn?: number;
  senderName?: string;
  /** Set when status is `waiting`: the question Ask asked, with tap answers. */
  asked?: AskQuestion;
  /** Every message of the conversation, oldest first. */
  thread?: AskJobView[];
  threadCostUsd?: number;
  threadLimitUsd?: number;
}

export interface AskQuestion {
  question: string;
  options: string[];
}

export interface PeopleConfig {
  /** A user created on or after this UTC date counts (the Lifeline relaunch). ISO date. */
  lifelineSinceIso: string;
  /** Dial codes (digits only) that make a user Lifeline on their own. */
  usDialCodes: string[];
  /** `users.assignedAp` values the Backend sets on every new user; they are not a real care partner. */
  defaultCarePartnerIds: string[];
  /** India users never count in the global view. */
  excludeIndiaUsers: boolean;
  /** Email domains of staff mailboxes. */
  staffEmailDomains: string[];
  /** Lead ids always treated as test records. Ids only, so the config holds no PHI. */
  excludedLeadIds: string[];
  /** Normal length of a program in days (start + length = finished), by slug. Defaults: dyh 7, tyh 14, syh 84. */
  programLengthDays: Record<string, number>;
  /** A graduate with no activity for this many days has gone quiet (default 90). */
  goneQuietDays: number;
  /** A KYH done this many days ago with no program or residential since = "KYH, no next step" (default 30). */
  kyhNoNextStepDays: number;
}

export interface ProviderPrice {
  inPerMTok: number;
  outPerMTok: number;
}

export interface AskConfig {
  providers: ProviderId[];
  models: Record<ProviderId, string>;
  enabled: Record<ProviderId, boolean>;
  /** Resolved for the current environment (live or staging). */
  dailyLimitUsd: number;
  dailyLimitUsdLive: number;
  dailyLimitUsdStaging: number;
  perQuestionUsd: number;
  maxToolCalls: number;
  jobSeconds: number;
  callSeconds: number;
  maxRows: number;
  maxDetailPeople: number;
  prices: Record<ProviderId, ProviderPrice>;
  bpHigh: { sys: number; dia: number };
  bpLow: { sys: number; dia: number };
  rolloutUids: string[];
  people: PeopleConfig;
  /** How hard the AI thinks per turn (Claude effort; others ignore it). */
  effort: "low" | "medium" | "high";
  /** Spending limit of one conversation (all its messages), USD. */
  threadUsd: number;
  /** Ad account ids for the Meta and Google Ads tools (not secrets). */
  metaAdAccountId?: string;
  googleAdsCustomerId?: string;
  googleAdsLoginCustomerId?: string;
}
