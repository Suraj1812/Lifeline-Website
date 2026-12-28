/**
 * Allergies · Medications, at the top of Quick view (Aditya, 4 Nov 2026 — the avocado incident started this page).
 * A listed allergy is red with its source; "Not recorded — ask" is amber; "None reported" names who said so.
 */
import { AlertTriangle } from "lucide-react";
import type { QuickFacts } from "@/types/contactRecord";
import { fmtDay } from "./format";

interface Props {
  allergies?: QuickFacts["allergies"];
  medications?: QuickFacts["medications"];
  loading: boolean;
}

function from(source: string, at?: string): string {
  return at ? `${source}, ${fmtDay(at)}` : source;
}

export default function AllergyRow({ allergies, medications, loading }: Props) {
  if (loading && !allergies) {
    return <div className="h-12 rounded bg-[var(--on-row-hover)] animate-pulse motion-reduce:animate-none" aria-label="Loading allergies" />;
  }
  if (!allergies) return null;
  return (
    <div className="rounded-md border border-[var(--on-border)] p-3 space-y-1.5">
      <div className="text-xs font-semibold text-[var(--on-text-muted)]">Allergies · Medications</div>
      {allergies.status === "listed" ? (
        <div className="flex flex-wrap gap-1.5">
          {allergies.items.map((a, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-sm font-medium text-[var(--on-danger)] bg-[var(--on-danger-soft)]" title={from(a.source, a.at)}>
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              {a.value}
              <span className="font-normal text-xs">· {from(a.source, a.at)}</span>
            </span>
          ))}
        </div>
      ) : allergies.status === "none-reported" ? (
        <div className="text-sm">
          None reported <span className="text-xs text-[var(--on-text-muted)]">· {allergies.noneReportedFrom.map((n) => from(n.source, n.at)).join("; ")}</span>
        </div>
      ) : (
        <div className="text-sm font-medium text-[var(--on-warning)]">Not recorded — ask</div>
      )}
      <div className="text-sm">
        <span className="text-[var(--on-text-muted)]">Medications: </span>
        {medications && medications.length ? medications.map((m) => m.value).join(", ") : <span className="text-[var(--on-text-muted)]">none recorded</span>}
      </div>
    </div>
  );
}
