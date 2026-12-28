import { User, Building2 } from "lucide-react";
import type { AgentStat } from "@/types/dialpad";
import { fmtDuration } from "./format";

interface Props {
  agents: AgentStat[];
}

/** Per-agent (and per-office line) call stats. Offices/IVR lines are flagged so
 *  they're not mistaken for individual reps. */
export default function AgentLeaderboard({ agents }: Props) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100 dark:border-dark-border">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Team performance</h3>
      </div>
      {agents.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-gray-400">No call activity in this range</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-dark-border">
                <th className="text-left font-semibold px-4 py-2">Agent</th>
                <th className="text-right font-semibold px-3 py-2">Calls</th>
                <th className="text-right font-semibold px-3 py-2">In</th>
                <th className="text-right font-semibold px-3 py-2">Out</th>
                <th className="text-right font-semibold px-3 py-2 text-emerald-600 dark:text-emerald-400">Answered</th>
                <th className="text-right font-semibold px-3 py-2 text-rose-600 dark:text-rose-400">Missed</th>
                <th className="text-right font-semibold px-3 py-2 text-amber-600 dark:text-amber-400">VM</th>
                <th className="text-right font-semibold px-4 py-2">Talk time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-dark-border/60">
              {agents.map((a) => {
                const isOffice = a.type === "office";
                return (
                  <tr key={a.id} className="hover:bg-gray-50 dark:hover:bg-dark-bgTertiary">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className={`flex items-center justify-center w-7 h-7 rounded-full ${isOffice ? "bg-sky-100 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300" : "bg-brand-primary/10 text-brand-primary"}`}>
                          {isOffice ? <Building2 className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900 dark:text-white truncate">{a.name}</div>
                          {isOffice && <div className="text-[10px] uppercase tracking-wide text-gray-400">office / IVR line</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-gray-900 dark:text-white">{a.total}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-gray-500 dark:text-gray-400">{a.inbound}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-gray-500 dark:text-gray-400">{a.outbound}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-600 dark:text-emerald-400">{a.answered}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-600 dark:text-rose-400">{a.missed}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-amber-600 dark:text-amber-400">{a.voicemail}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-300">{fmtDuration(a.talkSec)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
