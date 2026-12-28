/**
 * Simplified conversion funnel + Leads by Source bars.
 * Replaces the complex sankey-style flow diagram with a 4-stage
 * horizontal funnel (same as Dashboard) plus source breakdown bars.
 */
import { useState } from 'react';
import { ArrowDown, AlertTriangle, Users } from 'lucide-react';
import type { SimpleFunnelData } from '@/services/firestoreJourneyAnalytics';
import type { LeadsBySourceData } from '@/services/firestoreJourneyAnalytics';

interface Props {
  funnelData: SimpleFunnelData;
  sourceData: LeadsBySourceData;
  onStageClick?: (stageLabel: string) => void;
  isLoading?: boolean;
}

const STAGE_COLORS = [
  { bar: 'bg-blue-500', bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-600 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-800' },
  { bar: 'bg-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-900/20', text: 'text-indigo-600 dark:text-indigo-400', border: 'border-indigo-200 dark:border-indigo-800' },
  { bar: 'bg-purple-500', bg: 'bg-purple-50 dark:bg-purple-900/20', text: 'text-purple-600 dark:text-purple-400', border: 'border-purple-200 dark:border-purple-800' },
  { bar: 'bg-green-500', bg: 'bg-green-50 dark:bg-green-900/20', text: 'text-green-600 dark:text-green-400', border: 'border-green-200 dark:border-green-800' },
];

const SOURCE_COLORS = [
  'bg-blue-500', 'bg-purple-500', 'bg-amber-500', 'bg-green-500',
  'bg-rose-500', 'bg-cyan-500', 'bg-orange-500', 'bg-slate-500',
];

function SkeletonFunnel() {
  return (
    <div className="space-y-4 animate-pulse">
      {[1, 2, 3, 4].map(i => (
        <div key={i} className="flex items-center gap-4">
          <div className="w-24 h-4 bg-gray-200 dark:bg-dark-border rounded" />
          <div className="flex-1 h-8 bg-gray-100 dark:bg-dark-border/60 rounded" style={{ width: `${100 - i * 20}%` }} />
        </div>
      ))}
    </div>
  );
}

export default function InteractiveStepMap({ funnelData, sourceData, onStageClick, isLoading }: Props) {
  const [hoveredStage, setHoveredStage] = useState<string | null>(null);

  if (isLoading) return <SkeletonFunnel />;

  const { stages, biggestDropoff, topLostReason, directEnrollments } = funnelData;
  const maxCount = stages.length > 0 ? Math.max(stages[0].count, 1) : 1;

  if (stages.length === 0 || stages[0].count === 0) {
    return (
      <div className="text-center py-12 text-gray-400 dark:text-gray-500">
        <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No lead data yet. Leads will appear as they are created.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Funnel */}
      <div className="space-y-1">
        {stages.map((stage, idx) => {
          const color = STAGE_COLORS[idx] || STAGE_COLORS[0];
          const barWidth = Math.max(8, (stage.count / maxCount) * 100);
          const isHovered = hoveredStage === stage.label;
          const prevStage = idx > 0 ? stages[idx - 1] : null;

          return (
            <div key={stage.label}>
              {/* Conversion rate between stages */}
              {prevStage && (
                <div className="flex items-center gap-2 py-1.5 pl-28">
                  <ArrowDown className="w-3 h-3 text-gray-300 dark:text-gray-600" />
                  <span className="text-[11px] font-medium text-gray-400 dark:text-gray-500 font-mono tabular-nums">
                    {stage.conversionFromPrev}%
                  </span>
                </div>
              )}

              {/* Stage bar */}
              <button
                onClick={() => onStageClick?.(stage.label)}
                onMouseEnter={() => setHoveredStage(stage.label)}
                onMouseLeave={() => setHoveredStage(null)}
                className={`w-full flex items-center gap-4 group transition-all duration-150
                  ${onStageClick ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span className={`w-24 text-right text-xs font-medium shrink-0 ${color.text}`}>
                  {stage.label}
                </span>
                <div className="flex-1 relative">
                  <div
                    className={`h-9 rounded-md transition-all duration-300 flex items-center px-3
                      ${color.bar} ${isHovered ? 'opacity-90 shadow-sm' : 'opacity-75'}`}
                    style={{ width: `${barWidth}%`, minWidth: '60px' }}
                  >
                    <span className="text-white text-sm font-bold font-mono tabular-nums">
                      {stage.count.toLocaleString()}
                    </span>
                  </div>
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* Drop-off callout + Lost reason */}
      {(biggestDropoff || topLostReason || directEnrollments > 0) && (
        <div className="flex flex-wrap items-start gap-3 text-xs">
          {biggestDropoff && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-amber-700 dark:text-amber-300">
                {biggestDropoff.dropPercent}% drop at {biggestDropoff.from} → {biggestDropoff.to}
              </span>
            </div>
          )}
          {topLostReason && (
            <div className="px-2.5 py-1.5 rounded-md bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30">
              <span className="text-red-600 dark:text-red-300">
                Top lost reason: &quot;{topLostReason.reason}&quot; ({topLostReason.count} leads)
              </span>
            </div>
          )}
          {directEnrollments > 0 && (
            <div className="px-2.5 py-1.5 rounded-md bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700">
              <span className="text-gray-600 dark:text-gray-300">
                + {directEnrollments} direct enrollment{directEnrollments !== 1 ? 's' : ''} (counter)
              </span>
            </div>
          )}
        </div>
      )}

      {/* Leads by Source */}
      {sourceData.sources.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
            Leads by Source
          </h4>
          <div className="space-y-2">
            {sourceData.sources.map((src, idx) => {
              const barColor = SOURCE_COLORS[idx % SOURCE_COLORS.length];
              const barWidth = Math.max(4, src.percent);
              return (
                <div key={src.key} className="flex items-center gap-3">
                  <span className="w-36 text-xs text-gray-600 dark:text-gray-300 truncate shrink-0 text-right">
                    {src.label}
                  </span>
                  <div className="flex-1 relative h-5">
                    <div
                      className={`h-full rounded ${barColor} opacity-70`}
                      style={{ width: `${barWidth}%`, minWidth: '16px' }}
                    />
                  </div>
                  <span className="text-xs font-mono tabular-nums text-gray-500 dark:text-gray-400 w-16 text-right shrink-0">
                    {src.count} ({src.percent}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
