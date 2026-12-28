/**
 * 5-stage horizontal pipeline showing lead progression
 * with drop-off highlights and lost-reason callouts.
 */
import { AlertTriangle, ArrowRight, TrendingDown, Users } from 'lucide-react';
import AnalyticsCard from '@/components/admin/analytics/AnalyticsCard';

export interface SimpleFunnelStage {
  label: string;
  count: number;
  conversionFromPrev: number;
}

export interface SimpleFunnelData {
  stages: SimpleFunnelStage[];
  biggestDropoff: { from: string; to: string; dropPercent: number } | null;
  topLostReason: { reason: string; count: number } | null;
  directEnrollments: number;
}

interface Props {
  data: SimpleFunnelData;
  onNavigateToDeepDive?: () => void;
}

/**
 * Interpolate bar color from blue-500 (first stage) to green-500 (last stage).
 * Returns Tailwind-compatible gradient classes per stage index.
 */
const STAGE_GRADIENT: Record<number, string> = {
  0: 'from-blue-500 to-blue-400',
  1: 'from-blue-400 to-cyan-400',
  2: 'from-cyan-400 to-teal-400',
  3: 'from-teal-400 to-emerald-400',
  4: 'from-emerald-400 to-green-500',
};

function getBarGradient(index: number): string {
  return STAGE_GRADIENT[index] ?? STAGE_GRADIENT[4];
}

export default function SimpleFunnel({ data, onNavigateToDeepDive }: Props) {
  const { stages, biggestDropoff, topLostReason, directEnrollments } = data;

  const isEmpty =
    stages.length === 0 || stages.every((s) => s.count === 0);

  const headerAction = onNavigateToDeepDive ? (
    <button
      onClick={onNavigateToDeepDive}
      className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
    >
      See details
      <ArrowRight className="w-3 h-3" />
    </button>
  ) : undefined;

  return (
    <AnalyticsCard
      title="Program Pipeline"
      helpKey="simpleFunnel"
      action={headerAction}
    >
      {isEmpty ? (
        <div className="flex flex-col items-center justify-center h-48 text-gray-400 dark:text-gray-500 text-sm gap-2">
          <Users className="w-8 h-8 opacity-50" />
          No leads in this period
        </div>
      ) : (
        <div className="space-y-1">
          {/* Funnel bars */}
          <FunnelBars stages={stages} />

          {/* Biggest drop-off callout */}
          {biggestDropoff && biggestDropoff.dropPercent > 0 && (
            <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-900/15 border border-amber-200 dark:border-amber-800/40 px-3 py-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <span className="text-sm text-amber-800 dark:text-amber-300">
                <span className="font-medium font-mono tabular-nums">
                  {biggestDropoff.dropPercent}%
                </span>{' '}
                drop at{' '}
                <span className="font-medium">{biggestDropoff.from}</span>
                {' '}&rarr;{' '}
                <span className="font-medium">{biggestDropoff.to}</span>
              </span>
            </div>
          )}

          {/* Top lost reason */}
          {topLostReason && (
            <button
              onClick={onNavigateToDeepDive}
              className="mt-2 w-full flex items-start gap-2 rounded-lg bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-dark-bgSecondary transition-colors group"
            >
              <TrendingDown className="w-4 h-4 text-gray-400 dark:text-gray-500 flex-shrink-0 mt-0.5" />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Top lost reason:{' '}
                <span className="font-medium text-gray-800 dark:text-gray-200">
                  &ldquo;{topLostReason.reason}&rdquo;
                </span>{' '}
                <span className="font-mono tabular-nums text-gray-500 dark:text-gray-500">
                  ({topLostReason.count} lead{topLostReason.count !== 1 ? 's' : ''})
                </span>
                <ArrowRight className="inline w-3 h-3 ml-1 opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
            </button>
          )}

          {/* Direct enrollments annotation */}
          {directEnrollments > 0 && (
            <p className="mt-3 text-xs text-gray-400 dark:text-gray-500">
              +{' '}
              <span className="font-mono tabular-nums font-medium">
                {directEnrollments}
              </span>{' '}
              manual enrollment{directEnrollments !== 1 ? 's' : ''}{' '}
              <span className="text-gray-300 dark:text-gray-600">(no lead journey)</span>
            </p>
          )}
        </div>
      )}
    </AnalyticsCard>
  );
}

/* ─── Internal sub-components ──────────────────────────────────────────── */

function FunnelBars({ stages }: { stages: SimpleFunnelStage[] }) {
  const maxCount = Math.max(...stages.map((s) => s.count), 1);

  return (
    <div className="space-y-1">
      {stages.map((stage, index) => {
        const barWidth = (stage.count / maxCount) * 100;
        const gradient = getBarGradient(index);
        const isLast = index === stages.length - 1;

        return (
          <div key={stage.label}>
            {/* Stage row */}
            <div className="flex items-center gap-4">
              {/* Label */}
              <div className="w-28 flex-shrink-0 text-sm text-gray-600 dark:text-gray-400 truncate">
                {stage.label}
              </div>

              {/* Bar */}
              <div className="flex-1 h-7 bg-gray-100 dark:bg-dark-bg rounded-md overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r ${gradient} rounded-md transition-all duration-500`}
                  style={{ width: `${Math.max(barWidth, 3)}%` }}
                />
              </div>

              {/* Count */}
              <div className="w-16 flex-shrink-0 text-right">
                <span className="font-mono tabular-nums text-sm font-medium text-gray-900 dark:text-white">
                  {stage.count.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Conversion arrow between stages */}
            {!isLast && stages[index + 1] && (
              <div className="ml-28 pl-4 my-0.5 flex items-center gap-1">
                <span className="text-xs text-gray-400 dark:text-gray-500 font-mono tabular-nums">
                  &rarr; {stages[index + 1].conversionFromPrev}%
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
