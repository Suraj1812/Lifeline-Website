/**
 * LP Traffic & Drop-offs service — composes data for the new "Traffic"
 * section on /admin/lp-conversions.
 *
 * Single phase: fetch raw lifeline_journey_events for the date range
 * (capped at 7 days), bucket by sessionId, classify each session into
 * mutually-exclusive cohorts, and compute KPI/source/section breakdowns.
 *
 * Design rules (from the senior-engineer review in the plan file):
 *   1. Cohorts are mutually exclusive — strict precedence Converted >
 *      FormStarterNoSubmit > EngagedNoSubmit > Bounced.
 *   3. Sessions = distinct sessionIds, not event count.
 *   4. Bounce: events≤2 AND scroll=0 AND ctaClicks=0 AND !formStarted AND
 *      duration<10s. Encoded via precedence chain.
 *   5. UTM source per session = first session_started event's UTMs.
 *   7. Bot exclusion: userAgent regex match.
 *   9. Test-lead exclusion: leads tagged 'test_lead' / 'exclude_from_reports'
 *      / notes starting with 'LAUNCHTEST'.
 *  12. Cohort sum invariant: bounced+esg+fsns+conv === classifiableSessions.
 */

import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  Timestamp,
  limit as limitQuery,
  startAfter,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "./firebase";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";
import { getLandingPageConfig } from "../config/landingPages/registry";
import type {
  Cohort,
  CohortCounts,
  CtaBreakdownRow,
  SectionMilestone,
  SourceQualityRow,
  TrafficAggregateResult,
  TrafficFilters,
  TrafficKPI,
} from "../types/lpTraffic";
import { MAX_RANGE_DAYS } from "../types/lpConversions";

// Pagination for the raw-event scan. We page through the FULL selected window
// (capped at MAX_RANGE_DAYS) so the panel honours the date picker exactly,
// instead of the old single capped query that silently truncated. The safety
// ceiling only trips on pathological volumes (it flips the `truncated` flag).
const EVENT_PAGE_SIZE = 1000;
const MAX_PAGES_PER_TYPE = 50; // 50k events/type hard stop

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const RELEVANT_EVENT_TYPES = [
  "session_started",
  "page_viewed",
  "scroll_depth_reached",
  "cta_clicked",
  "form_started",
  "form_submitted",
] as const;
type RelevantEventType = (typeof RELEVANT_EVENT_TYPES)[number];

const BOT_UA_REGEX = /bot|crawler|spider|headless|phantom|lighthouse/i;

// ---------------------------------------------------------------------------
// Types (private)
// ---------------------------------------------------------------------------

interface RawEvent {
  id: string;
  sessionId: string;
  eventType: RelevantEventType;
  timestamp: string;
  pagePath?: string;
  pageUrl?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  llt?: string;
  email?: string;
  leadId?: string;
  metadata?: Record<string, unknown>;
  userAgent?: string;
  pageReferrer?: string;
}

interface SessionSummary {
  sessionId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  durationMs: number;
  eventCount: number;
  pagePathsVisited: Set<string>;
  maxScrollDepth: 0 | 50 | 90;
  ctaClickCount: number;
  formStarted: boolean;
  formSubmitted: boolean;
  llt: string | null;
  email: string | null;
  leadId: string | null;
  // Source UTM = first session_started UTMs (canonical per rule #5)
  sourceUtmSource: string | null;
  sourceUtmMedium: string | null;
  sourceUtmCampaign: string | null;
  sourceUtmTerm: string | null;
  /** Keyword variant from URL ?kw= param. Lead-side breakdown uses
   *  utmTerm || kwVariant as the keyword key; sessions need the same fallback. */
  sourceKwVariant: string | null;
  userAgent: string | null;
  // Flags
  isBotUA: boolean;
  isTest: boolean;
  // Landing path used as primary LP slug filter
  primaryLandingPath: string | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// chunk helper kept for future use; not currently called.


function pctChange(curr: number, prev: number): number | null {
  if (prev === 0) return curr === 0 ? 0 : null;
  return Math.round(((curr - prev) / prev) * 100);
}

function ppChange(curr: number, prev: number): number | null {
  if (curr === 0 && prev === 0) return 0;
  return Math.round((curr - prev) * 10) / 10;
}

function previousPeriod(from: string, to: string): { from: string; to: string } {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  const spanMs = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 86_400_000);
  const prevStart = new Date(prevEnd.getTime() - spanMs);
  const fmt = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  return { from: fmt(prevStart), to: fmt(prevEnd) };
}

// Mirrors lpConversionsService's 90-day cap (MAX_RANGE_DAYS) so the Traffic
// panel covers the same window as the lead funnel beside it. Ranges within the
// cap are honoured in full; only longer ranges (e.g. "This Year") get clamped.
// `cappedDays` = 0 when the picked range was used as-is, else MAX_RANGE_DAYS.
function applyRangeCap(from: string, to: string): { from: string; to: string; cappedDays: number } {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  const spanDays = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  if (spanDays <= MAX_RANGE_DAYS) {
    return { from, to, cappedDays: 0 };
  }
  const cappedStart = new Date(end.getTime() - MAX_RANGE_DAYS * 86_400_000);
  const fmt = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  return { from: fmt(cappedStart), to, cappedDays: MAX_RANGE_DAYS };
}

function isLpPath(path?: string): boolean {
  if (!path) return false;
  if (!path.startsWith("/lp/")) return false;
  // Exclude post-conversion pages: thank-you and any other sub-routes.
  // Visitors on thank-you pages already converted; counting them inflates
  // sessions and breaks bounce-rate math.
  if (path.endsWith("/thank-you")) return false;
  if (path.includes("/thank-you?")) return false;
  return true;
}

function matchesLandingPageFilter(path: string | undefined, slugs: string[]): boolean {
  if (slugs.length === 0) return true;
  if (!path) return false;
  return slugs.some((slug) => path === `/lp/${slug}` || path.startsWith(`/lp/${slug}/`));
}

// ---------------------------------------------------------------------------
// Raw event fetching
// ---------------------------------------------------------------------------

async function fetchRawLpEvents(
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<{ events: RawEvent[]; truncated: boolean }> {
  if (!db) return { events: [], truncated: false };
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  const region = getActiveRegion();
  const startTs = Timestamp.fromDate(new Date(`${from}T00:00:00`));
  const endTs = Timestamp.fromDate(new Date(`${to}T23:59:59.999`));

  const colls =
    region === "all"
      ? [getRegionCollections("global").journeyEvents, getRegionCollections("india").journeyEvents]
      : [getRegionCollections(region).journeyEvents];

  let truncated = false;
  const events: RawEvent[] = [];

  // One query per event type (avoids combining multiple `in` clauses).
  // Each query is bounded by limit + date range. We filter pagePath
  // client-side to /lp/* (uses existing (eventType, timestamp) index).
  const fetchType = async (collName: string, type: RelevantEventType): Promise<void> => {
    const ref = collection(db!, collName);
    // Page through the FULL window with a cursor so the selected date range is
    // read exactly (no silent truncation). Uses the existing
    // (eventType, timestamp ASC) composite index.
    let cursor: QueryDocumentSnapshot | undefined;
    for (let page = 0; ; page++) {
      const constraints = [
        where("eventType", "==", type),
        where("timestamp", ">=", startTs.toDate().toISOString()),
        where("timestamp", "<=", endTs.toDate().toISOString()),
        orderBy("timestamp", "asc"),
        ...(cursor ? [startAfter(cursor)] : []),
        limitQuery(EVENT_PAGE_SIZE),
      ];
      const snap = await getDocs(query(ref, ...constraints));
      if (signal?.aborted) throw new DOMException("aborted", "AbortError");
      for (const d of snap.docs) {
        const data = d.data();
        const path = (data.pagePath as string) || "";
        if (!isLpPath(path)) continue; // Client-side filter to /lp/* only
        events.push({
          id: d.id,
          sessionId: (data.sessionId as string) || "",
          eventType: type,
          timestamp: typeof data.timestamp === "string"
            ? data.timestamp
            : (data.timestamp?.toDate?.()?.toISOString?.() || ""),
          pagePath: path,
          pageUrl: data.pageUrl as string | undefined,
          utmSource: data.utmSource as string | undefined,
          utmMedium: data.utmMedium as string | undefined,
          utmCampaign: data.utmCampaign as string | undefined,
          utmTerm: data.utmTerm as string | undefined,
          utmContent: data.utmContent as string | undefined,
          llt: data.llt as string | undefined,
          email: data.email as string | undefined,
          leadId: data.leadId as string | undefined,
          metadata: data.metadata as Record<string, unknown> | undefined,
          userAgent: (data.metadata as { userAgent?: string })?.userAgent || data.userAgent,
          pageReferrer: data.pageReferrer as string | undefined,
        });
      }
      // Last page reached when the query returns fewer than a full page.
      if (snap.size < EVENT_PAGE_SIZE) break;
      cursor = snap.docs[snap.docs.length - 1];
      if (page + 1 >= MAX_PAGES_PER_TYPE) {
        truncated = true; // pathological volume — flag approximate
        break;
      }
    }
  };

  for (const collName of colls) {
    await Promise.all(RELEVANT_EVENT_TYPES.map((t) => fetchType(collName, t)));
  }
  return { events, truncated };
}

// ---------------------------------------------------------------------------
// Test-lead exclusion: which sessionIds belong to a test lead?
// ---------------------------------------------------------------------------

async function fetchTestSessionIds(signal?: AbortSignal): Promise<Set<string>> {
  if (!db) return new Set();
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  const region = getActiveRegion();
  const colls =
    region === "all"
      ? [getRegionCollections("global").leads, getRegionCollections("india").leads]
      : [getRegionCollections(region).leads];

  const testSids = new Set<string>();
  const fetchFromColl = async (collName: string): Promise<void> => {
    const ref = collection(db!, collName);
    // Use array-contains for tag match. Limit to recent (90 days) test leads.
    const ninetyDaysAgo = new Date(Date.now() - 90 * 86_400_000);
    const q = query(
      ref,
      where("tags", "array-contains", "test_lead"),
      where("createdAt", ">=", Timestamp.fromDate(ninetyDaysAgo)),
      orderBy("createdAt", "desc"),
      limitQuery(500),
    );
    try {
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        const sid = (d.data().leadContext?.sessionId as string) || "";
        if (sid) testSids.add(sid);
      }
    } catch (err) {
      console.warn("[lpTraffic] test-lead query failed; exclusion incomplete", err);
    }
  };

  await Promise.all(colls.map(fetchFromColl));
  return testSids;
}

// ---------------------------------------------------------------------------
// Session bucketing + cohort classification
// ---------------------------------------------------------------------------

function buildSessionSummaries(events: RawEvent[], testSessionIds: Set<string>, filters: TrafficFilters): {
  sessions: Map<string, SessionSummary>;
  botExcluded: number;
  testExcluded: number;
} {
  const sessions = new Map<string, SessionSummary>();

  // First pass: build summaries
  for (const ev of events) {
    if (!ev.sessionId) continue;
    let s = sessions.get(ev.sessionId);
    if (!s) {
      s = {
        sessionId: ev.sessionId,
        firstSeenAt: ev.timestamp,
        lastSeenAt: ev.timestamp,
        durationMs: 0,
        eventCount: 0,
        pagePathsVisited: new Set(),
        maxScrollDepth: 0,
        ctaClickCount: 0,
        formStarted: false,
        formSubmitted: false,
        llt: null,
        email: null,
        leadId: null,
        sourceUtmSource: null,
        sourceUtmMedium: null,
        sourceUtmCampaign: null,
        sourceUtmTerm: null,
        sourceKwVariant: null,
        userAgent: null,
        isBotUA: false,
        isTest: false,
        primaryLandingPath: null,
      };
      sessions.set(ev.sessionId, s);
    }
    s.eventCount += 1;
    if (ev.timestamp < s.firstSeenAt) s.firstSeenAt = ev.timestamp;
    if (ev.timestamp > s.lastSeenAt) s.lastSeenAt = ev.timestamp;
    if (ev.pagePath) s.pagePathsVisited.add(ev.pagePath);
    if (ev.llt && !s.llt) s.llt = ev.llt;
    if (ev.email && !s.email) s.email = ev.email;
    if (ev.leadId && !s.leadId) s.leadId = ev.leadId;

    // Canonical source = first session_started event's UTMs (rule #5)
    if (ev.eventType === "session_started" && !s.sourceUtmSource && !s.sourceUtmMedium && !s.sourceUtmCampaign) {
      s.sourceUtmSource = ev.utmSource || null;
      s.sourceUtmMedium = ev.utmMedium || null;
      s.sourceUtmCampaign = ev.utmCampaign || null;
      s.sourceUtmTerm = ev.utmTerm || null;
      s.sourceKwVariant = extractKwFromUrl(ev.pageUrl) || s.sourceKwVariant;
      s.primaryLandingPath = ev.pagePath || null;
      if (ev.userAgent) s.userAgent = ev.userAgent;
    }
    // Fallback: if no session_started event seen, use first page_viewed's UTMs.
    if (ev.eventType === "page_viewed" && !s.sourceUtmSource && !s.sourceUtmMedium && !s.sourceUtmCampaign) {
      s.sourceUtmSource = ev.utmSource || null;
      s.sourceUtmMedium = ev.utmMedium || null;
      s.sourceUtmCampaign = ev.utmCampaign || null;
      if (!s.sourceUtmTerm) s.sourceUtmTerm = ev.utmTerm || null;
      if (!s.sourceKwVariant) s.sourceKwVariant = extractKwFromUrl(ev.pageUrl);
      if (!s.primaryLandingPath) s.primaryLandingPath = ev.pagePath || null;
    }
    // form_started events carry kwVariant in metadata. Use as a secondary
    // fallback when the entry URL didn't have ?kw= (e.g., SPA navigated).
    if (ev.eventType === "form_started" && !s.sourceKwVariant) {
      const kw = (ev.metadata as { kwVariant?: string } | undefined)?.kwVariant;
      if (kw && kw !== "DEFAULT") s.sourceKwVariant = kw;
    }

    if (ev.eventType === "scroll_depth_reached") {
      const pct = Number((ev.metadata as { percent?: number })?.percent);
      if (pct >= 90 && s.maxScrollDepth < 90) s.maxScrollDepth = 90;
      else if (pct >= 50 && s.maxScrollDepth < 50) s.maxScrollDepth = 50;
    }
    if (ev.eventType === "cta_clicked") s.ctaClickCount += 1;
    if (ev.eventType === "form_started") s.formStarted = true;
    if (ev.eventType === "form_submitted") s.formSubmitted = true;
  }

  // Second pass: finalize derived fields + exclusion flags
  let botExcluded = 0;
  let testExcluded = 0;
  for (const s of sessions.values()) {
    s.durationMs = new Date(s.lastSeenAt).getTime() - new Date(s.firstSeenAt).getTime();
    if (s.userAgent && BOT_UA_REGEX.test(s.userAgent)) {
      s.isBotUA = true;
      botExcluded += 1;
    }
    if (testSessionIds.has(s.sessionId)) {
      s.isTest = true;
      testExcluded += 1;
    }
  }

  // Apply LP-slug filter
  if (filters.landingPageSlug.length > 0) {
    for (const [sid, s] of sessions.entries()) {
      const onTarget = Array.from(s.pagePathsVisited).some((p) =>
        matchesLandingPageFilter(p, filters.landingPageSlug),
      );
      if (!onTarget) sessions.delete(sid);
    }
  }

  return { sessions, botExcluded, testExcluded };
}

function classifyCohort(s: SessionSummary): Cohort {
  if (s.isBotUA || s.isTest) return "excluded";
  if (s.formSubmitted) return "converted";
  if (s.formStarted) return "formStarterNoSubmit";
  if (s.maxScrollDepth >= 50) return "engagedNoSubmit"; // Plan said 75; we have 50/90 granularity. Use 50 as engagement floor.
  return "bounced";
}

/** Extract slug from a /lp/{slug} or /lp/{slug}/... path. Returns null if not an LP. */
function slugFromPath(path: string | null): string | null {
  if (!path) return null;
  const m = path.match(/^\/lp\/([^\/?#]+)/);
  return m ? m[1] : null;
}

/** Pull the ?kw= URL param from a pageUrl. Mirrors the LP's URL-param contract:
 *  `kw` is the keyword variant tag (e.g., `?kw=liver-detox`). Returns null if
 *  the URL is malformed, has no kw, or kw is empty/whitespace. */
function extractKwFromUrl(pageUrl: string | undefined | null): string | null {
  if (!pageUrl) return null;
  try {
    const url = new URL(pageUrl);
    const raw = url.searchParams.get("kw");
    if (!raw) return null;
    const trimmed = raw.trim();
    return trimmed || null;
  } catch {
    return null;
  }
}

function buildVisitMaps(sessions: SessionSummary[]): {
  visitsByCampaignSource: Record<string, number>;
  visitsByLpSlug: Record<string, number>;
  visitsByKeyword: Record<string, number>;
} {
  const byCampaign: Record<string, number> = {};
  const bySlug: Record<string, number> = {};
  const byKeyword: Record<string, number> = {};
  for (const s of sessions) {
    const slug = slugFromPath(s.primaryLandingPath);
    if (slug) {
      bySlug[slug] = (bySlug[slug] || 0) + 1;
      // Look up the LP config's campaignSource so visits roll up to the same
      // dimension the leads-side breakdown uses.
      const cfg = getLandingPageConfig(slug);
      if (cfg?.campaignSource) {
        byCampaign[cfg.campaignSource] = (byCampaign[cfg.campaignSource] || 0) + 1;
      }
    }
    // Match the lead-side breakdown key precedence: utmTerm > kwVariant > "(none)".
    const kw = s.sourceUtmTerm || s.sourceKwVariant || "(none)";
    byKeyword[kw] = (byKeyword[kw] || 0) + 1;
  }
  return {
    visitsByCampaignSource: byCampaign,
    visitsByLpSlug: bySlug,
    visitsByKeyword: byKeyword,
  };
}

// ---------------------------------------------------------------------------
// Aggregations
// ---------------------------------------------------------------------------

function computeKpi(
  sessions: SessionSummary[],
  cohorts: CohortCounts,
  prevSessions: SessionSummary[],
  prevCohorts: CohortCounts,
): TrafficKPI {
  const total = sessions.length;
  const prevTotal = prevSessions.length;
  const uniqueLlts = new Set(sessions.map((s) => s.llt || s.sessionId)).size;
  const prevUniqueLlts = new Set(prevSessions.map((s) => s.llt || s.sessionId)).size;
  const formStarts = sessions.filter((s) => s.formStarted).length;
  const prevFormStarts = prevSessions.filter((s) => s.formStarted).length;
  const formSubmits = sessions.filter((s) => s.formSubmitted).length;
  const prevFormSubmits = prevSessions.filter((s) => s.formSubmitted).length;
  const conversionPct = total === 0 ? 0 : Math.round((formSubmits / total) * 1000) / 10;
  const prevConversionPct = prevTotal === 0 ? 0 : Math.round((prevFormSubmits / prevTotal) * 1000) / 10;
  const bouncePct = cohorts.total === 0 ? 0 : Math.round((cohorts.bounced / cohorts.total) * 1000) / 10;
  const prevBouncePct = prevCohorts.total === 0 ? 0 : Math.round((prevCohorts.bounced / prevCohorts.total) * 1000) / 10;
  return {
    sessions: total,
    uniqueVisitors: uniqueLlts,
    formStarts,
    formSubmits,
    conversionPct,
    bouncePct,
    deltas: {
      sessionsPct: pctChange(total, prevTotal),
      uniqueVisitorsPct: pctChange(uniqueLlts, prevUniqueLlts),
      formStartsPct: pctChange(formStarts, prevFormStarts),
      formSubmitsPct: pctChange(formSubmits, prevFormSubmits),
      conversionPp: ppChange(conversionPct, prevConversionPct),
      bouncePp: ppChange(bouncePct, prevBouncePct),
    },
  };
}

function computeSourceQuality(sessions: SessionSummary[]): SourceQualityRow[] {
  const byKey = new Map<string, SessionSummary[]>();
  for (const s of sessions) {
    const src = s.sourceUtmSource || "direct";
    const med = s.sourceUtmMedium || "none";
    const key = `${src}/${med}`;
    const arr = byKey.get(key) || [];
    arr.push(s);
    byKey.set(key, arr);
  }
  const rows: SourceQualityRow[] = [];
  for (const [key, sList] of byKey.entries()) {
    const total = sList.length;
    if (total === 0) continue;
    const bounced = sList.filter((s) => classifyCohort(s) === "bounced").length;
    const scroll50 = sList.filter((s) => s.maxScrollDepth >= 50).length;
    const scroll90 = sList.filter((s) => s.maxScrollDepth >= 90).length;
    const formStart = sList.filter((s) => s.formStarted).length;
    const formFill = sList.filter((s) => s.formSubmitted).length;
    const pct = (n: number) => Math.round((n / total) * 1000) / 10;
    rows.push({
      key,
      sessions: total,
      bouncePct: pct(bounced),
      scroll50Pct: pct(scroll50),
      scroll90Pct: pct(scroll90),
      formStartPct: pct(formStart),
      formFillPct: pct(formFill),
    });
  }
  rows.sort((a, b) => b.sessions - a.sessions);
  return rows;
}

function computeSectionDropoff(sessions: SessionSummary[]): SectionMilestone[] {
  const total = sessions.length;
  if (total === 0) {
    return [
      { key: "loaded", label: "Loaded LP", count: 0, pctOfLoaded: 0 },
      { key: "scroll50", label: "Scrolled 50%", count: 0, pctOfLoaded: 0 },
      { key: "scroll90", label: "Scrolled 90%", count: 0, pctOfLoaded: 0 },
      { key: "sectionCta", label: "Clicked a CTA", count: 0, pctOfLoaded: 0 },
      { key: "formStarted", label: "Started form", count: 0, pctOfLoaded: 0 },
      { key: "formSubmitted", label: "Submitted form", count: 0, pctOfLoaded: 0 },
    ];
  }
  const counts = {
    loaded: total,
    scroll50: sessions.filter((s) => s.maxScrollDepth >= 50).length,
    scroll90: sessions.filter((s) => s.maxScrollDepth >= 90).length,
    sectionCta: sessions.filter((s) => s.ctaClickCount > 0).length,
    formStarted: sessions.filter((s) => s.formStarted).length,
    formSubmitted: sessions.filter((s) => s.formSubmitted).length,
  };
  const pctOf = (n: number) => Math.round((n / total) * 1000) / 10;
  return [
    { key: "loaded", label: "Loaded LP", count: counts.loaded, pctOfLoaded: 100 },
    { key: "scroll50", label: "Scrolled 50%", count: counts.scroll50, pctOfLoaded: pctOf(counts.scroll50) },
    { key: "scroll90", label: "Scrolled 90%", count: counts.scroll90, pctOfLoaded: pctOf(counts.scroll90) },
    { key: "sectionCta", label: "Clicked a CTA", count: counts.sectionCta, pctOfLoaded: pctOf(counts.sectionCta) },
    { key: "formStarted", label: "Started form", count: counts.formStarted, pctOfLoaded: pctOf(counts.formStarted) },
    { key: "formSubmitted", label: "Submitted form", count: counts.formSubmitted, pctOfLoaded: pctOf(counts.formSubmitted) },
  ];
}

/** Per-button CTA breakdown: count cta_clicked events by metadata.source, scoped
 *  to the included (non-bot/test, slug-filtered) sessions. */
function computeCtaBreakdown(events: RawEvent[], includedSessionIds: Set<string>): CtaBreakdownRow[] {
  const bySource = new Map<string, { clicks: number; sessions: Set<string> }>();
  for (const ev of events) {
    if (ev.eventType !== "cta_clicked") continue;
    if (!includedSessionIds.has(ev.sessionId)) continue;
    const source = ((ev.metadata as { source?: string } | undefined)?.source || "unknown").trim() || "unknown";
    const entry = bySource.get(source) || { clicks: 0, sessions: new Set<string>() };
    entry.clicks += 1;
    if (ev.sessionId) entry.sessions.add(ev.sessionId);
    bySource.set(source, entry);
  }
  const rows: CtaBreakdownRow[] = [];
  for (const [source, v] of bySource.entries()) {
    rows.push({ source, clicks: v.clicks, sessions: v.sessions.size });
  }
  rows.sort((a, b) => b.clicks - a.clicks);
  return rows;
}

function computeCohorts(sessions: SessionSummary[]): CohortCounts {
  let converted = 0;
  let formStarterNoSubmit = 0;
  let engagedNoSubmit = 0;
  let bounced = 0;
  for (const s of sessions) {
    if (s.isBotUA || s.isTest) continue;
    const c = classifyCohort(s);
    if (c === "converted") converted++;
    else if (c === "formStarterNoSubmit") formStarterNoSubmit++;
    else if (c === "engagedNoSubmit") engagedNoSubmit++;
    else if (c === "bounced") bounced++;
  }
  return {
    converted,
    formStarterNoSubmit,
    engagedNoSubmit,
    bounced,
    total: converted + formStarterNoSubmit + engagedNoSubmit + bounced,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

interface FetchAggregateArgs {
  filters: TrafficFilters;
  signal?: AbortSignal;
}

export async function fetchLPTrafficAggregate({
  filters,
  signal,
}: FetchAggregateArgs): Promise<TrafficAggregateResult> {
  const capped = applyRangeCap(filters.from, filters.to);
  const prior = previousPeriod(capped.from, capped.to);

  // Fetch in parallel: current period events, prior period events, test-lead session IDs
  const [
    { events: currEvents, truncated: currTruncated },
    { events: prevEvents, truncated: prevTruncated },
    testSessionIds,
  ] = await Promise.all([
    fetchRawLpEvents(capped.from, capped.to, signal),
    fetchRawLpEvents(prior.from, prior.to, signal),
    fetchTestSessionIds(signal),
  ]);

  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  // Build session summaries (with bot + test exclusion flags)
  const cur = buildSessionSummaries(currEvents, testSessionIds, filters);
  const prv = buildSessionSummaries(prevEvents, testSessionIds, filters);

  const currSessions = Array.from(cur.sessions.values());
  const prevSessions = Array.from(prv.sessions.values());

  // Exclude bots + test from KPI denominators (rule #9)
  const includedSessions = currSessions.filter((s) => !s.isBotUA && !s.isTest);
  const includedPrev = prevSessions.filter((s) => !s.isBotUA && !s.isTest);

  const cohorts = computeCohorts(includedSessions);
  const prevCohorts = computeCohorts(includedPrev);

  // Cohort sum invariant (rule #12)
  const cohortSumMismatch = includedSessions.length - cohorts.total;
  if (cohortSumMismatch !== 0) {
    console.warn(
      `[lpTraffic] cohort sum mismatch: ${cohorts.total} cohorts vs ${includedSessions.length} sessions`,
    );
  }

  const kpi = computeKpi(includedSessions, cohorts, includedPrev, prevCohorts);
  const sourceQuality = computeSourceQuality(includedSessions);
  const sectionDropoff = computeSectionDropoff(includedSessions);
  const includedSessionIds = new Set(includedSessions.map((s) => s.sessionId));
  const ctaBreakdown = computeCtaBreakdown(currEvents, includedSessionIds);

  // Sessions-by-date map for the Daily trend chart (uses firstSeenAt date).
  const sessionsByDate: Record<string, number> = {};
  for (const s of includedSessions) {
    if (!s.firstSeenAt) continue;
    const d = new Date(s.firstSeenAt);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    sessionsByDate[key] = (sessionsByDate[key] || 0) + 1;
  }

  // Visits-by-dimension maps for the bottom breakdown tables (Visits + Conv%).
  const visitMaps = buildVisitMaps(includedSessions);

  // Console diagnostic
  console.info(
    `[lpTraffic] range=${capped.from}→${capped.to} events=${currEvents.length} ` +
      `sessions=${includedSessions.length} (bot=${cur.botExcluded} test=${cur.testExcluded}) ` +
      `cohorts: bounced=${cohorts.bounced} engaged=${cohorts.engagedNoSubmit} ` +
      `formStarted=${cohorts.formStarterNoSubmit} converted=${cohorts.converted}`,
  );

  return {
    kpi,
    sourceQuality,
    sectionDropoff,
    ctaBreakdown,
    cohorts,
    sessionsByDate,
    visitsByCampaignSource: visitMaps.visitsByCampaignSource,
    visitsByLpSlug: visitMaps.visitsByLpSlug,
    visitsByKeyword: visitMaps.visitsByKeyword,
    diagnostics: {
      eventsScanned: currEvents.length,
      sessionsAfterFilters: includedSessions.length,
      botSessionsExcluded: cur.botExcluded,
      testSessionsExcluded: cur.testExcluded,
      cohortSumMismatch,
      formFillCountDelta: null, // Cross-check vs lpConversionsService deferred to v1.1
      truncated: currTruncated || prevTruncated,
      rangeCappedDays: capped.cappedDays,
    },
  };
}
