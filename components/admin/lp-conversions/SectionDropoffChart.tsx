/**
 * SectionDropoffChart — horizontal funnel of LP engagement milestones.
 * Each step shows the absolute count + % of total LP loads.
 */
import type { SectionMilestone } from "@/types/lpTraffic";

interface Props {
  milestones: SectionMilestone[];
  loading: boolean;
}

export default function SectionDropoffChart({ milestones, loading }: Props) {
  if (loading) {
    return (
      <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-5">
        <div className="h-3 w-32 rounded bg-gray-200 dark:bg-gray-700 animate-pulse mb-4" />
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-6 rounded bg-gray-100 dark:bg-gray-800 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const total = milestones[0]?.count || 0;
  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Section drop-off</h3>
        <p className="text-[11px] text-gray-500 dark:text-gray-400">% of LP loads</p>
      </div>
      {total === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400 py-6 text-center">No traffic data in this window.</p>
      ) : (
        <ul className="space-y-2">
          {milestones.map((m, i) => {
            const widthPct = Math.max(2, m.pctOfLoaded); // floor to 2% so 0% bars are still visible
            const isFirst = i === 0;
            const isLast = i === milestones.length - 1;
            const dropFromPrev = i === 0 ? null : Math.max(0, (milestones[i - 1]?.pctOfLoaded || 0) - m.pctOfLoaded);
            return (
              <li key={m.key} className="">
                <div className="flex items-baseline justify-between text-xs mb-1">
                  <span className={`font-medium ${isFirst ? "text-brand-primary" : isLast ? "text-emerald-700 dark:text-emerald-300" : "text-gray-700 dark:text-gray-300"}`}>{m.label}</span>
                  <span className="text-gray-500 dark:text-gray-400 tabular-nums">
                    {m.count} <span className="text-gray-400 dark:text-gray-500">({m.pctOfLoaded.toFixed(1)}%)</span>
                    {dropFromPrev !== null && dropFromPrev > 0 && (
                      <span className="ml-2 text-rose-500 text-[10px]">−{dropFromPrev.toFixed(1)}pp</span>
                    )}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${isFirst ? "bg-brand-primary" : isLast ? "bg-emerald-500" : "bg-brand-primary/70"}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
