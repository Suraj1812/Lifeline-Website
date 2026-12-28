/**
 * Types for the LP Conversions dashboard (/admin/lp-conversions).
 *
 * The dashboard tracks landing-page leads through the funnel:
 *   form fill → call done → note added → program enrolled (revenue)
 *
 * Data is composed in `services/lpConversionsService.ts` from three existing
 * Firestore collections: lifeline_leads, lifeline_lead_activities,
 * lifeline_program_enrollments. See plan file for full design.
 */

import type { Lead, LeadActivity, LeadStage } from "./lead";

/**
 * Filter state for the dashboard. URL-serialized so views are bookmarkable.
 */
export interface LPConversionsFilters {
  /** ISO date YYYY-MM-DD (inclusive lower bound) */
  from: string;
  /** ISO date YYYY-MM-DD (inclusive upper bound) */
  to: string;
  /** Multi-select; empty = all */
  campaignSource: string[];
  /** Multi-select; empty = all */
  landingPageSlug: string[];
  /** Multi-select of assignedTo IDs; empty = all */
  assignedTo: string[];
  /** Multi-select of stages; empty = all */
  stage: LeadStage[];
}

/** Top-of-page KPI numbers + previous-period deltas. */
export interface KPIData {
  formFills: number;
  callsDone: number;
  notesAdded: number;
  enrolled: number;
  /** Multi-currency aware; one entry per currency present. */
  revenue: Array<{ currency: string; amount: number }>;
  deltas: {
    formFillsPct: number | null;
    callsDonePct: number | null;
    notesAddedPct: number | null;
    enrolledPct: number | null;
    revenuePct: number | null;
  };
}

/** One day bucket for the trend chart. `date` is YYYY-MM-DD in the local TZ. */
export interface TrendBucket {
  date: string;
  fills: number;
  calls: number;
  enrolled: number;
}

/** One row in a breakdown table (by campaign source, by LP, by agent). */
export interface BreakdownRow {
  /** Display label — e.g. "gads-dyh-us-apr26" or "detox-your-health" or "Rakesh" */
  key: string;
  /** Optional secondary label (e.g. agent name vs id) */
  secondary?: string;
  formFills: number;
  callsDone: number;
  notesAdded: number;
  pctReachedByCall: number; // (callsDone / formFills) * 100, clamped to 100
  enrolled: number;
  pctEnrolled: number; // (enrolled / formFills) * 100
  revenue: Array<{ currency: string; amount: number }>;
}

/** Lead timeline — visit-to-call milestones. Nulls indicate "not yet reached". */
export interface LeadTimeline {
  /** Earliest `page_viewed` journey event for the lead's sessionId. */
  firstLandedAt: string | null;
  /** `lead.createdAt` — moment the form was submitted. */
  formFilledAt: string;
  /** Earliest `lifeline_lead_activities` doc with type='call', any outcome. */
  firstCallAttemptedAt: string | null;
  /** Earliest call activity with outcome ∈ {'connected', 'meeting-scheduled'}. */
  firstCallConnectedAt: string | null;
  /** Earliest qualifying enrollment (status ∈ {'active','expired'}). */
  firstEnrolledAt: string | null;
  /** Derived durations in milliseconds — null if either end is null. */
  timeToFillMs: number | null;          // firstLandedAt → formFilledAt
  timeToFirstCallMs: number | null;     // formFilledAt → firstCallAttemptedAt
  timeToConnectMs: number | null;       // firstCallAttemptedAt → firstCallConnectedAt
  timeToEnrollMs: number | null;        // formFilledAt → firstEnrolledAt
}

/** One row in the operational lead worklist. PII is plaintext-decrypted. */
export interface WorklistRow {
  id: string;
  /** Plaintext after decryption; "[encrypted]" if decrypt failed. */
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  source: string;
  campaignSource: string;
  landingPageSlug: string;
  kwVariant: string;
  /** Google Ads {keyword} macro — actual search query. May be empty. */
  utmTerm: string;
  /** Free-text health-challenge answer from the LP hero form. Empty if not provided. */
  goal: string;
  /** Lead's preferred callback time (if they picked one on the LP). Rep-facing display
   *  string in the lead's local tz, e.g. "Thu, Jun 20, 2:00 PM CDT". Empty if none. */
  preferredCallbackDisplay: string;
  /** UTC ISO instant of the preferred callback (empty if none) — for sort/relative use. */
  preferredCallbackAt: string;
  timeline: LeadTimeline;
  stage: LeadStage;
  assignedToName: string;
  createdAt: string;
  /** Max(createdAt) across all activities for this lead, or fallback to lead.updatedAt. */
  lastActivityAt: string;
  /** Counts of activities WITHIN the dashboard's current date range. */
  callsInRange: number;
  notesInRange: number;
  /** Recent calls (most recent first, up to 5) — used by expanded tile. */
  recentCalls: LeadActivity[];
  /** Recent notes (most recent first, up to 5) — used by expanded tile. */
  recentNotes: LeadActivity[];
  /** Whether the lead has at least one active|expired enrollment. */
  isEnrolled: boolean;
  /** Active enrollments matched to this lead (joined by email). */
  enrollmentSummaries: Array<{ programSlug: string; status: string; amount: number; currency: string; enrolledAt: string }>;
  /** Underlying Lead doc for row actions (LogCallModal needs the full object). */
  raw: Lead;
}

/** Phase 1 return shape — aggregate data driving KPI strip, trend, breakdowns. */
export interface AggregateResult {
  kpi: KPIData;
  trend: TrendBucket[];
  breakdowns: {
    byCampaignSource: BreakdownRow[];
    byLpSlug: BreakdownRow[];
    byAgent: BreakdownRow[];
    /** Group by utmTerm (the Google Ads {keyword} macro) or, if absent,
     *  by kwVariant (the ?kw= URL param). Tells you which keyword/variant
     *  drove the lead. */
    byKeyword: BreakdownRow[];
  };
  /** Filtered leadIds (in created-at desc) — fed to Phase 2 for the worklist. */
  filteredLeadIds: string[];
  /** Map of leadId → row context, used by Phase 2 to enrich worklist rows. */
  leadById: Map<string, Lead>;
  /** Filter dropdown options — sourced from UNFILTERED LP leads in range so
   *  users can pick any value, not just ones that survive the current filter. */
  availableOptions: {
    campaignSources: string[];
    lpSlugs: string[];
    agents: Array<{ id: string; name: string }>;
  };
  /** Sanity-check diagnostics — exposed in dev mode to detect silent breakage. */
  diagnostics: {
    leadsScanned: number;
    leadsAfterFilters: number;
    matchRateLeadToEnrollment: number;
    leadsMissingLpSlug: number;
    decryptFailures: number;
    rangeCappedAt90Days: boolean;
    /** Leads dropped because tagged `test_lead` or `exclude_from_reports` (B3). */
    testLeadsExcluded: number;
    /** Enrollments where >1 lead matched by phone/email — most-recent wins (B5). */
    dupeContactMatches: number;
    /** Enrollments in range that didn't match any lead in the filtered set. */
    unmatchedEnrollments: number;
  };
}

/** Phase 2 return shape — page of worklist rows. */
export interface WorklistPage {
  rows: WorklistRow[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

/** Hard cap on date range for v1 (performance guardrail). */
export const MAX_RANGE_DAYS = 90;

/** Source value for LP leads — must match what /api/landing/lead writes. */
export const LEAD_SOURCE_LP = "landing-page-ads" as const;
