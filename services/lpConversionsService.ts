/**
 * LP Conversions service — composes data for the /admin/lp-conversions dashboard.
 *
 * Two-phase fetch architecture:
 *   Phase 1: `fetchLPConversionsAggregate` — KPI counts, breakdowns, trend, leadIndex
 *   Phase 2: `fetchLPConversionsWorklistPage` — paginated worklist rows w/ decrypted PII
 *
 * Plus `writePhiExportAudit` — HIPAA-required audit entry per CSV export.
 *
 * Critical Firestore constraint:
 *   A query can have AT MOST one `in` / `array-contains-any` clause.
 *   Therefore the activities fetch runs TWO queries per leadId-chunk (one per
 *   type: call, note) — NOT a single query with `where('type','in',[...])`.
 *
 * Encryption:
 *   Lead PII (firstName, lastName, email, phone) is encrypted at rest by
 *   /api/landing/lead. We decrypt with `safeDecrypt` (copied pattern from
 *   `services/firestoreLeads.ts:48-55`) which gracefully falls back to the
 *   raw value if decrypt fails (key rotation, legacy plaintext).
 *
 * Range cap: 90 days hard cap (configurable via MAX_RANGE_DAYS in types/lpConversions.ts).
 */

import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  addDoc,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { db, auth } from "./firebase";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";
import { EncryptionHandler } from "./encryption";
import type {
  Lead,
  LeadActivity,
  LeadActivityType,
  LeadStage,
} from "../types/lead";
import type { ProgramEnrollment } from "../types/programEnrollment";
import {
  LEAD_SOURCE_LP,
  MAX_RANGE_DAYS,
  type AggregateResult,
  type BreakdownRow,
  type KPIData,
  type LPConversionsFilters,
  type TrendBucket,
  type WorklistPage,
  type WorklistRow,
} from "../types/lpConversions";
import { CAMPAIGN_SOURCE_BY_SLUG } from "../constants/landingPages";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** HIPAA-required audit log for PHI exports. NOT staging-separated — unified
 *  audit trail across environments is the standard HIPAA expectation. */
const PHI_EXPORTS_COLLECTION = "lifeline_phi_exports";

/** Firestore `in` clause max — used to chunk lead-id queries. */
const FIRESTORE_IN_LIMIT = 30;

/** Worklist default page size. */
const DEFAULT_PAGE_SIZE = 50;

/** Enrollment statuses that count toward "enrolled" KPI + revenue. */
const ENROLLED_STATUSES = new Set<ProgramEnrollment["status"]>([
  "active",
  "expired",
]);

/** Lead tags that exclude the lead from KPI/revenue/breakdown computations.
 *  Mirrors lpTrafficService's bot/test filter on the conversions side so test
 *  data doesn't pollute reports. */
const EXCLUDED_LEAD_TAGS = new Set<string>(["test_lead", "exclude_from_reports"]);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Normalize a phone number for cross-system matching. Strips all non-digits,
 *  drops a leading US country code (1 + 10 digits), and returns just the
 *  comparable digit string. Returns null for malformed or short inputs. */
function normalizePhone(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length < 10) return null;
  if (digits.length === 11 && digits.startsWith("1")) return digits.slice(1);
  return digits;
}

/** Returns true for leads tagged as test/excluded — used to keep QA data out
 *  of Form-Fill section KPIs. The Traffic section already drops these. */
function isExcludedLead(lead: Lead): boolean {
  if (!lead.tags || lead.tags.length === 0) return false;
  return lead.tags.some((t) => EXCLUDED_LEAD_TAGS.has(t));
}

/** Decrypt a PII field; fall back to the raw value on any failure. */
function safeDecrypt(value: unknown): { value: string; failed: boolean } {
  if (typeof value !== "string" || !value) {
    return { value: "", failed: false };
  }
  try {
    const out = EncryptionHandler.decryptPHIText(value);
    return { value: out || value, failed: false };
  } catch {
    return { value: value, failed: true };
  }
}

/** Split array into chunks of N. */
function chunk<T>(arr: T[], size: number): T[][] {
  if (size <= 0) return [arr];
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

/** YYYY-MM-DD in the user's local TZ — pragmatic v1 (mixed-region warning surfaced in UI). */
function dateKeyLocal(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Build a list of day keys from `from` to `to` inclusive. */
function buildDayKeys(from: string, to: string): string[] {
  const keys: string[] = [];
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (start.getTime() > end.getTime()) return keys;
  const cur = new Date(start);
  while (cur.getTime() <= end.getTime()) {
    keys.push(dateKeyLocal(cur.toISOString()));
    cur.setDate(cur.getDate() + 1);
  }
  return keys;
}

/** Compute the previous-period equivalent of (from..to). E.g. 7 days → 7 days before. */
function previousPeriod(from: string, to: string): { from: string; to: string } {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  const spanMs = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 86400_000); // day before `from`
  const prevStart = new Date(prevEnd.getTime() - spanMs);
  return {
    from: dateKeyLocal(prevStart.toISOString()),
    to: dateKeyLocal(prevEnd.toISOString()),
  };
}

/** Pct change with safe divide-by-zero — returns `null` if base is 0. */
function pctChange(curr: number, prev: number): number | null {
  if (prev === 0) return curr === 0 ? 0 : null;
  return Math.round(((curr - prev) / prev) * 100);
}

/** Apply the 90-day cap; returns { cappedFrom, cappedTo, wasCapped }. */
function applyRangeCap(from: string, to: string): { from: string; to: string; wasCapped: boolean } {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  const spanDays = Math.round((end.getTime() - start.getTime()) / 86400_000);
  if (spanDays <= MAX_RANGE_DAYS) {
    return { from, to, wasCapped: false };
  }
  const cappedStart = new Date(end.getTime() - MAX_RANGE_DAYS * 86400_000);
  return {
    from: dateKeyLocal(cappedStart.toISOString()),
    to,
    wasCapped: true,
  };
}

// ---------------------------------------------------------------------------
// Firestore fetchers (region-aware, abort-aware)
// ---------------------------------------------------------------------------

interface FetchLeadsArgs {
  from: string; // YYYY-MM-DD
  to: string;
  signal?: AbortSignal;
}

/** Fetch LP-source leads in range, decrypting PII on the way out. */
async function fetchLpLeadsInRange({ from, to, signal }: FetchLeadsArgs): Promise<{
  leads: Lead[];
  decryptFailures: number;
}> {
  if (!db) return { leads: [], decryptFailures: 0 };
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  const region = getActiveRegion();
  // Use LOCAL TZ boundaries (no `Z`) so "today" in the user's clock includes
  // leads up to local midnight. Using UTC `T23:59:59.999Z` for a user in EDT
  // cuts off at 7:59 PM their time — leads submitted later that evening would
  // fall out of range. Verified bug 2026-05-14: LAUNCHTEST lead missed.
  const startTs = Timestamp.fromDate(new Date(`${from}T00:00:00`));
  const endTs = Timestamp.fromDate(new Date(`${to}T23:59:59.999`));

  const fetchFromColl = async (collName: string): Promise<Array<{ lead: Lead; failed: number }>> => {
    const ref = collection(db!, collName);
    // Existing index supports source + createdAt range (see firestore.indexes.json).
    const q = query(
      ref,
      where("source", "==", LEAD_SOURCE_LP),
      where("createdAt", ">=", startTs),
      where("createdAt", "<=", endTs),
      orderBy("createdAt", "desc"),
    );
    const snap = await getDocs(q);
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    return snap.docs.map((d) => docDataToLead(d.id, d.data()));
  };

  const colls =
    region === "all"
      ? [getRegionCollections("global").leads, getRegionCollections("india").leads]
      : [getRegionCollections(region).leads];

  const lists = await Promise.all(colls.map(fetchFromColl));
  const flat: Lead[] = [];
  let decryptFailures = 0;
  for (const list of lists) {
    for (const item of list) {
      decryptFailures += item.failed;
      flat.push(item.lead);
    }
  }
  // Sort merged result by createdAt desc.
  flat.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return { leads: flat, decryptFailures };
}

/** Internal: convert raw Firestore doc data to a Lead with PII decrypted. */
function docDataToLead(id: string, data: any): { lead: Lead; failed: number } {
  let failed = 0;
  const fn = safeDecrypt(data.firstName);
  if (fn.failed) failed++;
  const ln = safeDecrypt(data.lastName);
  if (ln.failed) failed++;
  const em = safeDecrypt(data.email);
  if (em.failed) failed++;
  const ph = data.phone ? safeDecrypt(data.phone) : { value: undefined as unknown as string, failed: false };
  if (ph.failed) failed++;

  const pipeline = data.pipeline || "program";
  let stage: LeadStage = data.stage || "new";
  if (pipeline === "ecommerce" && stage === "enrolled") stage = "purchased";

  const out: Lead = {
    id,
    firstName: fn.value,
    lastName: ln.value,
    email: em.value,
    phone: ph.value as string | undefined,
    whatsappOptIn: data.whatsappOptIn || false,
    source: data.source || "manual",
    sourceDetail: data.sourceDetail,
    originalSource: data.originalSource,
    lastSource: data.lastSource,
    pageUrl: data.pageUrl,
    utmSource: data.utmSource,
    utmMedium: data.utmMedium,
    utmCampaign: data.utmCampaign,
    utmTerm: data.utmTerm,
    utmContent: data.utmContent,
    workshopId: data.workshopId,
    landingPageSlug: data.landingPageSlug,
    kwVariant: data.kwVariant,
    campaignSource: data.campaignSource,
    leadContext: data.leadContext,
    programInterest: data.programInterest,
    healthCondition: data.healthCondition,
    contactType: data.contactType,
    concern: data.concern,
    message: data.message,
    goal: data.goal,
    pipeline,
    stage,
    stageChangedAt: data.stageChangedAt?.toDate?.()?.toISOString() || data.stageChangedAt,
    lostReason: data.lostReason,
    tags: data.tags || [],
    listId: data.listId,
    assignedTo: data.assignedTo,
    assignedToName: data.assignedToName,
    dialpadContactId: data.dialpadContactId,
    dialpadSyncedAt: data.dialpadSyncedAt?.toDate?.()?.toISOString() || data.dialpadSyncedAt,
    dialpadSyncError: data.dialpadSyncError,
    score: data.score || 0,
    temperature: data.temperature || "cold",
    lastContactedAt: data.lastContactedAt?.toDate?.()?.toISOString() || data.lastContactedAt,
    nextFollowUpAt: data.nextFollowUpAt?.toDate?.()?.toISOString() || data.nextFollowUpAt,
    followUpCount: data.followUpCount || 0,
    preferredCallbackAt: data.preferredCallbackAt?.toDate?.()?.toISOString() || data.preferredCallbackAt,
    preferredCallbackTimezone: data.preferredCallbackTimezone,
    preferredCallbackDisplay: data.preferredCallbackDisplay,
    preferredCallbackStatus: data.preferredCallbackStatus,
    convertedAt: data.convertedAt?.toDate?.()?.toISOString() || data.convertedAt,
    enrollmentId: data.enrollmentId,
    orderId: data.orderId,
    revenue: data.revenue,
    revenueCurrency: data.revenueCurrency,
    customFields: data.customFields || {},
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
    createdBy: data.createdBy,
  };
  return { lead: out, failed };
}

/** Fetch activities of a single type for a chunk of leadIds. */
async function fetchActivitiesChunk(
  leadIds: string[],
  type: LeadActivityType,
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<LeadActivity[]> {
  if (!db || leadIds.length === 0) return [];
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  const region = getActiveRegion();
  // Use LOCAL TZ boundaries (no `Z`) so "today" in the user's clock includes
  // leads up to local midnight. Using UTC `T23:59:59.999Z` for a user in EDT
  // cuts off at 7:59 PM their time — leads submitted later that evening would
  // fall out of range. Verified bug 2026-05-14: LAUNCHTEST lead missed.
  const startTs = Timestamp.fromDate(new Date(`${from}T00:00:00`));
  const endTs = Timestamp.fromDate(new Date(`${to}T23:59:59.999`));

  const fetchFromColl = async (collName: string): Promise<LeadActivity[]> => {
    const ref = collection(db!, collName);
    const q = query(
      ref,
      where("leadId", "in", leadIds),
      where("type", "==", type),
      where("createdAt", ">=", startTs),
      where("createdAt", "<=", endTs),
      orderBy("createdAt", "asc"),
    );
    const snap = await getDocs(q);
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        leadId: data.leadId || "",
        type: data.type || "note",
        title: data.title || "",
        description: data.description,
        fromStage: data.fromStage,
        toStage: data.toStage,
        emailSubject: data.emailSubject,
        emailBody: data.emailBody,
        smsBody: data.smsBody,
        whatsappBody: data.whatsappBody,
        callDuration: data.callDuration,
        callOutcome: data.callOutcome,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
        createdBy: data.createdBy || "",
        createdByName: data.createdByName || "System",
      } as LeadActivity;
    });
  };

  const colls =
    region === "all"
      ? [getRegionCollections("global").leadActivities, getRegionCollections("india").leadActivities]
      : [getRegionCollections(region).leadActivities];

  const lists = await Promise.all(colls.map(fetchFromColl));
  return lists.flat();
}

/** Fetch the earliest `page_viewed` timestamp per sessionId — gives us the
 *  "first landed on LP" moment per lead. Uses the existing
 *  `(sessionId, timestamp)` index on `lifeline_journey_events`; eventType is
 *  filtered client-side because adding `where('eventType','==','page_viewed')`
 *  alongside `where('sessionId','in',[...])` would need a new composite index. */
async function fetchFirstLandedBySessionId(
  sessionIds: string[],
  signal?: AbortSignal,
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (!db || sessionIds.length === 0) return result;
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  const region = getActiveRegion();
  const colls =
    region === "all"
      ? [getRegionCollections("global").journeyEvents, getRegionCollections("india").journeyEvents]
      : [getRegionCollections(region).journeyEvents];

  const chunks = chunk(sessionIds, FIRESTORE_IN_LIMIT);

  const runChunk = async (collName: string, c: string[]): Promise<void> => {
    const ref = collection(db!, collName);
    const q = query(
      ref,
      where("sessionId", "in", c),
      orderBy("timestamp", "asc"),
    );
    const snap = await getDocs(q);
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    for (const d of snap.docs) {
      const data = d.data();
      if (data.eventType !== "page_viewed") continue;
      const sid = data.sessionId as string;
      const ts = (data.timestamp as string) || "";
      if (!sid || !ts) continue;
      const existing = result.get(sid);
      if (!existing || ts < existing) {
        result.set(sid, ts);
      }
    }
  };

  for (const collName of colls) {
    await Promise.all(chunks.map((c) => runChunk(collName, c)));
  }
  return result;
}

/** Fetch all qualifying enrollments where `enrolledAt` falls inside the
 *  dashboard's date window (B1 fix — previously fetched historic enrollments
 *  for any matching email, leaking into "Last 7 days" totals).
 *
 *  Strategy: ONE query per region/collection — range scan on the indexed
 *  `enrolledAt` field. Status + phone/email match are filtered client-side.
 *  This lets us do a phone-first → email-fallback match without baking
 *  format assumptions into the query (B-PHONE), and dedupes naturally across
 *  US + India collections. */
async function fetchEnrollmentsInRange(
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<ProgramEnrollment[]> {
  if (!db) return [];
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  const region = getActiveRegion();
  const colls =
    region === "all"
      ? [
          getRegionCollections("global").programEnrollments,
          getRegionCollections("india").programEnrollments,
        ]
      : [getRegionCollections(region).programEnrollments];

  // `enrolledAt` is stored as a string ISO timestamp in some docs and as a
  // Timestamp in others (see normalization at line ~444). Use the same local-TZ
  // boundary convention as fetchActivitiesChunk so day buckets line up.
  const startIso = new Date(`${from}T00:00:00`).toISOString();
  const endIso = new Date(`${to}T23:59:59.999`).toISOString();

  const fetchFromColl = async (collName: string): Promise<ProgramEnrollment[]> => {
    const ref = collection(db!, collName);
    const q = query(
      ref,
      where("enrolledAt", ">=", startIso),
      where("enrolledAt", "<=", endIso),
      orderBy("enrolledAt", "desc"),
    );
    const snap = await getDocs(q);
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        enrolledAt: typeof data.enrolledAt === "string"
          ? data.enrolledAt
          : data.enrolledAt?.toDate?.()?.toISOString() || "",
      } as ProgramEnrollment;
    });
  };

  const lists = await Promise.all(colls.map(fetchFromColl));
  const seen = new Set<string>();
  const all: ProgramEnrollment[] = [];
  for (const list of lists) {
    for (const e of list) {
      // Dedupe across global/india collections (rare but happens during cross-region edits).
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      // Active/expired only — pending/cancelled/refunded excluded from KPIs.
      if (!ENROLLED_STATUSES.has(e.status)) continue;
      all.push(e);
    }
  }
  return all;
}

/** Build the phone-first → email-fallback resolution from filtered leads to
 *  enrollment matches. Returns a map keyed by enrollmentId so consumers can
 *  navigate without re-running the match. Also surfaces duplicate-key
 *  detection via the diagnostics counter so we can spot pollution.
 *
 *  Match precedence per enrollment:
 *    1. Normalized phone — strips formatting (B-PHONE)
 *    2. Lowercased email — fallback when phone missing/mismatched (B-PHONE)
 *  When multiple leads share the same phone/email (B5), the most recently
 *  created lead wins to avoid double-counting revenue. */
function resolveEnrollmentsToLeads(
  leads: Lead[],
  enrollments: ProgramEnrollment[],
): {
  leadIdByEnrollment: Map<string, string>;
  enrolledLeadIds: Set<string>;
  enrollmentsByLeadId: Map<string, ProgramEnrollment[]>;
  dupeMatches: number;
  unmatchedEnrollments: number;
} {
  const phoneToLeads = new Map<string, Lead[]>();
  const emailToLeads = new Map<string, Lead[]>();
  for (const l of leads) {
    const p = normalizePhone(l.phone);
    if (p) {
      const arr = phoneToLeads.get(p) || [];
      arr.push(l);
      phoneToLeads.set(p, arr);
    }
    if (l.email) {
      const key = l.email.toLowerCase();
      const arr = emailToLeads.get(key) || [];
      arr.push(l);
      emailToLeads.set(key, arr);
    }
  }

  const leadIdByEnrollment = new Map<string, string>();
  const enrolledLeadIds = new Set<string>();
  const enrollmentsByLeadId = new Map<string, ProgramEnrollment[]>();
  let dupeMatches = 0;
  let unmatchedEnrollments = 0;

  for (const e of enrollments) {
    let matches: Lead[] = [];
    const ePhone = normalizePhone(e.userPhone);
    if (ePhone) {
      matches = phoneToLeads.get(ePhone) || [];
    }
    if (matches.length === 0 && e.userEmail) {
      matches = emailToLeads.get(e.userEmail.toLowerCase()) || [];
    }
    if (matches.length === 0) {
      unmatchedEnrollments++;
      continue;
    }
    if (matches.length > 1) {
      dupeMatches++;
      // Pick the most recently created lead so revenue lands on the freshest record.
      matches = [
        matches.slice().sort((a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )[0],
      ];
    }
    const lead = matches[0];
    leadIdByEnrollment.set(e.id, lead.id);
    enrolledLeadIds.add(lead.id);
    const list = enrollmentsByLeadId.get(lead.id) || [];
    list.push(e);
    enrollmentsByLeadId.set(lead.id, list);
  }

  return {
    leadIdByEnrollment,
    enrolledLeadIds,
    enrollmentsByLeadId,
    dupeMatches,
    unmatchedEnrollments,
  };
}

// ---------------------------------------------------------------------------
// Phase 1 — Aggregate
// ---------------------------------------------------------------------------

interface FetchAggregateArgs {
  filters: LPConversionsFilters;
  signal?: AbortSignal;
}

/**
 * Phase 1: fetch + compose KPI, trend, breakdowns, filtered lead set.
 */
export async function fetchLPConversionsAggregate({
  filters,
  signal,
}: FetchAggregateArgs): Promise<AggregateResult> {
  // 1. Apply range cap.
  const capped = applyRangeCap(filters.from, filters.to);
  const { from, to, wasCapped } = capped;

  // 2. Parallel: leads (current period), leads (prior period for delta).
  const prior = previousPeriod(from, to);

  const [
    leadsResult,
    priorLeadsResult,
  ] = await Promise.all([
    fetchLpLeadsInRange({ from, to, signal }),
    fetchLpLeadsInRange({ from: prior.from, to: prior.to, signal }),
  ]);

  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  // 3. Apply post-fetch filters (campaignSource, landingPageSlug, assignedTo, stage).
  //    Also drop leads tagged test_lead / exclude_from_reports so QA data
  //    doesn't pollute KPIs (B3 — mirrors lpTraffic's bot/test exclusion).
  const preExcluded = leadsResult.leads.length;
  const cleanLeads = leadsResult.leads.filter((l) => !isExcludedLead(l));
  const cleanPriorLeads = priorLeadsResult.leads.filter((l) => !isExcludedLead(l));
  const testLeadsExcluded = preExcluded - cleanLeads.length;
  const filtered = applyClientFilters(cleanLeads, filters);
  const priorFiltered = applyClientFilters(cleanPriorLeads, filters);

  // 4. Fetch activities (calls + notes, two queries per chunk).
  const leadIds = filtered.map((l) => l.id);
  const priorLeadIds = priorFiltered.map((l) => l.id);
  const leadIdChunks = chunk(leadIds, FIRESTORE_IN_LIMIT);
  const priorLeadIdChunks = chunk(priorLeadIds, FIRESTORE_IN_LIMIT);

  const [
    callsCurr,
    notesCurr,
    callsPrev,
    notesPrev,
  ] = await Promise.all([
    Promise.all(leadIdChunks.map((c) => fetchActivitiesChunk(c, "call", from, to, signal))),
    Promise.all(leadIdChunks.map((c) => fetchActivitiesChunk(c, "note", from, to, signal))),
    Promise.all(priorLeadIdChunks.map((c) => fetchActivitiesChunk(c, "call", prior.from, prior.to, signal))),
    Promise.all(priorLeadIdChunks.map((c) => fetchActivitiesChunk(c, "note", prior.from, prior.to, signal))),
  ]);

  const callActivities = callsCurr.flat();
  const noteActivities = notesCurr.flat();
  const priorCallActivities = callsPrev.flat();
  const priorNoteActivities = notesPrev.flat();

  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  // 5. Fetch enrollments inside the dashboard's date window (B1).
  //    No phone/email IN clause — that's done client-side in the resolver
  //    so we can handle phone-format mismatches gracefully (B-PHONE).
  const [enrollments, priorEnrollments] = await Promise.all([
    fetchEnrollmentsInRange(from, to, signal),
    fetchEnrollmentsInRange(prior.from, prior.to, signal),
  ]);

  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  // 6. Build leadId → Lead map (current period only — used by worklist phase).
  const leadById = new Map<string, Lead>();
  filtered.forEach((l) => leadById.set(l.id, l));

  // 7-8. Resolve enrollments → leads via phone-first → email-fallback (B-PHONE).
  //      Dedupes when multiple leads share a contact (B5). Counts in
  //      diagnostics surface integrity issues.
  const resolution = resolveEnrollmentsToLeads(filtered, enrollments);
  const enrolledLeadIds = resolution.enrolledLeadIds;
  const enrollmentsByLeadId = resolution.enrollmentsByLeadId;
  const leadIdByEnrollment = resolution.leadIdByEnrollment;
  const priorResolution = resolveEnrollmentsToLeads(priorFiltered, priorEnrollments);
  const priorEnrolledLeadIds = priorResolution.enrolledLeadIds;

  // 9. KPI numbers. Revenue must use ONLY matched enrollments — fetching by
  //    date range surfaces every enrollment in the window, but ones tied to
  //    excluded leads (test_lead, filter mismatch) shouldn't pad Revenue.
  const matchedEnrollments = enrollments.filter((e) => leadIdByEnrollment.has(e.id));
  const priorLeadIdByEnrollment = priorResolution.leadIdByEnrollment;
  const matchedPriorEnrollments = priorEnrollments.filter((e) => priorLeadIdByEnrollment.has(e.id));
  const kpi = buildKPI(
    filtered.length,
    priorFiltered.length,
    callActivities.length,
    priorCallActivities.length,
    noteActivities.length,
    priorNoteActivities.length,
    enrolledLeadIds.size,
    priorEnrolledLeadIds.size,
    matchedEnrollments,
    matchedPriorEnrollments,
  );

  // 10. Daily trend.
  const trend = buildTrend(filtered, callActivities, enrollments, leadIdByEnrollment, from, to);

  // 11. Breakdowns.
  const callsByLeadId = groupActivitiesByLead(callActivities);
  const notesByLeadId = groupActivitiesByLead(noteActivities);

  const breakdowns = {
    byCampaignSource: buildBreakdown(
      filtered,
      (l) => l.campaignSource || "(none)",
      callsByLeadId,
      notesByLeadId,
      enrolledLeadIds,
      enrollmentsByLeadId,
    ),
    byLpSlug: buildBreakdown(
      filtered,
      (l) => l.landingPageSlug || "(unknown)",
      callsByLeadId,
      notesByLeadId,
      enrolledLeadIds,
      enrollmentsByLeadId,
    ),
    byAgent: buildAgentBreakdown(
      filtered,
      callsByLeadId,
      notesByLeadId,
      enrollments,
      leadIdByEnrollment,
      leadById,
    ),
    byKeyword: buildBreakdown(
      filtered,
      // Prefer utmTerm (real Google Ads search query) over kwVariant (Lifeline
      // ?kw= URL param). Use both as a labeled fallback chain.
      (l) => l.utmTerm || (l.kwVariant && l.kwVariant !== "DEFAULT" ? l.kwVariant : "") || "(none)",
      callsByLeadId,
      notesByLeadId,
      enrolledLeadIds,
      enrollmentsByLeadId,
    ),
  };

  // 12. Diagnostics.
  const matchRate =
    filtered.length === 0 ? 0 : (enrolledLeadIds.size / filtered.length) * 100;
  const leadsMissingLpSlug = filtered.filter((l) => !l.landingPageSlug).length;
  const diagnostics = {
    leadsScanned: leadsResult.leads.length,
    leadsAfterFilters: filtered.length,
    matchRateLeadToEnrollment: Math.round(matchRate * 10) / 10,
    leadsMissingLpSlug,
    decryptFailures: leadsResult.decryptFailures,
    rangeCappedAt90Days: wasCapped,
    testLeadsExcluded,
    dupeContactMatches: resolution.dupeMatches,
    unmatchedEnrollments: resolution.unmatchedEnrollments,
  };

  if (matchRate < 20 && enrollments.length === 0 && filtered.length > 5) {
    console.warn(
      `[lpConversions] low enrollment match rate: ${matchRate.toFixed(1)}% (${enrolledLeadIds.size}/${filtered.length}). ` +
        "Possible causes: zero enrollments in range (expected for new campaigns) OR decrypt key mismatch on lead.email.",
    );
  }

  if (resolution.dupeMatches > 0) {
    console.warn(
      `[lpConversions] ${resolution.dupeMatches} enrollment(s) matched multiple leads by phone/email — ` +
        `revenue attributed to most-recent lead only to avoid double-counting (B5).`,
    );
  }

  // Diagnostic: log activity counts so we can see why "Calls Done" might show 0.
  console.info(
    `[lpConversions] range=${from}→${to} scanned=${leadsResult.leads.length} ` +
      `filtered=${filtered.length} testExcluded=${testLeadsExcluded} calls=${callActivities.length} ` +
      `notes=${noteActivities.length} enrollments=${enrollments.length} ` +
      `unmatched=${resolution.unmatchedEnrollments}`,
  );

  // Build filter-dropdown options from the UNFILTERED LP-leads-in-range set.
  // Without this, picking a filter value collapses the dropdown to a single
  // option and other values become unreachable.
  const allCampaignSources = new Set<string>();
  const allLpSlugs = new Set<string>();
  const allAgents = new Map<string, string>();
  for (const l of leadsResult.leads) {
    if (l.campaignSource) allCampaignSources.add(l.campaignSource);
    if (l.landingPageSlug) allLpSlugs.add(l.landingPageSlug);
    if (l.assignedTo) {
      const existing = allAgents.get(l.assignedTo);
      if (!existing || (l.assignedToName && l.assignedToName.length > 0)) {
        allAgents.set(l.assignedTo, l.assignedToName || l.assignedTo);
      }
    }
  }
  const availableOptions = {
    campaignSources: Array.from(allCampaignSources).sort(),
    lpSlugs: Array.from(allLpSlugs).sort(),
    agents: Array.from(allAgents.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };

  return {
    kpi,
    trend,
    breakdowns,
    filteredLeadIds: filtered.map((l) => l.id),
    leadById,
    availableOptions,
    diagnostics,
  };
}

// computePriorEnrolledLeadIds was replaced by resolveEnrollmentsToLeads —
// the prior-period join now goes through the same phone-first → email-fallback
// path as the current period for consistency.

function applyClientFilters(leads: Lead[], filters: LPConversionsFilters): Lead[] {
  return leads.filter((l) => {
    if (filters.campaignSource.length > 0 && !filters.campaignSource.includes(l.campaignSource || "")) return false;
    if (filters.landingPageSlug.length > 0 && !filters.landingPageSlug.includes(l.landingPageSlug || "")) return false;
    if (filters.assignedTo.length > 0 && !filters.assignedTo.includes(l.assignedTo || "")) return false;
    if (filters.stage.length > 0 && !filters.stage.includes(l.stage)) return false;
    return true;
  });
}

function groupActivitiesByLead(activities: LeadActivity[]): Map<string, LeadActivity[]> {
  const m = new Map<string, LeadActivity[]>();
  for (const a of activities) {
    const list = m.get(a.leadId) || [];
    list.push(a);
    m.set(a.leadId, list);
  }
  return m;
}

function sumRevenueByCurrency(enrollments: ProgramEnrollment[]): Array<{ currency: string; amount: number }> {
  const m = new Map<string, number>();
  for (const e of enrollments) {
    // `amountPaid` is in smallest unit (cents/paise). Normalize to major.
    const major = (e.amountPaid || 0) / 100;
    const cur = (e.currency || "USD").toUpperCase();
    m.set(cur, (m.get(cur) || 0) + major);
  }
  return Array.from(m.entries()).map(([currency, amount]) => ({
    currency,
    amount: Math.round(amount * 100) / 100,
  }));
}

function buildKPI(
  formFills: number,
  priorFormFills: number,
  callsDone: number,
  priorCalls: number,
  notesAdded: number,
  priorNotes: number,
  enrolled: number,
  priorEnrolled: number,
  enrollments: ProgramEnrollment[],
  priorEnrollments: ProgramEnrollment[],
): KPIData {
  const revenue = sumRevenueByCurrency(enrollments);
  const priorRevenue = sumRevenueByCurrency(priorEnrollments);
  // For delta, just compare USD-equivalent — pragmatic v1.
  const currTotal = revenue.reduce((s, r) => s + r.amount, 0);
  const priorTotal = priorRevenue.reduce((s, r) => s + r.amount, 0);
  return {
    formFills,
    callsDone,
    notesAdded,
    enrolled,
    revenue,
    deltas: {
      formFillsPct: pctChange(formFills, priorFormFills),
      callsDonePct: pctChange(callsDone, priorCalls),
      notesAddedPct: pctChange(notesAdded, priorNotes),
      enrolledPct: pctChange(enrolled, priorEnrolled),
      revenuePct: pctChange(currTotal, priorTotal),
    },
  };
}

function buildTrend(
  leads: Lead[],
  callActivities: LeadActivity[],
  enrollments: ProgramEnrollment[],
  leadIdByEnrollment: Map<string, string>,
  from: string,
  to: string,
): TrendBucket[] {
  const days = buildDayKeys(from, to);
  const fillByDay = new Map<string, number>();
  const callByDay = new Map<string, number>();
  const enrolledByDay = new Map<string, number>();

  for (const l of leads) {
    const k = dateKeyLocal(l.createdAt);
    fillByDay.set(k, (fillByDay.get(k) || 0) + 1);
  }
  for (const a of callActivities) {
    const k = dateKeyLocal(a.createdAt);
    callByDay.set(k, (callByDay.get(k) || 0) + 1);
  }
  const countedLeadEnrollPairs = new Set<string>();
  for (const e of enrollments) {
    const leadId = leadIdByEnrollment.get(e.id);
    if (!leadId) continue;
    const k = dateKeyLocal(e.enrolledAt);
    const key = `${leadId}|${k}`;
    if (countedLeadEnrollPairs.has(key)) continue;
    countedLeadEnrollPairs.add(key);
    enrolledByDay.set(k, (enrolledByDay.get(k) || 0) + 1);
  }

  return days.map((date) => ({
    date,
    fills: fillByDay.get(date) || 0,
    calls: callByDay.get(date) || 0,
    enrolled: enrolledByDay.get(date) || 0,
  }));
}

function buildBreakdown(
  leads: Lead[],
  keyFn: (l: Lead) => string,
  callsByLeadId: Map<string, LeadActivity[]>,
  notesByLeadId: Map<string, LeadActivity[]>,
  enrolledLeadIds: Set<string>,
  enrollmentsByLeadId: Map<string, ProgramEnrollment[]>,
): BreakdownRow[] {
  const byKey = new Map<string, { leads: Lead[]; calls: number; notes: number; enrolled: number; enrollments: ProgramEnrollment[] }>();
  for (const l of leads) {
    const k = keyFn(l);
    if (!byKey.has(k)) byKey.set(k, { leads: [], calls: 0, notes: 0, enrolled: 0, enrollments: [] });
    const bucket = byKey.get(k)!;
    bucket.leads.push(l);
    bucket.calls += (callsByLeadId.get(l.id) || []).length;
    bucket.notes += (notesByLeadId.get(l.id) || []).length;
    if (enrolledLeadIds.has(l.id)) bucket.enrolled += 1;
    bucket.enrollments.push(...(enrollmentsByLeadId.get(l.id) || []));
  }
  const rows: BreakdownRow[] = [];
  for (const [key, bucket] of byKey.entries()) {
    const formFills = bucket.leads.length;
    const callsDone = bucket.calls;
    const pctReachedByCall = formFills === 0 ? 0 : Math.min(100, Math.round((callsDone / formFills) * 100));
    const enrolled = bucket.enrolled;
    const pctEnrolled = formFills === 0 ? 0 : Math.round((enrolled / formFills) * 100);
    rows.push({
      key,
      formFills,
      callsDone,
      notesAdded: bucket.notes,
      pctReachedByCall,
      enrolled,
      pctEnrolled,
      revenue: sumRevenueByCurrency(bucket.enrollments),
    });
  }
  // Sort by form fills desc by default.
  rows.sort((a, b) => b.formFills - a.formFills);
  return rows;
}

/** Specialized "By Agent" breakdown that splits attribution across two surfaces:
 *  - **Form fills / calls / notes** stay attributed to the lead's CURRENT
 *    assignedTo (the agent actively working the lead today).
 *  - **Enrolled count + revenue** are attributed to the historic agent who
 *    closed the deal: `enrollment.assignedToAtEnrollment` (B8). Falls back to
 *    the lead's current assignedTo for enrollments written before the field
 *    was captured.
 *  This way reassigning a lead post-enrollment doesn't strip credit from the
 *  agent who actually earned it. */
function buildAgentBreakdown(
  leads: Lead[],
  callsByLeadId: Map<string, LeadActivity[]>,
  notesByLeadId: Map<string, LeadActivity[]>,
  enrollments: ProgramEnrollment[],
  leadIdByEnrollment: Map<string, string>,
  leadById: Map<string, Lead>,
): BreakdownRow[] {
  type FillBucket = { fills: number; calls: number; notes: number; reachedLeads: Set<string> };
  type EnrollBucket = { enrolledLeadIds: Set<string>; enrollments: ProgramEnrollment[] };
  const fillByAgent = new Map<string, FillBucket>();
  const enrollByAgent = new Map<string, EnrollBucket>();

  // Form-fill side: group by current lead.assignedTo.
  for (const l of leads) {
    const key = l.assignedToName || l.assignedTo || "(unassigned)";
    let bucket = fillByAgent.get(key);
    if (!bucket) {
      bucket = { fills: 0, calls: 0, notes: 0, reachedLeads: new Set() };
      fillByAgent.set(key, bucket);
    }
    bucket.fills += 1;
    const lcalls = callsByLeadId.get(l.id) || [];
    bucket.calls += lcalls.length;
    bucket.notes += (notesByLeadId.get(l.id) || []).length;
    if (lcalls.length > 0) bucket.reachedLeads.add(l.id);
  }

  // Enrollment side: group by historic agent (assignedToAtEnrollment) with
  // fallback to current lead.assignedTo for pre-B8 enrollments.
  for (const e of enrollments) {
    const matchedLeadId = leadIdByEnrollment.get(e.id);
    if (!matchedLeadId) continue;
    const lead = leadById.get(matchedLeadId);
    const agentKey =
      e.assignedToNameAtEnrollment ||
      e.assignedToAtEnrollment ||
      lead?.assignedToName ||
      lead?.assignedTo ||
      "(unassigned)";
    let bucket = enrollByAgent.get(agentKey);
    if (!bucket) {
      bucket = { enrolledLeadIds: new Set(), enrollments: [] };
      enrollByAgent.set(agentKey, bucket);
    }
    bucket.enrolledLeadIds.add(matchedLeadId);
    bucket.enrollments.push(e);
  }

  const allKeys = new Set<string>([...fillByAgent.keys(), ...enrollByAgent.keys()]);
  const rows: BreakdownRow[] = [];
  for (const key of allKeys) {
    const fill = fillByAgent.get(key) || { fills: 0, calls: 0, notes: 0, reachedLeads: new Set() };
    const enroll = enrollByAgent.get(key) || { enrolledLeadIds: new Set(), enrollments: [] };
    const formFills = fill.fills;
    const enrolled = enroll.enrolledLeadIds.size;
    rows.push({
      key,
      formFills,
      callsDone: fill.calls,
      notesAdded: fill.notes,
      pctReachedByCall: formFills === 0 ? 0 : Math.min(100, Math.round((fill.reachedLeads.size / formFills) * 100)),
      enrolled,
      // Conv% denominator uses the form-fill side's count when present, so an
      // agent who only inherited enrollments (no fills under them) shows 0%
      // rather than dividing by zero.
      pctEnrolled: formFills === 0 ? 0 : Math.round((enrolled / formFills) * 100),
      revenue: sumRevenueByCurrency(enroll.enrollments),
    });
  }
  rows.sort((a, b) => b.formFills - a.formFills);
  return rows;
}

// ---------------------------------------------------------------------------
// Phase 2 — Worklist page
// ---------------------------------------------------------------------------

interface FetchWorklistArgs {
  filteredLeadIds: string[];
  leadById: Map<string, Lead>;
  from: string;
  to: string;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}

/**
 * Phase 2: fetch + enrich the worklist page (decrypted PII, last-activity,
 * in-range call/note counts, isEnrolled).
 */
export async function fetchLPConversionsWorklistPage({
  filteredLeadIds,
  leadById,
  from,
  to,
  page = 0,
  pageSize = DEFAULT_PAGE_SIZE,
  signal,
}: FetchWorklistArgs): Promise<WorklistPage> {
  const total = filteredLeadIds.length;
  const start = page * pageSize;
  const end = Math.min(start + pageSize, total);
  const pageLeadIds = filteredLeadIds.slice(start, end);
  if (pageLeadIds.length === 0) {
    return { rows: [], page, pageSize, total, hasMore: false };
  }

  // For each lead in the page, fetch ALL activities in range to compute last-activity
  // + per-type counts. Two queries per chunk (call/note). Chunk size 30.
  const chunks = chunk(pageLeadIds, FIRESTORE_IN_LIMIT);
  const [callsArr, notesArr] = await Promise.all([
    Promise.all(chunks.map((c) => fetchActivitiesChunk(c, "call", from, to, signal))),
    Promise.all(chunks.map((c) => fetchActivitiesChunk(c, "note", from, to, signal))),
  ]);
  const calls = callsArr.flat();
  const notes = notesArr.flat();
  const callsByLead = groupActivitiesByLead(calls);
  const notesByLead = groupActivitiesByLead(notes);

  // Enrollment join — fetch ALL qualifying enrollments in range (B1) then
  // resolve via phone-first → email-fallback to match the aggregate path
  // (B-PHONE). Worklist scope = lead's createdAt window, same as the
  // aggregate, so enrollments dated outside the range are excluded from the
  // expanded-card "recent enrollments" list.
  const pageLeads = pageLeadIds
    .map((id) => leadById.get(id))
    .filter((l): l is Lead => !!l);
  // Session-id join — fetch first-landed timestamp per session from journey events.
  const sessionIds = Array.from(
    new Set(
      pageLeadIds
        .map((id) => leadById.get(id)?.leadContext?.sessionId)
        .filter((s): s is string => typeof s === "string" && s.length > 0),
    ),
  );
  const [enrollments, firstLandedBySession] = await Promise.all([
    fetchEnrollmentsInRange(from, to, signal),
    fetchFirstLandedBySessionId(sessionIds, signal),
  ]);
  const pageResolution = resolveEnrollmentsToLeads(pageLeads, enrollments);
  const enrolledLeadIdSet = pageResolution.enrolledLeadIds;
  const enrollmentsByLeadId = pageResolution.enrollmentsByLeadId;

  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  // Diagnostic for worklist activity counts.
  console.info(
    `[lpConversions:worklist] page=${page} leads=${pageLeadIds.length} ` +
      `calls=${calls.length} notes=${notes.length} enrollments=${enrollments.length} ` +
      `sessions=${sessionIds.length} firstLandedMatched=${firstLandedBySession.size}`,
  );

  const rows: WorklistRow[] = pageLeadIds
    .map((id) => leadById.get(id))
    .filter((l): l is Lead => !!l)
    .map((l) => {
      const lcalls = (callsByLead.get(l.id) || []).slice().sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      const lnotes = (notesByLead.get(l.id) || []).slice().sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      const all = [...lcalls, ...lnotes];
      const lastActivityAt =
        all.length === 0
          ? l.updatedAt || l.createdAt
          : all.reduce((max, a) => (a.createdAt > max ? a.createdAt : max), all[0].createdAt);
      const leadEnrollments = enrollmentsByLeadId.get(l.id) || [];

      // Timeline: visit → fill → first call → connected → enrolled
      const sid = l.leadContext?.sessionId || "";
      const firstLandedAt = sid ? (firstLandedBySession.get(sid) || null) : null;
      const formFilledAt = l.createdAt;
      // Calls are sorted desc above; flip to find earliest.
      const callsAsc = lcalls.slice().sort((a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
      const firstCallAttemptedAt = callsAsc[0]?.createdAt || null;
      const connectedOutcomes = new Set(["connected", "meeting-scheduled"]);
      const firstConnectedCall = callsAsc.find((c) => c.callOutcome && connectedOutcomes.has(c.callOutcome));
      const firstCallConnectedAt = firstConnectedCall?.createdAt || null;
      const enrollmentsAsc = leadEnrollments.slice().sort((a, b) =>
        new Date(a.enrolledAt).getTime() - new Date(b.enrolledAt).getTime(),
      );
      const firstEnrolledAt = enrollmentsAsc[0]?.enrolledAt || null;
      const ms = (later: string | null, earlier: string | null) => {
        if (!later || !earlier) return null;
        const d = new Date(later).getTime() - new Date(earlier).getTime();
        return Number.isFinite(d) && d >= 0 ? d : null;
      };
      const timeline = {
        firstLandedAt,
        formFilledAt,
        firstCallAttemptedAt,
        firstCallConnectedAt,
        firstEnrolledAt,
        timeToFillMs: ms(formFilledAt, firstLandedAt),
        timeToFirstCallMs: ms(firstCallAttemptedAt, formFilledAt),
        timeToConnectMs: ms(firstCallConnectedAt, firstCallAttemptedAt),
        timeToEnrollMs: ms(firstEnrolledAt, formFilledAt),
      };

      return {
        id: l.id,
        firstName: l.firstName || "(no name)",
        lastName: l.lastName || "",
        email: l.email || "",
        phone: l.phone || "",
        source: l.source,
        campaignSource: l.campaignSource || "",
        landingPageSlug: l.landingPageSlug || "",
        kwVariant: l.kwVariant || "",
        utmTerm: l.utmTerm || "",
        goal: l.goal || "",
        preferredCallbackDisplay: l.preferredCallbackDisplay || "",
        preferredCallbackAt: l.preferredCallbackAt || "",
        timeline,
        stage: l.stage,
        assignedToName: l.assignedToName || l.assignedTo || "",
        createdAt: l.createdAt,
        lastActivityAt,
        callsInRange: lcalls.length,
        notesInRange: lnotes.length,
        recentCalls: lcalls.slice(0, 5),
        recentNotes: lnotes.slice(0, 5),
        isEnrolled: enrolledLeadIdSet.has(l.id),
        enrollmentSummaries: leadEnrollments.slice(0, 5).map((e) => ({
          programSlug: e.programSlug || "(unknown)",
          status: e.status,
          amount: (e.amountPaid || 0) / 100,
          currency: (e.currency || "USD").toUpperCase(),
          enrolledAt: e.enrolledAt,
        })),
        raw: l,
      };
    });

  return {
    rows,
    page,
    pageSize,
    total,
    hasMore: end < total,
  };
}

// ---------------------------------------------------------------------------
// PHI audit log
// ---------------------------------------------------------------------------

export interface PhiExportAuditInput {
  exportType: "worklist" | "breakdowns" | "both";
  rowCount: number;
  filters: LPConversionsFilters;
}

/**
 * Write an audit-log entry for a CSV export. HIPAA-required. If this fails,
 * the caller MUST block the export (don't let PHI leave without a trail).
 */
export async function writePhiExportAudit(input: PhiExportAuditInput): Promise<void> {
  if (!db) throw new Error("Firestore unavailable — cannot write PHI export audit log");
  const user = auth?.currentUser;
  if (!user) throw new Error("No authenticated user — cannot write PHI export audit log");

  await addDoc(collection(db, PHI_EXPORTS_COLLECTION), {
    userId: user.uid,
    userEmail: user.email || "",
    exportType: input.exportType,
    rowCount: input.rowCount,
    dateRangeFrom: input.filters.from,
    dateRangeTo: input.filters.to,
    filters: {
      campaignSource: input.filters.campaignSource,
      landingPageSlug: input.filters.landingPageSlug,
      assignedTo: input.filters.assignedTo,
      stage: input.filters.stage,
    },
    createdAt: serverTimestamp(),
  });
}

// ---------------------------------------------------------------------------
// Lookup helpers used by the page
// ---------------------------------------------------------------------------

/** Distinct list of campaign-source values seen in a lead set (for filter dropdown). */
export function distinctCampaignSources(leads: Lead[]): string[] {
  const set = new Set<string>();
  for (const l of leads) {
    if (l.campaignSource) set.add(l.campaignSource);
  }
  // Seed with mapped values so dropdown shows even when zero leads.
  Object.values(CAMPAIGN_SOURCE_BY_SLUG).forEach((v) => set.add(v));
  return Array.from(set).sort();
}

/** Distinct list of LP slugs seen in a lead set (for filter dropdown). */
export function distinctLpSlugs(leads: Lead[]): string[] {
  const set = new Set<string>();
  for (const l of leads) {
    if (l.landingPageSlug) set.add(l.landingPageSlug);
  }
  Object.keys(CAMPAIGN_SOURCE_BY_SLUG).forEach((v) => set.add(v));
  return Array.from(set).sort();
}

/** Distinct list of agent (assignedTo) values for filter dropdown. */
export function distinctAgents(leads: Lead[]): Array<{ id: string; name: string }> {
  const m = new Map<string, string>();
  for (const l of leads) {
    if (l.assignedTo) {
      const existing = m.get(l.assignedTo);
      if (!existing || (l.assignedToName && l.assignedToName.length > 0)) {
        m.set(l.assignedTo, l.assignedToName || l.assignedTo);
      }
    }
  }
  return Array.from(m.entries())
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
