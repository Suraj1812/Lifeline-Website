/**
 * A quiet day is a real result, not a failure. This lists every check that ran so
 * "nothing moved" looks deliberate rather than broken.
 */
import { CheckCircle2, XCircle } from "lucide-react";
import type { SignalCheck } from "@/types/marketSignal";
import { DETECTOR_LABELS } from "@/types/marketSignal";

export default function EmptyDayState({ checks }: { checks: SignalCheck[] }) {
  const grouped = checks.reduce<Record<string, SignalCheck[]>>((acc, c) => {
    (acc[c.detector] = acc[c.detector] || []).push(c);
    return acc;
  }, {});

  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card p-6">
      <h3 className="text-base font-semibold text-brand-text dark:text-dark-text">
        Nothing moved enough to report
      </h3>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Every check below ran and came back inside its normal range. This is the expected
        result on most days at Lifeline&rsquo;s volume.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(grouped).map(([detector, list]) => (
          <div key={detector}>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
              {DETECTOR_LABELS[detector as keyof typeof DETECTOR_LABELS] ?? detector}
            </h4>
            <ul className="mt-2 space-y-1">
              {list.map((c, i) => (
                <li key={i} className="flex items-start gap-1.5 text-sm">
                  {c.ok ? (
                    <CheckCircle2 className="mt-0.5 w-3.5 h-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="mt-0.5 w-3.5 h-3.5 shrink-0 text-rose-500" />
                  )}
                  <span className={c.ok ? "text-gray-600 dark:text-gray-300" : "text-rose-600 dark:text-rose-400"}>
                    {c.label}
                    {typeof c.examined === "number" && (
                      <span className="text-gray-400 dark:text-gray-500"> · {c.examined.toLocaleString()}</span>
                    )}
                    {c.error && <span className="block text-xs">{c.error}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
