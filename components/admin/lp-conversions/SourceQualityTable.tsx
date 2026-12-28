/**
 * SourceQualityTable — per-utm-source breakdown of traffic quality.
 * Red/amber/green dot on bounce % so bad sources jump out.
 */
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { SourceQualityRow } from "@/types/lpTraffic";

interface Props {
  rows: SourceQualityRow[];
  loading: boolean;
}

type SortKey = "key" | "sessions" | "bouncePct" | "scroll90Pct" | "formStartPct" | "formFillPct";
type SortDir = "asc" | "desc";

function bounceDot(pct: number): string {
  if (pct < 40) return "bg-emerald-500";
  if (pct < 60) return "bg-amber-500";
  return "bg-rose-500";
}

export default function SourceQualityTable({ rows, loading }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>("sessions");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const sorted = useMemo(() => {
    const r = [...rows];
    r.sort((a, b) => {
      const getVal = (row: SourceQualityRow): number | string => {
        switch (sortKey) {
          case "key": return row.key;
          case "sessions": return row.sessions;
          case "bouncePct": return row.bouncePct;
          case "scroll90Pct": return row.scroll90Pct;
          case "formStartPct": return row.formStartPct;
          case "formFillPct": return row.formFillPct;
        }
      };
      const va = getVal(a); const vb = getVal(b);
      if (typeof va === "string" && typeof vb === "string") {
        return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return sortDir === "asc" ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
    return r;
  }, [rows, sortKey, sortDir]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(k); setSortDir("desc"); }
  };

  const Th = ({ id, children, align = "left" }: { id: SortKey; children: ReactNode; align?: "left" | "right" }) => {
    const Icon = sortDir === "asc" ? ArrowUp : ArrowDown;
    return (
      <th className={`px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 ${align === "right" ? "text-right" : "text-left"}`}>
        <button type="button" onClick={() => toggleSort(id)} className={`inline-flex items-center gap-1 hover:text-gray-700 dark:hover:text-gray-200 transition ${align === "right" ? "flex-row-reverse" : ""}`}>
          {children}
          {sortKey === id && <Icon className="w-3 h-3" />}
        </button>
      </th>
    );
  };

  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary">
      <div className="px-5 py-3 border-b border-gray-200 dark:border-dark-border flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Source quality</h3>
        <p className="text-[11px] text-gray-500 dark:text-gray-400">
          Bounce dot: <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mx-0.5" />&lt;40 · <span className="inline-block w-2 h-2 rounded-full bg-amber-500 mx-0.5" />40-60 · <span className="inline-block w-2 h-2 rounded-full bg-rose-500 mx-0.5" />&gt;60
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-dark-border">
              <Th id="key">Source</Th>
              <Th id="sessions" align="right">Sessions</Th>
              <Th id="bouncePct" align="right">Bounce</Th>
              <Th id="scroll90Pct" align="right">Scroll 90%</Th>
              <Th id="formStartPct" align="right">Form start</Th>
              <Th id="formFillPct" align="right">Form fill</Th>
            </tr>
          </thead>
          <tbody>
            {loading && [0, 1, 2, 3].map((i) => (
              <tr key={i} className="border-b border-gray-100 dark:border-dark-border/40">
                {Array.from({ length: 6 }).map((_, j) => (
                  <td key={j} className="px-3 py-3"><div className="h-3 w-16 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" /></td>
                ))}
              </tr>
            ))}
            {!loading && sorted.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-8 text-center text-sm text-gray-500 dark:text-gray-400">No traffic data in this window.</td></tr>
            )}
            {!loading && sorted.map((r) => (
              <tr key={r.key} className="border-b border-gray-100 dark:border-dark-border/40 hover:bg-gray-50 dark:hover:bg-gray-800/40">
                <td className="px-3 py-2.5 text-gray-900 dark:text-white max-w-[240px] truncate" title={r.key}>{r.key}</td>
                <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white tabular-nums">{r.sessions}</td>
                <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white tabular-nums">
                  <span className={`inline-block w-2 h-2 rounded-full mr-1.5 ${bounceDot(r.bouncePct)}`} />
                  {r.bouncePct.toFixed(1)}%
                </td>
                <td className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-300 tabular-nums">{r.scroll90Pct.toFixed(1)}%</td>
                <td className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-300 tabular-nums">{r.formStartPct.toFixed(1)}%</td>
                <td className="px-3 py-2.5 text-right text-gray-900 dark:text-white tabular-nums">{r.formFillPct.toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
