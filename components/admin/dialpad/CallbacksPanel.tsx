import { PhoneForwarded, Star, ChevronRight } from "lucide-react";
import type { CallbackItem } from "@/types/dialpad";
import { fmtPhone, fmtAgo, OUTCOME_META } from "./format";

interface Props {
  callbacks: CallbackItem[];
  onOpenNumber: (externalNumber: string) => void;
}

/** The money view: inbound callers whose most recent call went unanswered and
 *  who have no follow-up yet. These are the people to call back. */
export default function CallbacksPanel({ callbacks, onOpenNumber }: Props) {
  return (
    <div className="rounded-xl border border-rose-200 dark:border-rose-900/40 bg-white dark:bg-dark-bgSecondary overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100 dark:border-dark-border bg-rose-50/60 dark:bg-rose-900/10">
        <PhoneForwarded className="w-4 h-4 text-rose-600" />
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Needs callback</h3>
        <span className="text-xs font-medium text-rose-600 dark:text-rose-400">{callbacks.length}</span>
        <span className="ml-auto text-[11px] text-gray-400">last contact was an unanswered inbound</span>
      </div>

      {callbacks.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-gray-400">All caught up — no pending callbacks 🎉</div>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-dark-border max-h-[360px] overflow-y-auto">
          {callbacks.map((c) => {
            const om = OUTCOME_META[c.lastOutcome];
            return (
              <li key={c.externalNumber}>
                <button
                  onClick={() => onOpenNumber(c.externalNumber)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-900 dark:text-white truncate">{fmtPhone(c.externalNumber)}</span>
                      {c.isLead && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">
                          <Star className="w-2.5 h-2.5" /> LEAD
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium ${om.chip}`}>{om.label}</span>
                      <span>{fmtAgo(c.lastCallAtMs)}</span>
                      {c.totalCalls > 1 && <span>· {c.totalCalls} calls ({c.unansweredCalls} unanswered)</span>}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
