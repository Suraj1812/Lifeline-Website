/** Confidence in a finding. `basis` explains why, on hover — sample size, source quality. */
import type { SignalConfidence } from "@/types/marketSignal";

const STYLES: Record<SignalConfidence, string> = {
  high: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400",
  medium: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400",
  low: "bg-gray-100 text-gray-500 dark:bg-dark-border dark:text-gray-400",
};

export default function ConfidenceChip({
  confidence,
  basis,
}: {
  confidence: SignalConfidence;
  basis?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[confidence]}`}
      title={basis || undefined}
    >
      {confidence} confidence
    </span>
  );
}
