import type { CPRow } from "@/types/opsStatus";
import type { Drill } from "./drill";
import { money } from "./opsFormat";

interface Props {
  rows: CPRow[];
  currency: string;
  onDrill: (d: Drill) => void;
}

export default function CPLeaderboardTable({ rows, currency, onDrill }: Props) {
  return (
    <div className="border border-gray-200 dark:border-dark-border rounded-xl bg-white dark:bg-dark-bgSecondary overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100 dark:border-dark-border">
        <h3 className="text-sm font-semibold text-brand-text dark:text-dark-text">Care Partner Leaderboard</h3>
        <p className="text-xs text-gray-400 dark:text-gray-500">Audited enrollments &amp; revenue attributed per Care Partner. Unattributed = "Direct/none".</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-gray-400 dark:text-gray-500 border-b border-gray-100 dark:border-dark-border">
              <th className="px-4 py-2 font-medium">Care Partner</th>
              <th className="px-3 py-2 font-medium text-right">KYH</th>
              <th className="px-3 py-2 font-medium text-right">DYH</th>
              <th className="px-3 py-2 font-medium text-right">TYH</th>
              <th className="px-3 py-2 font-medium text-right">SYH</th>
              <th className="px-3 py-2 font-medium text-right">Res.</th>
              <th className="px-3 py-2 font-medium text-right">Conv.</th>
              <th className="px-3 py-2 font-medium text-right">Digital Rev.</th>
              <th className="px-3 py-2 font-medium text-right">Residential Rev.</th>
              <th className="px-4 py-2 font-medium text-right">Total Rev.</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={10} className="px-4 py-6 text-center text-gray-400">No data.</td></tr>
            ) : (
              rows.map((r, i) => {
                const isDirect = r.cpId === null;
                return (
                  <tr
                    key={i}
                    onClick={() => onDrill({ title: `${r.cp} — Enrollments`, predicate: (e) => e.cpId === r.cpId })}
                    className={`border-b border-gray-50 dark:border-dark-border/50 cursor-pointer ${isDirect ? "bg-gray-50 dark:bg-dark-bg/40 hover:bg-gray-100 dark:hover:bg-dark-bg/60" : "hover:bg-gray-50 dark:hover:bg-dark-bg/30"}`}
                  >
                    <td className={`px-4 py-2 ${isDirect ? "text-gray-500 dark:text-gray-400 italic" : "font-medium text-brand-text dark:text-dark-text"}`}>{r.cp}</td>
                    <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-300">{r.kyh || "—"}</td>
                    <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-300">{r.dyh || "—"}</td>
                    <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-300">{r.tyh || "—"}</td>
                    <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-300">{r.syh || "—"}</td>
                    <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-300">{r.res || "—"}</td>
                    <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-300">{r.conversions || "—"}</td>
                    <td className="px-3 py-2 text-right font-medium text-emerald-600 dark:text-emerald-400">{r.digitalRevenue ? money(currency, r.digitalRevenue) : "—"}</td>
                    <td className="px-3 py-2 text-right text-amber-600 dark:text-amber-400">{r.residentialRevenue ? money(currency, r.residentialRevenue) : "—"}</td>
                    <td className="px-4 py-2 text-right font-semibold text-brand-text dark:text-dark-text">{r.revenue ? money(currency, r.revenue) : "—"}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
