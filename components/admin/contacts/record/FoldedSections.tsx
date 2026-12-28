/**
 * The 7 folded rows (Aditya, 4 Nov 2026: all open in place). Each shows a one-line summary; its rows load when it
 * is opened (each open is audited on the server). A failed load says so with Retry — never an empty list.
 */
import { useState } from "react";
import { ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import type { FoldedRow, SectionName, SectionView } from "@/types/contactRecord";
import { contactRecordApi } from "@/services/contactRecordApi";
import { FOCUS, fmtDay } from "./format";

interface Props {
  leadId: string;
  rows: FoldedRow[];
}

function Section({ leadId, row }: { leadId: string; row: FoldedRow }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<SectionView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = async (name: SectionName) => {
    setLoading(true);
    setError(null);
    try {
      setView(await contactRecordApi.section(leadId, name));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not load this section.");
    } finally {
      setLoading(false);
    }
  };
  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !view && !loading) void load(row.name);
  };
  const panelId = `fold-${row.name}`;
  return (
    <div className="border-t border-[var(--on-border)] first:border-t-0">
      <button type="button" onClick={toggle} aria-expanded={open} aria-controls={panelId} className={`w-full flex items-center gap-2 py-2.5 text-left ${FOCUS}`}>
        {open ? <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" /> : <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
        <span className="text-sm font-medium">{row.title}</span>
        <span className="text-xs text-[var(--on-text-muted)] truncate">{row.summary}</span>
      </button>
      {open && (
        <div id={panelId} className="pb-3 pl-6">
          {loading && <div className="h-16 rounded bg-[var(--on-row-hover)] animate-pulse motion-reduce:animate-none" />}
          {error && (
            <div className="text-sm text-[var(--on-warning)]">
              Couldn&rsquo;t load this section.{" "}
              <button type="button" onClick={() => void load(row.name)} className={`inline-flex items-center gap-1 text-[var(--on-blue-strong)] hover:underline ${FOCUS}`}>
                <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
              </button>
            </div>
          )}
          {view && (
            <div className="space-y-3">
              {view.failures.length > 0 && <p className="text-xs text-[var(--on-warning)]">Some sources could not be read: {view.failures.join(", ")}.</p>}
              {view.groups.every((g) => g.rows.length === 0) && <p className="text-sm text-[var(--on-text-muted)]">Nothing recorded.</p>}
              {view.groups.filter((g) => g.rows.length).map((g, i) => (
                <div key={i}>
                  {g.heading && <h3 className="text-xs font-semibold text-[var(--on-text-muted)] mb-1">{g.heading}</h3>}
                  <ul className="space-y-1">
                    {g.rows.map((r, j) => (
                      <li key={j} className="text-sm">
                        {r.at && <span className="text-xs text-[var(--on-text-muted)] mr-2 whitespace-nowrap">{fmtDay(r.at)}</span>}
                        <span className="font-medium">{r.label}</span>
                        {r.value && <span className="break-words"> · {r.value}</span>}
                        {r.source && <span className="text-xs text-[var(--on-text-muted)]"> · {r.source}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {view.truncated && <p className="text-xs text-[var(--on-text-muted)]">Older rows are not shown.</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function FoldedSections({ leadId, rows }: Props) {
  return (
    <section aria-label="More about this person" className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] px-4 py-1">
      {rows.map((r) => (
        <Section key={r.name} leadId={leadId} row={r} />
      ))}
    </section>
  );
}
