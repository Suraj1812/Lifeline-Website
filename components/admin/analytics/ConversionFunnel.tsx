/**
 * Custom horizontal bar conversion funnel built with divs (not Recharts).
 * Shows progressive stage-to-stage drop-off rates.
 */

interface FunnelStage {
  stage: string;
  label: string;
  count: number;
  rate: number;
}

interface Props {
  stages: FunnelStage[];
}

// Progressive color palette from muted to vivid
const STAGE_COLORS = [
  'bg-slate-300 dark:bg-slate-600',
  'bg-slate-400 dark:bg-slate-500',
  'bg-blue-400 dark:bg-blue-500',
  'bg-blue-500 dark:bg-blue-400',
  'bg-green-500 dark:bg-green-400',
];

export default function ConversionFunnel({ stages }: Props) {
  if (stages.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-gray-400 dark:text-gray-500 text-sm">
        No data for selected period
      </div>
    );
  }

  const maxCount = Math.max(...stages.map((s) => s.count), 1);

  return (
    <div className="space-y-3">
      {stages.map((stage, index) => {
        const barWidth = (stage.count / maxCount) * 100;
        const colorClass = STAGE_COLORS[Math.min(index, STAGE_COLORS.length - 1)];
        const nextStageRate = index < stages.length - 1 ? stages[index + 1].rate : null;

        return (
          <div key={stage.stage}>
            <div className="flex items-center gap-4">
              {/* Label */}
              <div className="w-36 flex-shrink-0 text-sm text-gray-600 dark:text-gray-400 truncate">
                {stage.label}
              </div>

              {/* Bar */}
              <div className="flex-1 h-8 bg-gray-100 dark:bg-dark-bg rounded-md overflow-hidden relative">
                <div
                  className={`h-full ${colorClass} rounded-md transition-all duration-500`}
                  style={{ width: `${Math.max(barWidth, 2)}%` }}
                />
              </div>

              {/* Count + rate */}
              <div className="w-24 flex-shrink-0 text-right">
                <span className="font-mono tabular-nums text-sm font-medium text-gray-900 dark:text-white">
                  {stage.count.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Stage-to-stage drop-off rate */}
            {nextStageRate !== null && (
              <div className="ml-36 pl-4 mt-1 mb-1">
                <span className="text-xs text-gray-400 dark:text-gray-500 font-mono tabular-nums">
                  &rarr; {(nextStageRate * 100).toFixed(1)}%
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
