/**
 * One market-signal finding: what changed, the receipts, and the decision it affects.
 * Receipts are rendered by ReceiptList; identity is never shown, only deep links.
 */
import { Link } from "react-router-dom";
import { AlertTriangle, Eye, Repeat } from "lucide-react";
import type { MarketSignalFinding } from "@/types/marketSignal";
import ReceiptList from "./ReceiptList";
import ConfidenceChip from "./ConfidenceChip";

interface Props {
  finding: MarketSignalFinding;
}

const SEVERITY_STYLES: Record<string, string> = {
  act: "border-amber-300 dark:border-amber-700/60 bg-amber-50/60 dark:bg-amber-900/10",
  watch: "border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card",
};

export default function FindingCard({ finding }: Props) {
  const isAct = finding.severity === "act";

  return (
    <article className={`rounded-xl border p-5 ${SEVERITY_STYLES[finding.severity] ?? SEVERITY_STYLES.watch}`}>
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 shrink-0 ${isAct ? "text-amber-600 dark:text-amber-400" : "text-gray-400 dark:text-gray-500"}`}
          title={isAct ? "Act on this" : "Worth watching"}
        >
          {isAct ? <AlertTriangle className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-brand-text dark:text-dark-text">
              {finding.pattern}
            </h3>
            {finding.status === "ongoing" && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-gray-100 dark:bg-dark-border px-2 py-0.5 text-xs text-gray-500 dark:text-gray-400"
                title={finding.ongoingSinceDate ? `First reported ${finding.ongoingSinceDate}` : undefined}
              >
                <Repeat className="w-3 h-3" />
                Ongoing{finding.ongoingSinceDate ? ` since ${finding.ongoingSinceDate}` : ""}
              </span>
            )}
            <ConfidenceChip confidence={finding.confidence} basis={finding.basis} />
          </div>

          <ReceiptList receipts={finding.receipts} />

          <div className="mt-4 rounded-lg bg-gray-50 dark:bg-dark-bg/60 px-3 py-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
              So what
            </span>
            <p className="mt-1 text-sm text-brand-text dark:text-dark-text">{finding.soWhat}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Small helper so pages can link out consistently. Exported for reuse. */
export function RefLink({ href, exact, label }: { href: string; exact: boolean; label: string }) {
  return (
    <Link
      to={href}
      className="text-brand-primary hover:underline"
      title={exact ? "Open this record" : "No detail page for this type — opens the list"}
    >
      {label}
      {!exact && " ↗"}
    </Link>
  );
}
