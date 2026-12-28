/**
 * Journey summary cards — 4 lead-data-driven metrics
 * replacing the old flow-based insight cards.
 */
import { Users, Target, DollarSign, Clock, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { JourneySummaryData } from '@/services/firestoreJourneyAnalytics';

interface Props {
  summary: JourneySummaryData | null;
  isLoading?: boolean;
}

function SkeletonCard() {
  return (
    <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-4 animate-pulse">
      <div className="h-3 w-20 bg-gray-200 dark:bg-dark-border rounded mb-3" />
      <div className="h-6 w-24 bg-gray-200 dark:bg-dark-border rounded mb-2" />
      <div className="h-3 w-28 bg-gray-100 dark:bg-dark-border/60 rounded" />
    </div>
  );
}

function TrendBadge({ current, previous }: { current: number; previous: number }) {
  if (previous === 0 && current === 0) return null;
  const pct = previous === 0 ? (current > 0 ? 100 : 0) : Math.round(((current - previous) / previous) * 100);
  if (pct === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-gray-400 dark:text-gray-500">
        <Minus className="w-3 h-3" /> 0%
      </span>
    );
  }
  const isUp = pct > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-medium ${isUp ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
      {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {isUp ? '+' : ''}{pct}%
    </span>
  );
}

export default function JourneyInsightCards({ summary, isLoading }: Props) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => <SkeletonCard key={i} />)}
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {['Leads Generated', 'Program Enrollments', 'Pipeline Value', 'Days to Convert'].map(label => (
          <div
            key={label}
            className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-4"
          >
            <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
              {label}
            </p>
            <p className="mt-2 text-sm text-gray-400 dark:text-gray-500">No data yet</p>
          </div>
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: 'Leads Generated',
      icon: Users,
      accent: 'text-blue-500',
      bgAccent: 'bg-blue-50 dark:bg-blue-900/10',
      value: summary.leadsGenerated.toLocaleString(),
      trend: { current: summary.leadsGenerated, previous: summary.prevLeadsGenerated },
      detail: summary.visitorsEstimated
        ? `from ~${summary.visitors.toLocaleString()} visitors (est.)`
        : '-- (tracking not configured)',
    },
    {
      label: 'Program Enrollments',
      icon: Target,
      accent: 'text-green-600',
      bgAccent: 'bg-green-50 dark:bg-green-900/10',
      value: summary.conversions.toLocaleString(),
      trend: { current: summary.conversions, previous: summary.prevConversions },
      detail: summary.leadsGenerated > 0
        ? `${((summary.conversions / summary.leadsGenerated) * 100).toFixed(1)}% enrollment rate`
        : null,
    },
    {
      label: 'Pipeline Value',
      icon: DollarSign,
      accent: 'text-amber-500',
      bgAccent: 'bg-amber-50 dark:bg-amber-900/10',
      value: summary.pipelineValue > 0 ? `$${summary.pipelineValue.toLocaleString()}` : '$0',
      trend: null,
      detail: 'weighted forecast from active leads',
    },
    {
      label: 'Days to Convert',
      icon: Clock,
      accent: 'text-slate-500',
      bgAccent: 'bg-slate-50 dark:bg-slate-900/10',
      value: summary.medianDaysToConvert != null ? `${summary.medianDaysToConvert} days` : 'N/A',
      trend: null,
      detail: summary.medianDaysToConvert != null ? 'median time to enrollment' : 'no conversions in period',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(card => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-4"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-md flex items-center justify-center ${card.bgAccent}`}>
                  <Icon className={`w-3.5 h-3.5 ${card.accent}`} />
                </div>
                <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                  {card.label}
                </p>
              </div>
              {card.trend && <TrendBadge current={card.trend.current} previous={card.trend.previous} />}
            </div>
            <p className="text-lg font-bold text-gray-900 dark:text-white font-mono tabular-nums">
              {card.value}
            </p>
            {card.detail && (
              <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">
                {card.detail}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
