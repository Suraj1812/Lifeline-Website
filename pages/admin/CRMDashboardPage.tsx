/**
 * Live Status page (revamped /admin/crm).
 * Reads the AUDITED enrollment layer (human-approved) — NOT the raw
 * lifeline_program_enrollments collection, which undercounts ~10×. Shows
 * per-program totals (incl. residential), payment split, KYH→program
 * conversions, and per-Care-Partner revenue for the approved months a selected
 * range covers. Aggregation: services/ops/opsStatus.ts.
 */
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { RefreshCw, ArrowRight, ShieldCheck, AlertTriangle } from "lucide-react";
import { useOpsStatus } from "@/hooks/useOpsStatus";
import DateRangePicker from "@/components/admin/analytics/DateRangePicker";
import OpsKpiRow from "@/components/admin/ops/OpsKpiRow";
import ProgramTotalsRow from "@/components/admin/ops/ProgramTotalsRow";
import ConversionsRow from "@/components/admin/ops/ConversionsRow";
import CPLeaderboardTable from "@/components/admin/ops/CPLeaderboardTable";
import DrillModal from "@/components/admin/ops/DrillModal";
import { fmtPeriod } from "@/components/admin/ops/opsFormat";
import type { Drill } from "@/components/admin/ops/drill";

export default function CRMDashboardPage() {
  // Old bell links open /admin/crm?search=<email>: hand the search to the Contacts find box (in page state, so the
  // email leaves the address bar).
  const [params] = useSearchParams();
  const navigate = useNavigate();
  useEffect(() => {
    const q = params.get("search");
    if (q) navigate("/admin/crm/contacts", { replace: true, state: { q } });
  }, [params, navigate]);
  const { data, loading, error, range, setRange, refresh, lastUpdated } = useOpsStatus();
  const [drill, setDrill] = useState<Drill | null>(null);

  const cov = data?.audited;
  const covered = cov?.coveredPeriods ?? [];
  const missing = cov?.missingPeriods ?? [];
  const hasData = covered.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">Live Status</h1>
          <p className="text-sm text-gray-400 dark:text-gray-500">
            Audited enrollments, revenue, conversions &amp; revenue by Care Partner
            {lastUpdated && <span> · Updated {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <DateRangePicker value={range} onChange={setRange} />
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            title="Refresh"
            className="p-2 rounded-lg border border-gray-200 dark:border-dark-border text-gray-500 hover:text-brand-text dark:hover:text-dark-text disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <Link
            to="/admin/crm/contacts"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-primary text-white text-sm font-semibold hover:bg-brand-primaryDark transition-colors"
          >
            Open Contacts CRM <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Audited-coverage banner */}
      {cov && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/15 border border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
          <span className="inline-flex items-center gap-1.5 font-semibold"><ShieldCheck className="w-3.5 h-3.5" /> Audited figures</span>
          {cov.latestAudited
            ? <span>through <b>{fmtPeriod(cov.latestAudited)}</b>{cov.earliestAudited && cov.earliestAudited !== cov.latestAudited ? <> (from {fmtPeriod(cov.earliestAudited)})</> : null}.</span>
            : <span>No months approved yet.</span>}
          {hasData && <span className="text-emerald-700/80 dark:text-emerald-400/80">Showing {covered.map(fmtPeriod).join(", ")}.</span>}
          {missing.length > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-3.5 h-3.5" /> Not yet audited: {missing.map(fmtPeriod).join(", ")}.
            </span>
          )}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
          Failed to load: {error}
        </div>
      )}

      {!data && loading ? (
        <div className="py-20 text-center text-gray-400 dark:text-gray-500">Loading audited status…</div>
      ) : data && hasData ? (
        <>
          <OpsKpiRow data={data} onDrill={setDrill} />
          <ProgramTotalsRow data={data} onDrill={setDrill} />
          <ConversionsRow data={data} onDrill={setDrill} />
          <CPLeaderboardTable rows={data.cpRows} currency={data.currency} onDrill={setDrill} />

          {/* Methodology note */}
          <div className="flex items-start gap-2 text-xs text-gray-400 dark:text-gray-500">
            <ShieldCheck className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              Unifies care-partner-logged payments, KYH camp bookings, and website checkouts, de-duplicated by person;
              all amounts USD. Revenue = audited price per enrollment (residential = logged amount, shown separately
              and not counted in digital revenue). Approve more months via the <code>/enrollments</code> tool.
            </span>
          </div>
          <DrillModal drill={drill} data={data} onClose={() => setDrill(null)} />
        </>
      ) : data ? (
        <div className="py-16 text-center">
          <div className="text-gray-500 dark:text-gray-400 font-medium">No audited data for this range.</div>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            {cov?.latestAudited
              ? <>Approved months run through <b>{fmtPeriod(cov.latestAudited)}</b>. Pick a range that overlaps them, or approve this range via the <code>/enrollments</code> tool.</>
              : <>No months have been audited yet. Run the <code>/enrollments</code> tool to audit &amp; approve a month.</>}
          </p>
        </div>
      ) : null}
    </div>
  );
}
