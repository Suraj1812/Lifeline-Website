/**
 * /admin/market-signal — what changed in the business, every morning.
 *
 * Reads one doc per day from `lifeline_market_signal`, written by the local nightly job
 * (functions/scripts/ops/marketSignalPull.cjs + the `market-signal` skill). Deliberately
 * shows only CHANGES against a trailing baseline; a day with nothing to report renders
 * the checks that ran instead of padding.
 */
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, EyeOff, RefreshCw } from "lucide-react";
import {
  getAvailableDates,
  getLatestSignalDate,
  getSignalForDate,
} from "@/services/firestoreMarketSignal";
import type { MarketSignalDoc, SignalDetector } from "@/types/marketSignal";
import { DETECTOR_LABELS } from "@/types/marketSignal";
import FindingCard from "@/components/admin/market-signal/FindingCard";
import EmptyDayState from "@/components/admin/market-signal/EmptyDayState";

const DETECTOR_ORDER: SignalDetector[] = ["money", "language", "market"];

export default function MarketSignalPage() {
  const [dates, setDates] = useState<string[]>([]);
  const [date, setDate] = useState<string | null>(null);
  const [doc, setDoc] = useState<MarketSignalDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load the available dates once, then land on the newest.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [list, latest] = await Promise.all([getAvailableDates(60), getLatestSignalDate()]);
        if (cancelled) return;
        setDates(list);
        setDate(latest);
        if (!latest) setLoading(false);
      } catch (e: unknown) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Failed to load market signal");
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const load = useCallback(async (d: string) => {
    setLoading(true);
    setError(null);
    try {
      setDoc(await getSignalForDate(d));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load market signal");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (date) void load(date); }, [date, load]);

  const idx = date ? dates.indexOf(date) : -1;
  const olderDate = idx >= 0 && idx < dates.length - 1 ? dates[idx + 1] : null;
  const newerDate = idx > 0 ? dates[idx - 1] : null;

  const findings = doc?.findings ?? [];
  const grouped = DETECTOR_ORDER.map((d) => ({
    detector: d,
    items: findings.filter((f) => f.detector === d),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">
            What the market is telling us
          </h1>
          <p className="text-sm text-gray-400 dark:text-gray-500">
            Only what changed — trailing {doc?.windows?.currentDays ?? 7}d against the prior{" "}
            {doc?.windows?.baselineDays ?? 28}d
            {doc?.generatedAt && (
              <span> · generated {new Date(doc.generatedAt).toLocaleString()}</span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => olderDate && setDate(olderDate)}
            disabled={!olderDate}
            title={olderDate ? `Back to ${olderDate}` : "No earlier report"}
            className="p-2 rounded-lg border border-gray-200 dark:border-dark-border text-gray-500 hover:text-brand-text dark:hover:text-dark-text disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <select
            value={date ?? ""}
            onChange={(e) => setDate(e.target.value)}
            disabled={!dates.length}
            className="rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card px-3 py-2 text-sm text-brand-text dark:text-dark-text disabled:opacity-40"
          >
            {!dates.length && <option value="">No reports yet</option>}
            {dates.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>

          <button
            type="button"
            onClick={() => newerDate && setDate(newerDate)}
            disabled={!newerDate}
            title={newerDate ? `Forward to ${newerDate}` : "Already on the newest report"}
            className="p-2 rounded-lg border border-gray-200 dark:border-dark-border text-gray-500 hover:text-brand-text dark:hover:text-dark-text disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => date && void load(date)}
            disabled={loading || !date}
            title="Refresh"
            className="p-2 rounded-lg border border-gray-200 dark:border-dark-border text-gray-500 hover:text-brand-text dark:hover:text-dark-text disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/20 p-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary" />
        </div>
      )}

      {!loading && !error && !dates.length && (
        <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card p-6">
          <h3 className="text-base font-semibold text-brand-text dark:text-dark-text">
            No reports yet
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            The nightly job hasn&rsquo;t written a report. Run it manually with{" "}
            <code className="rounded bg-gray-100 dark:bg-dark-border px-1 py-0.5 text-xs">
              node functions/scripts/ops/marketSignalPull.cjs
            </code>{" "}
            then the <code className="rounded bg-gray-100 dark:bg-dark-border px-1 py-0.5 text-xs">market-signal</code> skill.
          </p>
        </div>
      )}

      {!loading && !error && doc && (
        <>
          {/* Degraded sources — the report is incomplete, say so loudly */}
          {doc.degraded?.length > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-4">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="text-sm">
                  <p className="font-semibold text-amber-800 dark:text-amber-300">
                    Incomplete report — {doc.degraded.length} source(s) failed
                  </p>
                  <ul className="mt-1 list-disc pl-4 text-amber-700 dark:text-amber-400">
                    {doc.degraded.map((d, i) => <li key={i}>{d}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {grouped.length === 0 ? (
            <EmptyDayState checks={doc.checks ?? []} />
          ) : (
            grouped.map((g) => (
              <section key={g.detector} className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                  {DETECTOR_LABELS[g.detector]} · {g.items.length}
                </h2>
                {g.items.map((f) => <FindingCard key={f.id} finding={f} />)}
              </section>
            ))
          )}

          {/* Blind spots — what this report structurally cannot see */}
          {doc.blindSpots?.length > 0 && (
            <section>
              <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                <EyeOff className="w-3.5 h-3.5" /> Blind spots
              </h2>
              <ul className="mt-2 space-y-1">
                {doc.blindSpots.map((b, i) => (
                  <li key={i} className="text-sm text-gray-500 dark:text-gray-400">· {b}</li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
