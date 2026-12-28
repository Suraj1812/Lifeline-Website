/**
 * BreakdownTable — generic table used 3× on /admin/lp-conversions:
 *   By Campaign Source · By LP Slug · By Agent
 *
 * Each row: key | form fills | calls | %→call | enrolled | %enrolled | revenue.
 */
import { useState, useMemo, useCallback } from "react";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { BreakdownRow } from "@/types/lpConversions";

interface Props {
  title: string;
  rows: BreakdownRow[];
  emptyLabel?: string;
  loading: boolean;
  /** Optional label for the key column (default: "Key"). */
  keyLabel?: string;
  /** When provided, renders Visits + Conv% columns sourced from session data.
   *  Map key matches BreakdownRow.key. Pass null to omit (used for By Agent). */
  visitsByKey?: Record<string, number>;
}

type SortKey = "key" | "visits" | "convPct" | "formFills" | "callsDone" | "pctReachedByCall" | "enrolled" | "pctEnrolled" | "revenueTotal";
type SortDir = "asc" | "desc";

function revenueTotal(row: BreakdownRow): number {
  return row.revenue.reduce((s, r) => s + r.amount, 0);
}

function fmtRevenue(items: BreakdownRow["revenue"]): string {
  if (items.length === 0) return "—";
  return items
    .map((r) => {
      const sym = r.currency === "USD" ? "$" : r.currency === "INR" ? "₹" : "";
      const num = r.amount >= 1000 ? `${(r.amount / 1000).toFixed(1)}K` : r.amount.toFixed(0);
      return `${sym}${num}${sym ? "" : ` ${r.currency}`}`;
    })
    .join(" + ");
}

export default function BreakdownTable({ title, rows, emptyLabel, loading, keyLabel = "Key", visitsByKey }: Props) {
  const showVisits = !!visitsByKey;
  const [sortKey, setSortKey] = useState<SortKey>("formFills");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const visitsFor = useCallback(
    (key: string): number => (visitsByKey?.[key] ?? 0),
    [visitsByKey],
  );
  const convPctFor = useCallback(
    (row: BreakdownRow): number | null => {
      const v = visitsFor(row.key);
      if (!showVisits || v <= 0) return null;
      return Math.round((row.formFills / v) * 1000) / 10;
    },
    [visitsFor, showVisits],
  );

  const sorted = useMemo(() => {
    const r = [...rows];
    r.sort((a, b) => {
      const getVal = (row: BreakdownRow): number | string => {
        switch (sortKey) {
          case "key":
            return row.key;
          case "visits":
            return visitsFor(row.key);
          case "convPct":
            return convPctFor(row) ?? -1;
          case "formFills":
            return row.formFills;
          case "callsDone":
            return row.callsDone;
          case "pctReachedByCall":
            return row.pctReachedByCall;
          case "enrolled":
            return row.enrolled;
          case "pctEnrolled":
            return row.pctEnrolled;
          case "revenueTotal":
            return revenueTotal(row);
        }
      };
      const va = getVal(a);
      const vb = getVal(b);
      if (typeof va === "string" && typeof vb === "string") {
        return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      const na = Number(va);
      const nb = Number(vb);
      return sortDir === "asc" ? na - nb : nb - na;
    });
    return r;
  }, [rows, sortKey, sortDir, visitsFor, convPctFor]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(k);
      setSortDir("desc");
    }
  };

  const Th = ({ id, children, align = "left" }: { id: SortKey; children: ReactNode; align?: "left" | "right" }) => {
    const Icon = sortDir === "asc" ? ArrowUp : ArrowDown;
    return (
      <th className={`px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 ${align === "right" ? "text-right" : "text-left"}`}>
        <button
          type="button"
          onClick={() => toggleSort(id)}
          className={`inline-flex items-center gap-1 hover:text-gray-700 dark:hover:text-gray-200 transition ${align === "right" ? "flex-row-reverse" : ""}`}
        >
          {children}
          {sortKey === id && <Icon className="w-3 h-3" />}
        </button>
      </th>
    );
  };

  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary">
      <div className="px-5 py-3 border-b border-gray-200 dark:border-dark-border">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-dark-border">
              <Th id="key">{keyLabel}</Th>
              {showVisits && <Th id="visits" align="right">Visits</Th>}
              <Th id="formFills" align="right">Fills</Th>
              {showVisits && <Th id="convPct" align="right">Conv %</Th>}
              <Th id="callsDone" align="right">Calls</Th>
              <Th id="pctReachedByCall" align="right">% Call</Th>
              <Th id="enrolled" align="right">Enrolled</Th>
              <Th id="pctEnrolled" align="right">% Enr.</Th>
              <Th id="revenueTotal" align="right">Revenue</Th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <>
                {[0, 1, 2, 3, 4].map((i) => (
                  <tr key={i} className="border-b border-gray-100 dark:border-dark-border/40">
                    {Array.from({ length: showVisits ? 9 : 7 }).map((_, j) => (
                      <td key={j} className="px-3 py-3">
                        <div className="h-3 w-16 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))}
              </>
            )}
            {!loading && sorted.length === 0 && (
              <tr>
                <td colSpan={showVisits ? 9 : 7} className="px-3 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                  {emptyLabel || "No data."}
                </td>
              </tr>
            )}
            {!loading &&
              sorted.map((r) => {
                const visits = visitsFor(r.key);
                const conv = convPctFor(r);
                return (
                  <tr key={r.key} className="border-b border-gray-100 dark:border-dark-border/40 hover:bg-gray-50 dark:hover:bg-gray-800/40 transition">
                    <td className="px-3 py-2.5 text-gray-900 dark:text-white max-w-[260px] truncate" title={r.key}>
                      {r.key}
                    </td>
                    {showVisits && (
                      <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white tabular-nums">{visits}</td>
                    )}
                    <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white tabular-nums">{r.formFills}</td>
                    {showVisits && (
                      <td className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-300 tabular-nums">{conv === null ? "—" : `${conv}%`}</td>
                    )}
                    <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white tabular-nums">{r.callsDone}</td>
                    <td className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-300 tabular-nums">{r.pctReachedByCall}%</td>
                    <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white tabular-nums">{r.enrolled}</td>
                    <td className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-300 tabular-nums">{r.pctEnrolled}%</td>
                    <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white tabular-nums">{fmtRevenue(r.revenue)}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
