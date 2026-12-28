/** Ontraport-style score cell: `rounded (percentile%)`. */
export default function ScoreCell({
  score,
  percentile,
}: {
  score: number;
  percentile: number;
}) {
  return (
    <span className="tabular-nums">
      {Math.round(score)}{" "}
      <span className="text-[var(--on-text-muted)]">({percentile}%)</span>
    </span>
  );
}
