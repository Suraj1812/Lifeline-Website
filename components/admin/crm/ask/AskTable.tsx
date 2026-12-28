/**
 * The answer table. Every cell comes from the server; the AI-written column is labelled as such.
 * Missing values read "Not recorded"; flagged values (high/low BP, earlier stay) are marked in words and colour.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, Sparkles } from "lucide-react";
import type { AskTable as AskTableData, CellValue } from "@/types/ask";

interface Props {
  table: AskTableData;
}

const FLAG_CLASS: Record<NonNullable<CellValue["flag"]>, string> = {
  high: "text-red-700 dark:text-red-300 font-medium",
  low: "text-amber-700 dark:text-amber-300 font-medium",
  missing: "text-[var(--on-text-muted)] italic",
  "earlier-stay": "text-amber-700 dark:text-amber-300",
};

function sortValue(c: CellValue | undefined): string | number {
  if (!c || c.flag === "missing" || c.text === "—") return "";
  const n = Number(c.text.replace(/[$,]/g, "").split(" ")[0]);
  return Number.isFinite(n) && /^[-+$\d]/.test(c.text) ? n : c.text.toLowerCase();
}

export default function AskTable({ table }: Props) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const rows = useMemo(() => {
    if (!sort) return table.rows;
    return [...table.rows].sort((a, b) => {
      const va = sortValue(a.cells[sort.key]);
      const vb = sortValue(b.cells[sort.key]);
      if (va === "" && vb !== "") return 1;
      if (vb === "" && va !== "") return -1;
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * sort.dir;
      return String(va).localeCompare(String(vb)) * sort.dir;
    });
  }, [table.rows, sort]);

  const toggle = (key: string) =>
    setSort((s) => (s?.key === key ? (s.dir === 1 ? { key, dir: -1 } : null) : { key, dir: 1 }));

  return (
    // Scrolls inside its own box (both ways) so the sideways scrollbar stays on screen for long, wide tables.
    <div className="overflow-auto max-h-[70vh] rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)]">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--on-border)]">
            {table.columns.map((c) => (
              <th key={c.key} scope="col" className="sticky top-0 z-10 bg-[var(--on-surface)] shadow-[inset_0_-1px_0_var(--on-border)] px-3 py-2 text-left align-bottom font-semibold text-[var(--on-header-text)] whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggle(c.key)}
                  className="inline-flex items-center gap-1 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--on-blue)]"
                  aria-label={`Sort by ${c.label}`}
                >
                  {c.isAi && <Sparkles className="w-3.5 h-3.5 text-[var(--on-blue)]" aria-hidden="true" />}
                  <span>{c.label}</span>
                  {sort?.key === c.key && (sort.dir === 1 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.personId} className="border-b last:border-b-0 border-[var(--on-border)] hover:bg-[var(--on-row-hover)] align-top">
              {table.columns.map((c) => {
                const cell = r.cells[c.key];
                if (c.key === "name" && r.leadId) {
                  return (
                    <td key={c.key} className="px-3 py-2 whitespace-nowrap">
                      <Link to={`/admin/crm/contacts/${r.leadId}`} className="text-[var(--on-blue-strong)] hover:underline font-medium">
                        {cell?.text ?? "—"}
                      </Link>
                    </td>
                  );
                }
                return (
                  <td key={c.key} className={`px-3 py-2 ${c.isAi ? "min-w-[16rem] bg-[var(--on-blue-soft)]/40" : "min-w-[7rem]"}`}>
                    <span className={cell?.flag ? FLAG_CLASS[cell.flag] : "text-[var(--on-text)]"}>{cell?.text ?? "—"}</span>
                    {cell?.from && <span className="block text-xs text-[var(--on-text-muted)] mt-0.5">{cell.from}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
