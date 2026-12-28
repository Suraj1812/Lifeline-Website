/**
 * Horizontal bar chart showing average days per pipeline stage.
 * Bar color encodes health: green (<3d), yellow (3-7d), red (>7d).
 */
import type { StageDuration } from '@/services/firestoreJourneyAnalytics';

interface StageDurationChartProps {
  durations: StageDuration[];
}

function getBarColor(avgDays: number): { bg: string; text: string } {
  if (avgDays <= 3) return { bg: 'bg-emerald-500 dark:bg-emerald-400', text: 'text-emerald-700 dark:text-emerald-300' };
  if (avgDays <= 7) return { bg: 'bg-amber-400 dark:bg-amber-500', text: 'text-amber-700 dark:text-amber-300' };
  return { bg: 'bg-red-500 dark:bg-red-400', text: 'text-red-700 dark:text-red-300' };
}

function formatStageName(stage: string): string {
  return stage
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

export default function StageDurationChart({ durations }: StageDurationChartProps) {
  if (durations.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-gray-400 dark:text-gray-500">
        No stage data available
      </div>
    );
  }

  const maxDays = Math.max(...durations.map(d => d.avgDays), 1);

  return (
    <div className="space-y-3">
      {durations.map((d) => {
        const barWidth = (d.avgDays / maxDays) * 100;
        const { bg, text } = getBarColor(d.avgDays);

        return (
          <div key={d.stage} className="space-y-1">
            {/* Label row */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">
                {formatStageName(d.stage)}
              </span>
              <span className={`text-xs font-mono tabular-nums ${text}`}>
                avg {d.avgDays.toFixed(1)} days &middot; {d.currentCount} lead{d.currentCount !== 1 ? 's' : ''}
              </span>
            </div>

            {/* Bar */}
            <div className="h-5 bg-gray-100 dark:bg-dark-bg rounded overflow-hidden">
              <div
                className={`h-full ${bg} rounded transition-all duration-500`}
                style={{ width: `${Math.max(barWidth, 3)}%` }}
              />
            </div>
          </div>
        );
      })}

      {/* Legend */}
      <div className="flex items-center gap-4 pt-2 text-xs text-gray-400 dark:text-gray-500">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 dark:bg-emerald-400 inline-block" />
          &lt; 3 days
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 dark:bg-amber-500 inline-block" />
          3-7 days
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-red-500 dark:bg-red-400 inline-block" />
          &gt; 7 days
        </span>
      </div>
    </div>
  );
}
