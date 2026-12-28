import { useCallback, useEffect, useState } from "react";
import { Phone, RefreshCw, AlertTriangle, Radio } from "lucide-react";
import type { DialpadDashboardData, EnrichedCall } from "@/types/dialpad";
import { dialpadApi } from "@/services/dialpadApi";
import DialpadKpis from "@/components/admin/dialpad/DialpadKpis";
import DialpadCharts from "@/components/admin/dialpad/DialpadCharts";
import CallbacksPanel from "@/components/admin/dialpad/CallbacksPanel";
import AgentLeaderboard from "@/components/admin/dialpad/AgentLeaderboard";
import CallLogTable from "@/components/admin/dialpad/CallLogTable";
import CallDetailDrawer from "@/components/admin/dialpad/CallDetailDrawer";

const RANGES: [number, string][] = [
  [7, "7 days"],
  [30, "30 days"],
  [90, "90 days"],
  [365, "1 year"],
];

export default function DialpadPage() {
  const [days, setDays] = useState(90);
  const [data, setData] = useState<DialpadDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<EnrichedCall | null>(null);

  const load = useCallback(async (rangeDays: number) => {
    setLoading(true);
    setError(null);
    try {
      const d = await dialpadApi.getCalls({ days: rangeDays });
      setData(d);
      if (d.meta.error) setError(d.meta.error);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load Dialpad data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(days); }, [days, load]);

  const openNumber = (externalNumber: string) => {
    const latest = data?.calls.find((c) => c.externalNumber === externalNumber);
    if (latest) setSelected(latest);
  };

  const lastUpdated = data?.meta.generatedAt ? new Date(data.meta.generatedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : null;

  return (
    <div className="max-w-[1400px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
            <Phone className="w-6 h-6 text-brand-primary" /> Dialpad
          </h1>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <Radio className="w-3.5 h-3.5" /> Live from Dialpad
            </span>
            {lastUpdated && <span>· updated {lastUpdated}</span>}
            {data?.meta.timezone && <span className="hidden sm:inline">· {data.meta.timezone.replace("America/", "")}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-gray-200 dark:border-dark-border overflow-hidden">
            {RANGES.map(([d, label]) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                  days === d ? "bg-brand-primary text-white" : "bg-white dark:bg-dark-bgSecondary text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            onClick={() => load(days)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Not-configured / error banner */}
      {error && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10 p-3 text-sm text-amber-700 dark:text-amber-300 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Truncation notice */}
      {data?.meta.truncated && (
        <div className="rounded-lg border border-sky-200 dark:border-sky-800/40 bg-sky-50 dark:bg-sky-900/10 p-3 text-sm text-sky-700 dark:text-sky-300">
          Showing a partial window — there are more calls than fetched in one pass. Narrow the date range for complete data.
        </div>
      )}

      {/* Loading skeleton (first load) */}
      {loading && !data ? (
        <div className="space-y-4">
          <DialpadKpis kpis={EMPTY_KPIS} loading />
          <div className="h-64 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary animate-pulse" />
        </div>
      ) : data ? (
        <>
          <DialpadKpis kpis={data.kpis} loading={loading} />
          <DialpadCharts volumeByDay={data.volumeByDay} byHour={data.byHour} kpis={data.kpis} />

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
            <CallbacksPanel callbacks={data.callbacks} onOpenNumber={openNumber} />
            <AgentLeaderboard agents={data.agents} />
          </div>

          <CallLogTable calls={data.calls} agents={data.agents} onSelectCall={setSelected} selectedCallId={selected?.callId} />
        </>
      ) : null}

      <CallDetailDrawer call={selected} allCalls={data?.calls ?? []} onClose={() => setSelected(null)} onSelectCall={setSelected} />
    </div>
  );
}

const EMPTY_KPIS = {
  total: 0, inbound: 0, outbound: 0, answered: 0, missed: 0, voicemail: 0,
  recorded: 0, uniqueCallers: 0, leadCalls: 0, avgTalkSec: 0, answerRatePct: 0, needsCallback: 0,
};
