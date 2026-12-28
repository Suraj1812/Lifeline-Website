/**
 * LPConversionsPage — /admin/lp-conversions
 *
 * Single focused dashboard for landing-page funnel tracking.
 * See plan: /Users/divyanshkumar/.claude/plans/the-marketing-campaign-will-structured-crystal.md
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, Download, Filter, RefreshCw } from "lucide-react";
import DateRangePicker from "@/components/admin/analytics/DateRangePicker";
import KPIStrip from "@/components/admin/lp-conversions/KPIStrip";
import DailyTrendChart from "@/components/admin/lp-conversions/DailyTrendChart";
import BreakdownTable from "@/components/admin/lp-conversions/BreakdownTable";
import LeadWorklist from "@/components/admin/lp-conversions/LeadWorklist";
import TrafficKPIStrip from "@/components/admin/lp-conversions/TrafficKPIStrip";
import SourceQualityTable from "@/components/admin/lp-conversions/SourceQualityTable";
import SectionDropoffChart from "@/components/admin/lp-conversions/SectionDropoffChart";
import BehaviorCohortCards from "@/components/admin/lp-conversions/BehaviorCohortCards";
import RetargetingHealthCard from "@/components/admin/lp-conversions/RetargetingHealthCard";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useToast } from "@/contexts/ToastContext";
import {
  fetchLPConversionsAggregate,
  fetchLPConversionsWorklistPage,
  writePhiExportAudit,
} from "@/services/lpConversionsService";
import { fetchLPTrafficAggregate } from "@/services/lpTrafficService";
import type {
  AggregateResult,
  LPConversionsFilters,
  WorklistPage,
} from "@/types/lpConversions";
import type { TrafficAggregateResult } from "@/types/lpTraffic";

// ---------------------------------------------------------------------------
// Date range presets
// ---------------------------------------------------------------------------

type Preset = "last7days" | "last30days" | "last90days" | "thisYear";

function presetToRange(preset: Preset): { from: string; to: string } {
  const today = new Date();
  const toIso = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  const to = toIso(today);
  switch (preset) {
    case "last7days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 6);
      return { from: toIso(from), to };
    }
    case "last30days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 29);
      return { from: toIso(from), to };
    }
    case "last90days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 89);
      return { from: toIso(from), to };
    }
    case "thisYear": {
      const from = new Date(today.getFullYear(), 0, 1);
      return { from: toIso(from), to };
    }
  }
}

// ---------------------------------------------------------------------------
// URL filter serialization
// ---------------------------------------------------------------------------

const DEFAULT_PRESET: Preset = "last30days";
const PAGE_SIZE = 50;

function readArrayParam(params: URLSearchParams, key: string): string[] {
  const raw = params.get(key);
  if (!raw) return [];
  return raw.split(",").filter(Boolean);
}

function buildFiltersFromUrl(params: URLSearchParams): {
  preset: Preset;
  filters: LPConversionsFilters;
} {
  const preset = (params.get("preset") as Preset) || DEFAULT_PRESET;
  const range = presetToRange(preset);
  return {
    preset,
    filters: {
      from: range.from,
      to: range.to,
      campaignSource: readArrayParam(params, "cs"),
      landingPageSlug: readArrayParam(params, "lp"),
      assignedTo: readArrayParam(params, "agent"),
      stage: readArrayParam(params, "stage") as LPConversionsFilters["stage"],
    },
  };
}

// ---------------------------------------------------------------------------
// Inner page (wrapped in ErrorBoundary)
// ---------------------------------------------------------------------------

function InnerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { success: toastSuccess, error: toastError } = useToast();

  const { preset: initialPreset, filters: initialFilters } = useMemo(
    () => buildFiltersFromUrl(searchParams),
    [searchParams],
  );
  const [preset, setPreset] = useState<Preset>(initialPreset);
  const [filters, setFilters] = useState<LPConversionsFilters>(initialFilters);

  // Aggregate (Phase 1) state
  const [aggregate, setAggregate] = useState<AggregateResult | null>(null);
  const [aggregateLoading, setAggregateLoading] = useState(false);
  const [aggregateError, setAggregateError] = useState<string | null>(null);

  // Worklist (Phase 2) state
  const [worklistPage, setWorklistPage] = useState(0);
  const [worklist, setWorklist] = useState<WorklistPage | null>(null);
  const [worklistLoading, setWorklistLoading] = useState(false);

  // Refresh trigger (incremented after mutations to refetch)
  const [refreshKey, setRefreshKey] = useState(0);

  const aggregateAbort = useRef<AbortController | null>(null);
  const worklistAbort = useRef<AbortController | null>(null);
  const trafficAbort = useRef<AbortController | null>(null);

  // Traffic & drop-offs state — independent fetch, shares filter range + LP slug
  // but capped at 7 days inside the service.
  const [traffic, setTraffic] = useState<TrafficAggregateResult | null>(null);
  const [trafficLoading, setTrafficLoading] = useState(false);
  const [trafficError, setTrafficError] = useState<string | null>(null);

  // -- Phase 1: aggregate fetch on filter change or refresh
  useEffect(() => {
    aggregateAbort.current?.abort();
    const controller = new AbortController();
    aggregateAbort.current = controller;
    setAggregateLoading(true);
    setAggregateError(null);

    fetchLPConversionsAggregate({ filters, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setAggregate(res);
        setWorklistPage(0); // reset to page 0 on filter change
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        console.error("[LPConversionsPage] aggregate fetch failed", err);
        setAggregateError(err?.message || "Failed to load dashboard data.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setAggregateLoading(false);
      });

    return () => controller.abort();
  }, [filters, refreshKey]);

  // -- Traffic fetch (independent of conversions aggregate; uses date+LP filters only)
  useEffect(() => {
    trafficAbort.current?.abort();
    const controller = new AbortController();
    trafficAbort.current = controller;
    setTrafficLoading(true);
    setTrafficError(null);

    fetchLPTrafficAggregate({
      filters: {
        from: filters.from,
        to: filters.to,
        landingPageSlug: filters.landingPageSlug,
      },
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        setTraffic(res);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        console.error("[LPConversionsPage] traffic fetch failed", err);
        setTrafficError(err?.message || "Failed to load traffic data.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setTrafficLoading(false);
      });

    return () => controller.abort();
  }, [filters.from, filters.to, filters.landingPageSlug, refreshKey]);

  // -- Phase 2: worklist fetch when page changes or aggregate refreshed
  useEffect(() => {
    if (!aggregate) return;
    worklistAbort.current?.abort();
    const controller = new AbortController();
    worklistAbort.current = controller;
    setWorklistLoading(true);

    fetchLPConversionsWorklistPage({
      filteredLeadIds: aggregate.filteredLeadIds,
      leadById: aggregate.leadById,
      from: filters.from,
      to: filters.to,
      page: worklistPage,
      pageSize: PAGE_SIZE,
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        setWorklist(res);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        console.error("[LPConversionsPage] worklist fetch failed", err);
        toastError("Worklist failed to load", err?.message || "Try refreshing.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setWorklistLoading(false);
      });

    return () => controller.abort();
  }, [aggregate, worklistPage, filters.from, filters.to, toastError]);

  // -- Filter handlers
  const handlePresetChange = useCallback(
    (newPreset: string) => {
      const p = newPreset as Preset;
      const range = presetToRange(p);
      setPreset(p);
      const next: LPConversionsFilters = { ...filters, from: range.from, to: range.to };
      setFilters(next);
      const sp = new URLSearchParams(searchParams);
      sp.set("preset", p);
      setSearchParams(sp, { replace: true });
    },
    [filters, searchParams, setSearchParams],
  );

  const updateMultiFilter = useCallback(
    (key: "campaignSource" | "landingPageSlug" | "assignedTo" | "stage", values: string[]) => {
      const next: LPConversionsFilters = { ...filters, [key]: values } as LPConversionsFilters;
      setFilters(next);
      const sp = new URLSearchParams(searchParams);
      const urlKey = key === "campaignSource" ? "cs" : key === "landingPageSlug" ? "lp" : key === "assignedTo" ? "agent" : "stage";
      if (values.length === 0) sp.delete(urlKey);
      else sp.set(urlKey, values.join(","));
      setSearchParams(sp, { replace: true });
    },
    [filters, searchParams, setSearchParams],
  );

  const handleResetFilters = useCallback(() => {
    setPreset(DEFAULT_PRESET);
    setFilters({ ...presetToRange(DEFAULT_PRESET), campaignSource: [], landingPageSlug: [], assignedTo: [], stage: [] });
    setSearchParams({ preset: DEFAULT_PRESET }, { replace: true });
  }, [setSearchParams]);

  const handleMutated = useCallback(() => {
    // Debounced refetch via refreshKey bump
    const t = window.setTimeout(() => setRefreshKey((n) => n + 1), 800);
    return () => window.clearTimeout(t);
  }, []);

  // -- CSV export with PHI audit log
  const [exporting, setExporting] = useState(false);
  const handleExport = useCallback(
    async (type: "worklist" | "breakdowns" | "both") => {
      if (!aggregate) return;
      if (exporting) return;
      setExporting(true);
      try {
        // 1. Build rows depending on type
        const rowsForCsv: string[][] = [];
        if (type === "worklist" || type === "both") {
          rowsForCsv.push([
            "leadId", "firstName", "lastName", "email", "phone",
            "campaignSource", "landingPageSlug", "kwVariant", "stage",
            "assignedTo", "callsInRange", "notesInRange", "isEnrolled",
            "createdAt", "lastActivityAt",
          ]);
          // Fetch ALL worklist rows for export (not just current page).
          const fullPage = await fetchLPConversionsWorklistPage({
            filteredLeadIds: aggregate.filteredLeadIds,
            leadById: aggregate.leadById,
            from: filters.from,
            to: filters.to,
            page: 0,
            pageSize: Math.max(aggregate.filteredLeadIds.length, 1),
          });
          for (const r of fullPage.rows) {
            rowsForCsv.push([
              r.id, r.firstName, r.lastName, r.email, r.phone,
              r.campaignSource, r.landingPageSlug, r.kwVariant, r.stage,
              r.assignedToName, String(r.callsInRange), String(r.notesInRange), String(r.isEnrolled),
              r.createdAt, r.lastActivityAt,
            ]);
          }
        }
        if (type === "breakdowns" || type === "both") {
          if (rowsForCsv.length > 0) rowsForCsv.push([]);
          rowsForCsv.push(["--- By Campaign Source ---"]);
          rowsForCsv.push(["key", "formFills", "callsDone", "notesAdded", "pctReachedByCall", "enrolled", "pctEnrolled", "revenue"]);
          aggregate.breakdowns.byCampaignSource.forEach((r) => rowsForCsv.push([
            r.key, String(r.formFills), String(r.callsDone), String(r.notesAdded), `${r.pctReachedByCall}%`, String(r.enrolled), `${r.pctEnrolled}%`, r.revenue.map(rv => `${rv.amount} ${rv.currency}`).join(" + "),
          ]));
          rowsForCsv.push([]);
          rowsForCsv.push(["--- By LP Slug ---"]);
          rowsForCsv.push(["key", "formFills", "callsDone", "notesAdded", "pctReachedByCall", "enrolled", "pctEnrolled", "revenue"]);
          aggregate.breakdowns.byLpSlug.forEach((r) => rowsForCsv.push([
            r.key, String(r.formFills), String(r.callsDone), String(r.notesAdded), `${r.pctReachedByCall}%`, String(r.enrolled), `${r.pctEnrolled}%`, r.revenue.map(rv => `${rv.amount} ${rv.currency}`).join(" + "),
          ]));
          rowsForCsv.push([]);
          rowsForCsv.push(["--- By Agent ---"]);
          rowsForCsv.push(["key", "formFills", "callsDone", "notesAdded", "pctReachedByCall", "enrolled", "pctEnrolled", "revenue"]);
          aggregate.breakdowns.byAgent.forEach((r) => rowsForCsv.push([
            r.key, String(r.formFills), String(r.callsDone), String(r.notesAdded), `${r.pctReachedByCall}%`, String(r.enrolled), `${r.pctEnrolled}%`, r.revenue.map(rv => `${rv.amount} ${rv.currency}`).join(" + "),
          ]));
        }

        // 2. Write PHI audit log FIRST. If it fails, block the export.
        const dataRowCount = type === "breakdowns"
          ? aggregate.breakdowns.byCampaignSource.length + aggregate.breakdowns.byLpSlug.length + aggregate.breakdowns.byAgent.length
          : aggregate.filteredLeadIds.length;
        try {
          await writePhiExportAudit({
            exportType: type,
            rowCount: dataRowCount,
            filters,
          });
        } catch (auditErr) {
          console.error("[LPConversionsPage] PHI audit log failed — blocking export", auditErr);
          toastError("Export blocked", "Audit log write failed. PHI cannot leave without an audit trail.");
          return;
        }

        // 3. Build CSV blob and trigger download.
        const csvContent = rowsForCsv
          .map((row) => row.map((cell) => {
            const v = (cell || "").toString();
            if (v.includes(",") || v.includes('"') || v.includes("\n")) {
              return `"${v.replace(/"/g, '""')}"`;
            }
            return v;
          }).join(","))
          .join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `lp-conversions-${filters.from}-${filters.to}-${type}.csv`;
        a.click();
        URL.revokeObjectURL(url);

        toastSuccess("CSV exported", `${dataRowCount} rows · audited.`);
      } catch (err) {
        console.error("[LPConversionsPage] export failed", err);
        toastError("Export failed", err instanceof Error ? err.message : "Try again.");
      } finally {
        setExporting(false);
      }
    },
    [aggregate, exporting, filters, toastError, toastSuccess],
  );

  // -- Filter dropdown options come from the UNFILTERED set returned by
  //    the service (`availableOptions`). If we derived them from the
  //    already-filtered `leadById`, picking one value would collapse the
  //    dropdown to that single option and other values would disappear.
  const campaignSourceOptions = aggregate?.availableOptions.campaignSources ?? [];
  const lpSlugOptions = aggregate?.availableOptions.lpSlugs ?? [];
  const agentOptions = aggregate?.availableOptions.agents ?? [];

  // -- Render
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">LP Conversions</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Landing-page funnel — form fills → calls → notes → enrollments. {filters.from} → {filters.to}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRefreshKey((n) => n + 1)}
            disabled={aggregateLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${aggregateLoading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <ExportDropdown disabled={exporting || !aggregate} onExport={handleExport} exporting={exporting} />
        </div>
      </div>

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-2">
        <DateRangePicker value={preset} onChange={handlePresetChange} />
        <MultiSelect
          icon={<Filter className="w-3.5 h-3.5" />}
          label="Source"
          values={filters.campaignSource}
          options={campaignSourceOptions.map((v) => ({ value: v, label: v }))}
          onChange={(v) => updateMultiFilter("campaignSource", v)}
        />
        <MultiSelect
          icon={<Filter className="w-3.5 h-3.5" />}
          label="LP"
          values={filters.landingPageSlug}
          options={lpSlugOptions.map((v) => ({ value: v, label: v }))}
          onChange={(v) => updateMultiFilter("landingPageSlug", v)}
        />
        <MultiSelect
          icon={<Filter className="w-3.5 h-3.5" />}
          label="Agent"
          values={filters.assignedTo}
          options={agentOptions.map((a) => ({ value: a.id, label: a.name }))}
          onChange={(v) => updateMultiFilter("assignedTo", v)}
        />
        <MultiSelect
          icon={<Filter className="w-3.5 h-3.5" />}
          label="Stage"
          values={filters.stage as string[]}
          options={["new", "contacted", "qualified", "consultation-scheduled", "consultation-done", "proposal-sent", "enrolled", "lost"].map((s) => ({ value: s, label: s }))}
          onChange={(v) => updateMultiFilter("stage", v)}
        />
        {(filters.campaignSource.length + filters.landingPageSlug.length + filters.assignedTo.length + filters.stage.length) > 0 && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="ml-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 underline"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Banners */}
      {aggregate?.diagnostics.rangeCappedAt90Days && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10 p-3 text-sm text-amber-700 dark:text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" /> Range capped at 90 days for performance.
        </div>
      )}
      {aggregateError && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/40 bg-rose-50 dark:bg-rose-900/10 p-3 text-sm text-rose-700 dark:text-rose-300">
          {aggregateError}
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━ Traffic & drop-offs ━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="space-y-4 pb-2 border-b border-gray-200 dark:border-dark-border">
        <div className="flex items-baseline justify-between flex-wrap gap-2 pt-1">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Traffic &amp; drop-offs</h2>
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            Window: {filters.from} → {filters.to}
            {traffic && traffic.diagnostics.rangeCappedDays > 0 ? ` (capped to ${traffic.diagnostics.rangeCappedDays} days)` : ""}. Cohort detail uses raw session events.
          </p>
        </div>

        {traffic?.diagnostics.truncated && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10 p-3 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Cohort counts are approximate — this range has an unusually high event volume. Narrow the date range for exact numbers.
          </div>
        )}
        {trafficError && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-800/40 bg-rose-50 dark:bg-rose-900/10 p-3 text-sm text-rose-700 dark:text-rose-300">
            {trafficError}
          </div>
        )}

        <TrafficKPIStrip data={traffic?.kpi || null} loading={trafficLoading} />

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <SourceQualityTable rows={traffic?.sourceQuality || []} loading={trafficLoading} />
          <SectionDropoffChart milestones={traffic?.sectionDropoff || []} loading={trafficLoading} />
        </div>

        {/* CTA clicks by button — which section CTAs visitors actually click. */}
        <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card p-4">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">CTA clicks by button</h3>
          <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            Which buttons visitors click (in range; excludes bot/test). Source = the section that fired the click.
          </p>
          {trafficLoading ? (
            <p className="mt-3 text-sm text-gray-400">Loading…</p>
          ) : !traffic || traffic.ctaBreakdown.length === 0 ? (
            <p className="mt-3 text-sm text-gray-400">No CTA clicks in this range yet.</p>
          ) : (
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  <th className="pb-2 font-medium">Button (source)</th>
                  <th className="pb-2 text-right font-medium">Clicks</th>
                  <th className="pb-2 text-right font-medium">Sessions</th>
                </tr>
              </thead>
              <tbody>
                {traffic.ctaBreakdown.map((r) => (
                  <tr key={r.source} className="border-t border-gray-100 dark:border-dark-border">
                    <td className="py-1.5 text-gray-800 dark:text-gray-200">{r.source}</td>
                    <td className="py-1.5 text-right tabular-nums text-gray-900 dark:text-white">{r.clicks}</td>
                    <td className="py-1.5 text-right tabular-nums text-gray-500 dark:text-gray-400">{r.sessions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <BehaviorCohortCards
          cohorts={traffic?.cohorts || null}
          loading={trafficLoading}
          sumMismatch={traffic?.diagnostics.cohortSumMismatch || 0}
        />

        <RetargetingHealthCard />

        {traffic && (
          <p className="text-[11px] text-gray-400 dark:text-gray-500 text-right">
            {traffic.diagnostics.sessionsAfterFilters} sessions analyzed
            {traffic.diagnostics.botSessionsExcluded > 0 ? ` · ${traffic.diagnostics.botSessionsExcluded} bot excluded` : ""}
            {traffic.diagnostics.testSessionsExcluded > 0 ? ` · ${traffic.diagnostics.testSessionsExcluded} test excluded` : ""}
            {" · "}{traffic.diagnostics.eventsScanned} events scanned
          </p>
        )}
      </section>

      {/* ━━━━━━━━━━━━━━━ Form-fill funnel (existing) ━━━━━━━━━━━━━━━━━━━ */}
      <div className="flex items-baseline justify-between flex-wrap gap-2 pt-1">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Form-fill funnel</h2>
        <p className="text-[11px] text-gray-500 dark:text-gray-400">
          Lead worklist · calls · notes · enrollments. Window: {filters.from} → {filters.to}
        </p>
      </div>

      {/* KPI strip */}
      <KPIStrip data={aggregate?.kpi || null} loading={aggregateLoading} />

      {/* Daily trend — includes sessions line from the Traffic service */}
      <DailyTrendChart data={aggregate?.trend || []} sessionsByDate={traffic?.sessionsByDate} loading={aggregateLoading} />

      {/* Breakdowns */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <BreakdownTable
          title="By Campaign Source"
          rows={aggregate?.breakdowns.byCampaignSource || []}
          loading={aggregateLoading}
          keyLabel="Campaign"
          emptyLabel="No campaigns in this range."
          visitsByKey={traffic?.visitsByCampaignSource}
        />
        <BreakdownTable
          title="By LP Slug"
          rows={aggregate?.breakdowns.byLpSlug || []}
          loading={aggregateLoading}
          keyLabel="LP"
          emptyLabel="No LPs in this range."
          visitsByKey={traffic?.visitsByLpSlug}
        />
      </div>
      <BreakdownTable
        title="By Agent"
        rows={aggregate?.breakdowns.byAgent || []}
        loading={aggregateLoading}
        keyLabel="Agent"
        emptyLabel="No agent assignments yet."
      />
      <BreakdownTable
        title="By Keyword (utmTerm › kwVariant)"
        rows={aggregate?.breakdowns.byKeyword || []}
        loading={aggregateLoading}
        keyLabel="Keyword"
        emptyLabel="No keyword data yet — Google Ads {keyword} or ?kw= URL param will populate this."
        visitsByKey={traffic?.visitsByKeyword}
      />

      {/* Worklist */}
      <LeadWorklist
        rows={worklist?.rows || []}
        page={worklistPage}
        pageSize={PAGE_SIZE}
        total={worklist?.total || 0}
        hasMore={worklist?.hasMore || false}
        loading={worklistLoading || aggregateLoading}
        onPageChange={setWorklistPage}
        onMutated={handleMutated}
      />

      {/* Diagnostics footer (dev visibility) */}
      {aggregate && (
        <p className="text-[11px] text-gray-400 dark:text-gray-500 text-right">
          {aggregate.diagnostics.leadsAfterFilters} of {aggregate.diagnostics.leadsScanned} scanned leads matched
          {aggregate.diagnostics.testLeadsExcluded > 0 ? ` · ${aggregate.diagnostics.testLeadsExcluded} test lead excluded` : ""}
          {aggregate.diagnostics.leadsMissingLpSlug > 0 ? ` · ${aggregate.diagnostics.leadsMissingLpSlug} missing LP slug` : ""}
          {aggregate.diagnostics.decryptFailures > 0 ? ` · ${aggregate.diagnostics.decryptFailures} decrypt fail` : ""}
          {aggregate.diagnostics.dupeContactMatches > 0 ? ` · ${aggregate.diagnostics.dupeContactMatches} dupe contact` : ""}
          {aggregate.diagnostics.unmatchedEnrollments > 0 ? ` · ${aggregate.diagnostics.unmatchedEnrollments} unmatched enrollment` : ""}
          {" · "}enrollment match {aggregate.diagnostics.matchRateLeadToEnrollment}%
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// MultiSelect (inline — kept here to keep new file count tight)
// ---------------------------------------------------------------------------

interface MultiSelectProps {
  icon?: ReactNode;
  label: string;
  values: string[];
  options: Array<{ value: string; label: string }>;
  onChange: (values: string[]) => void;
}

function MultiSelect({ icon, label, values, options, onChange }: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const toggle = (v: string) => {
    if (values.includes(v)) onChange(values.filter((x) => x !== v));
    else onChange([...values, v]);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
      >
        {icon}
        {label}
        {values.length > 0 && (
          <span className="bg-brand-primary/10 text-brand-primary text-[11px] px-1.5 py-0.5 rounded">{values.length}</span>
        )}
      </button>
      {open && (
        <div className="absolute z-30 mt-1 min-w-[200px] max-h-72 overflow-y-auto bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg shadow-lg p-1">
          {options.length === 0 && (
            <div className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">No options yet.</div>
          )}
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => toggle(o.value)}
              className="w-full text-left px-3 py-1.5 text-sm rounded hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between"
            >
              <span className="truncate text-gray-700 dark:text-gray-200">{o.label}</span>
              {values.includes(o.value) && <span className="text-brand-primary text-xs">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// ExportDropdown
// ---------------------------------------------------------------------------

interface ExportDropdownProps {
  disabled: boolean;
  exporting: boolean;
  onExport: (type: "worklist" | "breakdowns" | "both") => void;
}

function ExportDropdown({ disabled, exporting, onExport }: ExportDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const handle = (type: "worklist" | "breakdowns" | "both") => {
    setOpen(false);
    onExport(type);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        title="Exports are audited for HIPAA compliance"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-brand-primary text-white hover:opacity-90 disabled:opacity-50 transition"
      >
        <Download className="w-3.5 h-3.5" /> {exporting ? "Exporting…" : "Export CSV"}
      </button>
      {open && !disabled && (
        <div className="absolute right-0 z-30 mt-1 min-w-[200px] bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg shadow-lg p-1">
          <button onClick={() => handle("worklist")} className="w-full text-left px-3 py-1.5 text-sm rounded hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200">Worklist (PHI)</button>
          <button onClick={() => handle("breakdowns")} className="w-full text-left px-3 py-1.5 text-sm rounded hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200">Breakdowns</button>
          <button onClick={() => handle("both")} className="w-full text-left px-3 py-1.5 text-sm rounded hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200">Both</button>
          <p className="px-3 py-1.5 text-[11px] text-gray-500 dark:text-gray-400 border-t border-gray-100 dark:border-dark-border/40 mt-1">Audited per HIPAA.</p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Default export — wrapped in ErrorBoundary per project standard
// ---------------------------------------------------------------------------

export default function LPConversionsPage() {
  return (
    <ErrorBoundary>
      <InnerPage />
    </ErrorBoundary>
  );
}
