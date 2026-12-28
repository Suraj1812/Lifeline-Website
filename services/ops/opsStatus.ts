/**
 * Live Ops/Status aggregation for the revamped /admin/crm page.
 *
 * Reads the AUDITED enrollment layer (curated + human-approved), NOT the raw
 * collections. The raw `lifeline_program_enrollments` collection only holds
 * website Stripe checkouts and undercounts real enrollments ~10×; the audited
 * layer unifies care-partner-logged payments, KYH camp bookings, and website
 * checkouts, de-duplicated by person, with corrections applied.
 *
 *   - lifeline_enrollments_audited_meta/{YYYY-MM}  → which months are approved.
 *   - lifeline_enrollments_audited (person×program×month, PHI-encrypted) →
 *     all aggregates + drill detail.
 *
 * A selected date range resolves to the set of approved months it overlaps;
 * unapproved months are surfaced (audited.missingPeriods) so the UI can say so.
 * All amounts are USD. Mirrors functions/scripts/ops/writeAuditedMonth.cjs +
 * .claude/skills/enrollments/auditCore.cjs so numbers match the /enrollments report.
 */
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/services/firebase";
import { COLLECTIONS } from "@/services/collectionNames";
import { EncryptionHandler } from "@/services/encryption";
import type {
  OpsStatus, ProgramSlug, PaymentType, ProgramTotal, EnrollmentDrillRow, CPRow,
} from "@/types/opsStatus";

const PROGRAMS: ProgramSlug[] = ["kyh", "dyh", "tyh", "syh", "res"];
const PAID_PROGRAMS: ProgramSlug[] = ["dyh", "tyh", "syh", "res"];
type Rec = Record<string, unknown>;

const dollars = (cents: unknown): number => (Number(cents) || 0) / 100;
/** Decrypt a PHI field; tolerate already-plaintext / empty values. */
function decrypt(v: unknown): string {
  const s = String(v ?? "");
  if (!s) return "";
  try { return EncryptionHandler.decryptPHIText(s) || s; } catch { return s; }
}
/** Inclusive list of YYYY-MM months between two YYYY-MM strings. */
function monthsBetween(startYM: string, endYM: string): string[] {
  if (startYM > endYM) return [];
  const out: string[] = [];
  let [y, m] = startYM.split("-").map(Number);
  const [ey, em] = endYM.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}
function emptyProgramTotals(): Record<ProgramSlug, ProgramTotal> {
  const t = {} as Record<ProgramSlug, ProgramTotal>;
  PROGRAMS.forEach((p) => (t[p] = { count: 0, revenue: 0 }));
  return t;
}

export async function loadOpsStatus(opts: { startISO: string; endISO: string }): Promise<OpsStatus> {
  if (!db) throw new Error("Firestore not initialized");
  const rangeStart = opts.startISO.slice(0, 7); // YYYY-MM
  const rangeEnd = opts.endISO.slice(0, 7);
  const requested = monthsBetween(rangeStart, rangeEnd);

  // ---- Which months are approved? (meta docs are the canonical marker) ----
  const metaSnap = await getDocs(collection(db, COLLECTIONS.enrollmentsAuditedMeta));
  const approved = new Set<string>();
  metaSnap.forEach((d) => { if (/^\d{4}-\d{2}$/.test(d.id)) approved.add(d.id); });
  const allApproved = [...approved].sort();
  const earliestAudited = allApproved[0] || null;
  const latestAudited = allApproved[allApproved.length - 1] || null;

  const coveredPeriods = requested.filter((m) => approved.has(m));
  const missingPeriods = requested.filter((m) => !approved.has(m));

  const base = {
    currency: "usd",
    generatedAt: new Date().toISOString(),
    audited: { coveredPeriods, missingPeriods, earliestAudited, latestAudited, rangeStart, rangeEnd },
  };

  if (coveredPeriods.length === 0) {
    return {
      ...base,
      kpis: { digitalEnrollments: 0, digitalRevenue: 0, residentialCount: 0, residentialRevenue: 0, totalEnrollments: 0, bookers: 0, converted: 0, conversionRate: 0 },
      programTotals: emptyProgramTotals(),
      paymentBreakdown: { online: { count: 0, revenue: 0 }, cash: { count: 0, revenue: 0 }, free: { count: 0, revenue: 0 } },
      cpRows: [],
      conversions: { dyh: 0, tyh: 0, syh: 0, res: 0 },
      enrollmentRows: [],
    };
  }

  // ---- Load the approved person×program×month docs for the covered months ----
  // Firestore "in" allows ≤30 values; covered months are ≤12 but chunk defensively.
  const rows: Rec[] = [];
  for (let i = 0; i < coveredPeriods.length; i += 30) {
    const chunk = coveredPeriods.slice(i, i + 30);
    const snap = await getDocs(query(collection(db, COLLECTIONS.enrollmentsAudited), where("period", "in", chunk)));
    snap.forEach((d) => rows.push(d.data() as Rec));
  }

  // ---- Aggregate ----
  const programTotals = emptyProgramTotals();
  const paymentBreakdown: Record<PaymentType, { count: number; revenue: number }> = {
    online: { count: 0, revenue: 0 }, cash: { count: 0, revenue: 0 }, free: { count: 0, revenue: 0 },
  };
  const cpMap = new Map<string, CPRow>();
  const rowFor = (cpId: string | null, cpName: string): CPRow => {
    const key = cpId || "DIRECT";
    if (!cpMap.has(key)) {
      cpMap.set(key, { cp: cpName || "Direct/none", cpId, kyh: 0, dyh: 0, tyh: 0, syh: 0, res: 0, conversions: 0, digitalRevenue: 0, residentialRevenue: 0, revenue: 0, online: 0, cash: 0, free: 0 });
    }
    return cpMap.get(key)!;
  };

  // Conversion tracking (distinct people, range-scoped).
  const kyhPeople = new Set<string>();
  const paidPeopleByProg: Record<string, Set<string>> = { dyh: new Set(), tyh: new Set(), syh: new Set(), res: new Set() };
  const convertedPeople = new Set<string>();

  const enrollmentRows: EnrollmentDrillRow[] = [];

  rows.forEach((r) => {
    const prog = String(r.program || "").toLowerCase() as ProgramSlug;
    if (!PROGRAMS.includes(prog)) return;
    const rev = dollars(r.revenueCents);
    const bucket = (["online", "cash", "free"].includes(String(r.bucket)) ? r.bucket : "cash") as PaymentType;
    const cpId = (r.carePartnerId as string) || null;
    const cpName = (r.carePartnerName as string) || "Direct/none";
    const personKey = String(r.personKey || r.uid || "");
    const from = String(r.fromProgram || "").toLowerCase();
    const isConversion = from === "kyh";

    programTotals[prog].count++;
    programTotals[prog].revenue += rev;
    paymentBreakdown[bucket].count++;
    paymentBreakdown[bucket].revenue += rev;

    const cp = rowFor(cpId, cpName);
    cp[prog]++;
    cp.revenue += rev;
    if (prog === "res") cp.residentialRevenue += rev; else cp.digitalRevenue += rev;
    cp[bucket]++;
    if (isConversion && cpId) cp.conversions++;

    if (prog === "kyh") kyhPeople.add(personKey);
    if (PAID_PROGRAMS.includes(prog)) paidPeopleByProg[prog].add(personKey);
    if (isConversion) convertedPeople.add(personKey);

    enrollmentRows.push({
      name: decrypt(r.personName) || "—",
      email: decrypt(r.personEmail),
      program: prog,
      amount: rev,
      logged: dollars(r.loggedCents),
      paymentType: bucket,
      cpId,
      cpName,
      from,
      date: String(r.enrolledAt || ""),
      period: String(r.period || ""),
      isConversion,
      revenueOverride: !!r.revenueOverride,
    });
  });

  // KYH→program conversions: distinct people with from==="kyh" into each target.
  const conversions = { dyh: 0, tyh: 0, syh: 0, res: 0 };
  const convByProg: Record<string, Set<string>> = { dyh: new Set(), tyh: new Set(), syh: new Set(), res: new Set() };
  enrollmentRows.forEach((e) => {
    if (e.isConversion && e.program in convByProg) convByProg[e.program].add(e.email || e.name);
  });
  (["dyh", "tyh", "syh", "res"] as const).forEach((p) => (conversions[p] = convByProg[p].size));

  // Bookers → converted (range-scoped): people who did KYH here who also did a paid program here.
  const paidAnyone = new Set<string>();
  PAID_PROGRAMS.forEach((p) => paidPeopleByProg[p].forEach((k) => paidAnyone.add(k)));
  const bookers = kyhPeople.size;
  const converted = [...kyhPeople].filter((k) => paidAnyone.has(k)).length;
  const conversionRate = bookers ? Math.round((converted / bookers) * 1000) / 10 : 0;

  const digitalRevenue = programTotals.kyh.revenue + programTotals.dyh.revenue + programTotals.tyh.revenue + programTotals.syh.revenue;
  const digitalEnrollments = programTotals.kyh.count + programTotals.dyh.count + programTotals.tyh.count + programTotals.syh.count;

  return {
    ...base,
    kpis: {
      digitalEnrollments,
      digitalRevenue,
      residentialCount: programTotals.res.count,
      residentialRevenue: programTotals.res.revenue,
      totalEnrollments: rows.length,
      bookers,
      converted,
      conversionRate,
    },
    programTotals,
    paymentBreakdown,
    cpRows: [...cpMap.values()].sort((a, b) => b.revenue - a.revenue),
    conversions,
    enrollmentRows,
  };
}
