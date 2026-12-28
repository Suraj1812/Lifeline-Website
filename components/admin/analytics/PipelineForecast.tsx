/**
 * Forward-looking revenue prediction based on pipeline stage data.
 * Shows 30-day forecast with per-stage breakdown and highest ROI action.
 */
import { Key, TrendingUp, Target } from 'lucide-react';
import AnalyticsCard from '@/components/admin/analytics/AnalyticsCard';
import type { PipelineForecastData } from '@/services/firestoreJourneyAnalytics';

interface Props {
  data: PipelineForecastData;
}

function formatMoney(value: number): string {
  return `$${value.toLocaleString()}`;
}

function formatPercent(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

export default function PipelineForecast({ data }: Props) {
  const maxExpectedRevenue = Math.max(
    ...data.stageBreakdown.map((s) => s.expectedRevenue),
    1
  );

  return (
    <AnalyticsCard title="Revenue Pipeline Forecast" helpKey="pipelineForecast">
      {!data.hasEnoughData ? (
        <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-dark-bg rounded-lg">
          <Target className="w-5 h-5 text-gray-400 dark:text-gray-500 flex-shrink-0" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Not enough data for forecast. Need at least 10 historical conversions
            for accurate predictions.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Total forecast */}
          <div className="flex items-center gap-3">
            <TrendingUp className="w-6 h-6 text-indigo-500" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                30-Day Revenue Forecast
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white font-mono tabular-nums">
                {formatMoney(data.totalForecast)}
              </p>
            </div>
          </div>

          {/* Stage breakdown */}
          <div className="space-y-3">
            {data.stageBreakdown.map((stage) => {
              const barWidth = (stage.expectedRevenue / maxExpectedRevenue) * 100;

              return (
                <div
                  key={stage.stage}
                  className="border-b border-gray-100 dark:border-dark-border pb-3 last:border-0 last:pb-0"
                >
                  {/* Row: label details + expected revenue */}
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      <span className="font-mono tabular-nums font-medium text-gray-900 dark:text-white">
                        {stage.leadCount}
                      </span>{' '}
                      {stage.label} leads{' '}
                      <span className="text-gray-400 dark:text-gray-500">
                        &times; {formatPercent(stage.historicalConvRate)} conv &times;{' '}
                        {formatMoney(stage.avgValue)} avg
                      </span>
                    </div>
                    <div className="flex-shrink-0 ml-4 font-mono tabular-nums text-sm font-medium text-gray-900 dark:text-white">
                      {formatMoney(stage.expectedRevenue)}
                    </div>
                  </div>

                  {/* Bar */}
                  <div className="h-3 bg-gray-100 dark:bg-dark-bg rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(barWidth, 2)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Highest ROI action callout */}
          {data.highestROIAction && (
            <div className="flex items-start gap-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg p-3">
              <Key className="w-5 h-5 text-indigo-600 dark:text-indigo-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <span className="font-medium text-indigo-900 dark:text-indigo-300">
                  Highest ROI action:
                </span>{' '}
                <span className="text-indigo-700 dark:text-indigo-400">
                  Follow up with{' '}
                  {data.stageBreakdown.find(
                    (s) => s.stage === data.highestROIAction!.stage
                  )?.leadCount ?? '?'}{' '}
                  {data.highestROIAction.label.toLowerCase()} leads &mdash;{' '}
                  <span className="font-mono tabular-nums font-medium">
                    {formatMoney(data.highestROIAction.valuePerConversion)}
                  </span>{' '}
                  per conversion
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </AnalyticsCard>
  );
}
