/**
 * Daily briefing card showing yesterday's summary and today's action items
 * in a compact two-column layout.
 */
import { CheckCircle, AlertTriangle, Clock, ShoppingCart, ArrowUp, ArrowDown, Info } from 'lucide-react';
import AnalyticsCard from '@/components/admin/analytics/AnalyticsCard';
import type { DailyBriefingData } from '@/services/firestoreJourneyAnalytics';

interface Props {
  data: DailyBriefingData;
  onNavigateToLeads?: (filter: string) => void;
}

function formatRevenue(amount: number): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    return `$${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
  }
  return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function ComparisonArrow({ current, previous, label }: { current: number; previous: number; label: string }) {
  const diff = previous === 0 ? (current > 0 ? 100 : 0) : ((current - previous) / previous) * 100;
  if (diff === 0) return <span className="text-gray-400 dark:text-gray-500">{label} flat</span>;

  const isUp = diff > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 ${isUp ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
      {isUp ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
      {label} {isUp ? '+' : ''}{diff.toFixed(0)}%
    </span>
  );
}

export default function DailyBriefing({ data, onNavigateToLeads }: Props) {
  const { yesterday, today, alerts = [], allClear: computedAllClear } = data;
  const allClear = computedAllClear ?? (today.followUpsDue === 0 && today.overdueFollowUps === 0 && today.abandonedCheckouts === 0);

  return (
    <AnalyticsCard title="Daily Briefing" variant="highlight" className="!p-4">
      <div className="grid grid-cols-2 gap-4 -mt-2">
        {/* Yesterday column */}
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-widest text-gray-400 dark:text-gray-500 font-semibold mb-1.5">
            Yesterday
          </p>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            <span className="font-semibold font-mono tabular-nums">{yesterday.newLeads}</span> new leads
            <span className="text-gray-400 dark:text-gray-500 mx-1">|</span>
            <span className="font-semibold font-mono tabular-nums">{yesterday.enquiries}</span> enquiries (forms)
          </p>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            <span className="font-semibold font-mono tabular-nums">{yesterday.enrolled}</span> program enrollments
            {yesterday.enrolledNames && yesterday.enrolledNames.length > 0 && (
              <span className="text-xs text-green-500 dark:text-green-400 ml-1">
                ({yesterday.enrolledNames.join(', ')})
              </span>
            )}
          </p>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            <span className="font-semibold font-mono tabular-nums">{formatRevenue(yesterday.revenue)}</span> revenue
            <span className="text-xs text-gray-400 dark:text-gray-500 ml-1">
              (Programs: {formatRevenue(yesterday.revenue - yesterday.counterRevenue)} Manual: {formatRevenue(yesterday.counterRevenue)})
            </span>
          </p>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-gray-400 dark:text-gray-500 pt-0.5">
            <ComparisonArrow current={yesterday.newLeads} previous={yesterday.vsLastWeek.newLeads} label="leads" />
            <ComparisonArrow current={yesterday.enrolled} previous={yesterday.vsLastWeek.enrolled} label="enrollments" />
            <ComparisonArrow current={yesterday.revenue} previous={yesterday.vsLastWeek.revenue} label="revenue" />
          </div>
        </div>

        {/* Today column */}
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-widest text-gray-400 dark:text-gray-500 font-semibold mb-1.5">
            Today
          </p>
          {allClear ? (
            <div className="flex items-center gap-2 py-2">
              <CheckCircle className="w-5 h-5 text-green-500 dark:text-green-400" />
              <span className="text-sm font-medium text-green-600 dark:text-green-400">
                All clear — no urgent actions
              </span>
            </div>
          ) : (
            <>
              <button
                onClick={() => onNavigateToLeads?.('followup-due')}
                className="flex items-center gap-2 w-full text-left text-sm rounded-lg px-2 py-1
                  hover:bg-amber-100/60 dark:hover:bg-amber-900/20 transition-colors group"
              >
                <Clock className="w-4 h-4 text-amber-500 dark:text-amber-400 flex-shrink-0" />
                <span className="text-amber-700 dark:text-amber-300 font-medium font-mono tabular-nums">
                  {today.followUpsDue}
                </span>
                <span className="text-gray-600 dark:text-gray-400 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                  follow-ups due
                </span>
              </button>

              <button
                onClick={() => onNavigateToLeads?.('overdue')}
                className="flex items-center gap-2 w-full text-left text-sm rounded-lg px-2 py-1
                  hover:bg-red-100/60 dark:hover:bg-red-900/20 transition-colors group"
              >
                <AlertTriangle className={`w-4 h-4 flex-shrink-0 ${
                  today.overdueFollowUps > 0
                    ? 'text-red-500 dark:text-red-400'
                    : 'text-gray-300 dark:text-gray-600'
                }`} />
                <span className={`font-medium font-mono tabular-nums ${
                  today.overdueFollowUps > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-gray-400 dark:text-gray-500'
                }`}>
                  {today.overdueFollowUps}
                </span>
                <span className={`transition-colors ${
                  today.overdueFollowUps > 0
                    ? 'text-gray-600 dark:text-gray-400 group-hover:text-red-700 dark:group-hover:text-red-300'
                    : 'text-gray-400 dark:text-gray-500'
                }`}>
                  overdue
                </span>
              </button>

              <button
                onClick={() => onNavigateToLeads?.('abandoned-checkout')}
                className="flex items-center gap-2 w-full text-left text-sm rounded-lg px-2 py-1
                  hover:bg-red-100/60 dark:hover:bg-red-900/20 transition-colors group"
              >
                <ShoppingCart className={`w-4 h-4 flex-shrink-0 ${
                  today.abandonedCheckouts > 0
                    ? 'text-red-500 dark:text-red-400'
                    : 'text-gray-300 dark:text-gray-600'
                }`} />
                <span className={`font-medium font-mono tabular-nums ${
                  today.abandonedCheckouts > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-gray-400 dark:text-gray-500'
                }`}>
                  {today.abandonedCheckouts}
                </span>
                <span className={`transition-colors ${
                  today.abandonedCheckouts > 0
                    ? 'text-gray-600 dark:text-gray-400 group-hover:text-red-700 dark:group-hover:text-red-300'
                    : 'text-gray-400 dark:text-gray-500'
                }`}>
                  abandoned checkouts
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Structured alerts */}
      {alerts.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700 space-y-1">
          {alerts.map((alert, idx) => (
            <div key={idx} className={`flex items-center gap-2 text-sm px-2 py-0.5 rounded ${
              alert.type === 'warning'
                ? 'text-amber-700 dark:text-amber-300'
                : alert.type === 'success'
                ? 'text-green-700 dark:text-green-300'
                : 'text-blue-700 dark:text-blue-300'
            }`}>
              {alert.type === 'warning' ? (
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              ) : alert.type === 'success' ? (
                <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
              ) : (
                <Info className="w-3.5 h-3.5 flex-shrink-0" />
              )}
              <span>{alert.message}</span>
            </div>
          ))}
        </div>
      )}
    </AnalyticsCard>
  );
}
