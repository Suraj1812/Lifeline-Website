/**
 * Types for the LP Traffic & Drop-offs section on /admin/lp-conversions.
 * See plan: /Users/divyanshkumar/.claude/plans/the-marketing-campaign-will-structured-crystal.md
 */

/** Mutually-exclusive behavior cohort per session. */
export type Cohort = "converted" | "formStarterNoSubmit" | "engagedNoSubmit" | "bounced" | "excluded";

export interface TrafficFilters {
  /** YYYY-MM-DD inclusive lower bound (interpreted local TZ). */
  from: string;
  /** YYYY-MM-DD inclusive upper bound. */
  to: string;
  /** Empty means all LPs. */
  landingPageSlug: string[];
}

export interface TrafficKPI {
  sessions: number;
  uniqueVisitors: number; // distinct LLTs (fallback: 1 LLT per session)
  formStarts: number;     // distinct sessions with at least one form_started
  formSubmits: number;    // distinct sessions with at least one form_submitted
  conversionPct: number;  // formSubmits / sessions * 100
  bouncePct: number;      // bounced cohort / classifiableSessions * 100
  deltas: {
    sessionsPct: number | null;
    uniqueVisitorsPct: number | null;
    formStartsPct: number | null;
    formSubmitsPct: number | null;
    conversionPp: number | null;   // percentage-point change
    bouncePp: number | null;        // pp; goal direction = lower
  };
}

export interface SourceQualityRow {
  /** e.g. "meta/cpc", "gads/cpc", "direct/none", "(unknown)" */
  key: string;
  sessions: number;
  bouncePct: number;
  scroll50Pct: number;   // % of sessions that hit 50% scroll
  scroll90Pct: number;   // % that hit 90%
  formStartPct: number;
  formFillPct: number;
}

export interface SectionMilestone {
  key: "loaded" | "scroll50" | "scroll90" | "sectionCta" | "formStarted" | "formSubmitted";
  label: string;
  count: number;
  pctOfLoaded: number;   // % of "loaded" baseline
}

export interface CtaBreakdownRow {
  /** CTA button source, e.g. "value_table", "final_cta", "consult_cta", "pain_solution". */
  source: string;
  /** Total cta_clicked events for this source (in range, included sessions only). */
  clicks: number;
  /** Distinct sessions that clicked it. */
  sessions: number;
}

export interface CohortCounts {
  converted: number;
  formStarterNoSubmit: number;
  engagedNoSubmit: number;
  bounced: number;
  /** Sum of the four cohorts above. Must equal classifiableSessions. */
  total: number;
}

export type PixelState = "unconfigured" | "configured-not-loaded" | "consent-denied" | "active";

export interface RetargetingHealth {
  gads: { state: PixelState; conversionId: string | null; note?: string };
  meta: { state: PixelState; pixelId: string | null; note?: string };
  tiktok: { state: PixelState; pixelId: string | null; note?: string };
  clarity: { state: PixelState; projectId: string | null; note?: string };
}

export interface TrafficAggregateResult {
  kpi: TrafficKPI;
  sourceQuality: SourceQualityRow[];
  sectionDropoff: SectionMilestone[];
  /** Per-button CTA click breakdown (by metadata.source). */
  ctaBreakdown: CtaBreakdownRow[];
  cohorts: CohortCounts;
  /** Per-day session counts (YYYY-MM-DD → count). Used by Daily trend chart. */
  sessionsByDate: Record<string, number>;
  /** Sessions grouped by lead.campaignSource (joined via LP slug → registry).
   *  Keys align with the existing By Campaign Source breakdown. */
  visitsByCampaignSource: Record<string, number>;
  /** Sessions grouped by LP slug (extracted from /lp/{slug} pagePath).
   *  Keys align with the existing By LP Slug breakdown. */
  visitsByLpSlug: Record<string, number>;
  /** Sessions grouped by utmTerm; "(none)" when missing. Keys align with the
   *  By Keyword breakdown's utmTerm-first lookup. */
  visitsByKeyword: Record<string, number>;
  diagnostics: {
    eventsScanned: number;
    sessionsAfterFilters: number;
    botSessionsExcluded: number;
    testSessionsExcluded: number;
    cohortSumMismatch: number;          // should be 0
    formFillCountDelta: number | null;  // traffic vs conversion service, null if not cross-checked
    truncated: boolean;
    rangeCappedDays: number;
  };
}

export const TRAFFIC_RANGE_DAYS_DEFAULT = 7;
export const TRAFFIC_RANGE_DAYS_MAX = 7;
export const PER_TYPE_QUERY_LIMIT = 2000;
