/**
 * Receipts under a finding: metrics with their baseline, de-identified customer quotes
 * with a deep link to the record, and outside-market citations.
 */
import { Link } from "react-router-dom";
import { ExternalLink, Quote as QuoteIcon } from "lucide-react";
import type { SignalReceipt } from "@/types/marketSignal";
import { resolveRef } from "@/services/firestoreMarketSignal";

interface Props {
  receipts: SignalReceipt[];
}

function formatDelta(current: number, baseline: number): { text: string; tone: string } {
  if (baseline === 0) {
    return current === 0
      ? { text: "no change", tone: "text-gray-400 dark:text-gray-500" }
      : { text: "new", tone: "text-emerald-600 dark:text-emerald-400" };
  }
  const pct = ((current - baseline) / baseline) * 100;
  const tone =
    pct > 0 ? "text-emerald-600 dark:text-emerald-400" : pct < 0 ? "text-rose-600 dark:text-rose-400" : "text-gray-400";
  return { text: `${pct > 0 ? "+" : ""}${pct.toFixed(0)}%`, tone };
}

export default function ReceiptList({ receipts }: Props) {
  if (!receipts?.length) return null;

  return (
    <ul className="mt-3 space-y-2">
      {receipts.map((r, i) => {
        if (r.kind === "metric") {
          const d = formatDelta(r.current, r.baseline);
          return (
            <li key={i} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
              <span className="text-gray-500 dark:text-gray-400">{r.label}</span>
              <span className="font-semibold text-brand-text dark:text-dark-text tabular-nums">
                {r.currentDisplay ?? r.current.toLocaleString()}
              </span>
              <span className={`font-medium tabular-nums ${d.tone}`}>{d.text}</span>
              <span className="text-xs text-gray-400 dark:text-gray-500">
                vs {r.baselineDisplay ?? r.baseline.toLocaleString()} · {r.window}
              </span>
            </li>
          );
        }

        if (r.kind === "quote") {
          const target = resolveRef(r.ref);
          return (
            <li key={i} className="flex items-start gap-2 text-sm">
              <QuoteIcon className="mt-1 w-3.5 h-3.5 shrink-0 text-gray-300 dark:text-gray-600" />
              <span className="min-w-0">
                <span className="italic text-brand-text dark:text-dark-text">“{r.text}”</span>{" "}
                {target ? (
                  <Link
                    to={target.href}
                    className="text-xs text-brand-primary hover:underline whitespace-nowrap"
                    title={
                      target.exact
                        ? `Open this ${r.ref.kind}`
                        : `No detail page for ${r.ref.kind} — opens the list (id ${r.ref.id})`
                    }
                  >
                    {r.ref.kind} #{r.ref.id.slice(0, 6)}
                    {!target.exact && " ↗"}
                  </Link>
                ) : (
                  <span className="text-xs text-gray-400">{r.ref.kind}</span>
                )}
                {r.field && (
                  <span className="ml-1 text-xs text-gray-400 dark:text-gray-500">({r.field})</span>
                )}
              </span>
            </li>
          );
        }

        return (
          <li key={i} className="flex items-start gap-2 text-sm">
            <ExternalLink className="mt-1 w-3.5 h-3.5 shrink-0 text-gray-300 dark:text-gray-600" />
            <span className="min-w-0">
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-primary hover:underline break-words"
              >
                {r.title || r.url}
              </a>
              <span className="ml-1 text-xs text-gray-400 dark:text-gray-500">
                observed {r.observedAt}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
