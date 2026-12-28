/**
 * BehaviorCohortCards — 4 mutually-exclusive cohort buckets.
 * Sum must equal classifiable session total (asserted in service).
 */
import { XCircle, MousePointerClick, ClipboardEdit, Check, AlertTriangle } from "lucide-react";
import type { CohortCounts } from "@/types/lpTraffic";

interface Props {
  cohorts: CohortCounts | null;
  loading: boolean;
  sumMismatch: number; // for visible warning if non-zero
}

interface CardSpec {
  key: keyof Omit<CohortCounts, "total">;
  label: string;
  icon: typeof XCircle;
  tone: string;
  hint: string;
}

const cards: CardSpec[] = [
  { key: "bounced", label: "Bounced", icon: XCircle, tone: "rose", hint: "Single-event sessions — likely bad traffic" },
  { key: "engagedNoSubmit", label: "Engaged · no submit", icon: MousePointerClick, tone: "amber", hint: "Scrolled past 50% — retargeting candidate" },
  { key: "formStarterNoSubmit", label: "Form starter · no submit", icon: ClipboardEdit, tone: "violet", hint: "Highest intent — abandoned form, prime retargeting" },
  { key: "converted", label: "Converted", icon: Check, tone: "emerald", hint: "Form submitted — feeds the form-fill section" },
];

const toneClasses = (tone: string) => {
  switch (tone) {
    case "rose": return "border-rose-200 dark:border-rose-900/30 bg-rose-50/40 dark:bg-rose-900/10 text-rose-700 dark:text-rose-300";
    case "amber": return "border-amber-200 dark:border-amber-900/30 bg-amber-50/40 dark:bg-amber-900/10 text-amber-700 dark:text-amber-300";
    case "violet": return "border-violet-200 dark:border-violet-900/30 bg-violet-50/40 dark:bg-violet-900/10 text-violet-700 dark:text-violet-300";
    case "emerald": return "border-emerald-200 dark:border-emerald-900/30 bg-emerald-50/40 dark:bg-emerald-900/10 text-emerald-700 dark:text-emerald-300";
    default: return "border-gray-200 bg-white text-gray-700";
  }
};

export default function BehaviorCohortCards({ cohorts, loading, sumMismatch }: Props) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Behavior cohorts</h3>
        {cohorts && (
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            Sum: <span className="font-medium tabular-nums">{cohorts.total}</span> sessions
            {sumMismatch !== 0 && (
              <span className="ml-2 inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-3 h-3" /> sum mismatch: {sumMismatch}
              </span>
            )}
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          const count = cohorts ? cohorts[c.key] : 0;
          return (
            <div key={c.key} className={`rounded-xl border p-4 ${toneClasses(c.tone)}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide opacity-80">{c.label}</span>
                <Icon className="w-4 h-4 opacity-70" />
              </div>
              {loading ? (
                <div className="h-7 w-16 rounded bg-white/40 dark:bg-white/10 animate-pulse" />
              ) : (
                <div className="text-2xl font-semibold tabular-nums">{count}</div>
              )}
              <p className="text-[11px] mt-1 opacity-75 leading-tight">{c.hint}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
