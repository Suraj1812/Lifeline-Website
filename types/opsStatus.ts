/**
 * Types for the Live Ops/Status page (revamped /admin/crm).
 *
 * Data source = the AUDITED enrollment layer (curated, human-approved):
 *   - lifeline_enrollments_audited_meta/{YYYY-MM} → which months are approved.
 *   - lifeline_enrollments_audited (one PHI-encrypted doc per person×program×month)
 *     → all aggregates + drill detail.
 * Produced by services/ops/opsStatus.ts. Mirrors the /enrollments skill report
 * (functions/scripts/ops/writeAuditedMonth.cjs + auditCore.cjs). All amounts USD.
 */

export type ProgramSlug = "kyh" | "dyh" | "tyh" | "syh" | "res";
export type PaymentType = "online" | "cash" | "free";

/** Digital programs (residential is reported separately, never in digital revenue). */
export const DIGITAL_PROGRAMS: ProgramSlug[] = ["kyh", "dyh", "tyh", "syh"];

export interface ProgramTotal {
  count: number;
  revenue: number; // dollars
}

/** Per-record row powering the tap-to-drill detail view. */
export interface EnrollmentDrillRow {
  name: string;
  email: string;
  program: ProgramSlug;
  amount: number;        // revenue in dollars (audited)
  logged: number;        // logged/collected in dollars (for discrepancy checks)
  paymentType: PaymentType;
  cpId: string | null;
  cpName: string;
  from: string;          // fromProgram ("kyh" ⇒ conversion)
  date: string;          // ISO enrolledAt
  period: string;        // YYYY-MM
  isConversion: boolean; // from === "kyh"
  revenueOverride: boolean;
}

export interface CPRow {
  cp: string;          // display name; "Direct/none" for the unattributed bucket
  cpId: string | null;
  kyh: number;
  dyh: number;
  tyh: number;
  syh: number;
  res: number;
  conversions: number;       // KYH→program conversions credited to this CP
  digitalRevenue: number;    // KYH+DYH+TYH+SYH dollars
  residentialRevenue: number;
  revenue: number;           // total incl residential
  online: number;
  cash: number;
  free: number;
}

/** Which audited months a selected range resolves to. */
export interface AuditedCoverage {
  coveredPeriods: string[];    // requested months that ARE approved (YYYY-MM, sorted)
  missingPeriods: string[];    // requested months with NO approved audit
  earliestAudited: string | null; // earliest approved month overall
  latestAudited: string | null;    // latest approved month overall ("audited through")
  rangeStart: string;          // YYYY-MM the picker asked for
  rangeEnd: string;
}

export interface OpsStatus {
  currency: string; // always "usd" (no India care partners)
  generatedAt: string;
  audited: AuditedCoverage;
  kpis: {
    digitalEnrollments: number;
    digitalRevenue: number;
    residentialCount: number;
    residentialRevenue: number;
    totalEnrollments: number;
    bookers: number;    // distinct people with a KYH enrollment in range
    converted: number;  // of those, who also did a paid program in range
    conversionRate: number;
  };
  programTotals: Record<ProgramSlug, ProgramTotal>;
  paymentBreakdown: Record<PaymentType, { count: number; revenue: number }>;
  cpRows: CPRow[];
  /** Distinct KYH→target conversions by target program. */
  conversions: { dyh: number; tyh: number; syh: number; res: number };
  /** Per-record rows for tap-to-drill detail (audited, decrypted). */
  enrollmentRows: EnrollmentDrillRow[];
}
