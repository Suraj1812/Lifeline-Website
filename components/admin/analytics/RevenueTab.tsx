/**
 * Revenue Tab — "Where's the money?" for finance team and founder.
 *
 * Sections:
 *   1. Revenue trend chart (stacked area over time)
 *   2. Two-column: Revenue by Program + Revenue by Care Partner
 *   3. Monthly cohort performance table
 */
import { DollarSign, TrendingUp, Users, BarChart3 } from 'lucide-react';
import AnalyticsCard from '@/components/admin/analytics/AnalyticsCard';
import RevenueTrendChart from '@/components/admin/analytics/RevenueTrendChart';
import CohortTable from '@/components/admin/analytics/CohortTable';
import type {
  RevenueBySourceData,
  CPRevenueRow,
  CohortData,
} from '@/services/firestoreJourneyAnalytics';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface RevenueTabProps {
  revenueTrend: Array<{ date: string; program: number; store: number; counter: number }>;
  revenueData: RevenueBySourceData;
  cpRevenue: CPRevenueRow[];
  cohortData: CohortData[];
  isLoading: boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatMoney(amount: number): string {
  if (Math.abs(amount) >= 1000) {
    return `$${(amount / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `$${amount.toLocaleString()}`;
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

// Program display config
const PROGRAM_COLORS: Record<string, { bar: string; dot: string }> = {
  dyh: { bar: 'bg-indigo-500', dot: 'bg-indigo-500' },
  tyh: { bar: 'bg-purple-500', dot: 'bg-purple-500' },
  syh: { bar: 'bg-blue-500', dot: 'bg-blue-500' },
  kyh: { bar: 'bg-teal-500', dot: 'bg-teal-500' },
  counter: { bar: 'bg-gray-500', dot: 'bg-gray-500' },
  store: { bar: 'bg-amber-500', dot: 'bg-amber-500' },
};

function getProgramColor(key: string) {
  return PROGRAM_COLORS[key.toLowerCase()] ?? { bar: 'bg-gray-400', dot: 'bg-gray-400' };
}

// ---------------------------------------------------------------------------
// Revenue Trend adapter
// ---------------------------------------------------------------------------

/**
 * Map the tab's revenueTrend shape into what RevenueTrendChart expects.
 */
function adaptRevenueTrend(
  data: RevenueTabProps['revenueTrend'],
): Array<{ date: string; revenue: number; storeRevenue: number; programRevenue: number; otherRevenue: number }> {
  return data.map((d) => ({
    date: d.date,
    programRevenue: d.program,
    storeRevenue: d.store,
    otherRevenue: d.counter,
    revenue: d.program + d.store + d.counter,
  }));
}

// ---------------------------------------------------------------------------
// Revenue by Program
// ---------------------------------------------------------------------------

function RevenueByProgram({ revenueData }: { revenueData: RevenueBySourceData }) {
  const sources = revenueData.sources;
  const total = sources.reduce((sum, s) => sum + s.amount, 0);
  const maxAmount = Math.max(...sources.map((s) => s.amount), 1);
  const hasRevenue = sources.some((s) => s.amount > 0);

  if (sources.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-center">
        <BarChart3 className="w-8 h-8 text-gray-300 dark:text-gray-600 mb-2" />
        <p className="text-sm text-gray-400 dark:text-gray-500">No program revenue data available</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {sources.map((source) => {
        const color = getProgramColor(source.key);
        const widthPercent = hasRevenue ? (source.amount / maxAmount) * 100 : 0;
        const pctOfTotal = total > 0 ? (source.amount / total) * 100 : 0;

        return (
          <div key={source.key} className="flex items-center gap-3">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${color.dot}`} />
            <span className="text-sm text-gray-600 dark:text-gray-400 w-24 truncate flex-shrink-0">
              {source.label}
            </span>
            <div className="flex-1 h-4 bg-gray-100 dark:bg-dark-bg rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${color.bar}`}
                style={{ width: `${Math.max(widthPercent, hasRevenue && source.amount > 0 ? 2 : 0)}%` }}
              />
            </div>
            <span className="text-sm font-mono tabular-nums text-gray-900 dark:text-white w-16 text-right flex-shrink-0">
              {formatMoney(source.amount)}
            </span>
            <span className="text-xs font-mono tabular-nums text-gray-400 dark:text-gray-500 w-12 text-right flex-shrink-0">
              {formatPercent(pctOfTotal)}
            </span>
          </div>
        );
      })}

      <div className="flex items-center gap-3 pt-2 border-t border-gray-100 dark:border-dark-border">
        <span className="w-2 h-2 flex-shrink-0" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300 w-24 flex-shrink-0">
          Total
        </span>
        <div className="flex-1" />
        <span className="text-sm font-mono tabular-nums font-semibold text-gray-900 dark:text-white w-16 text-right flex-shrink-0">
          {formatMoney(total)}
        </span>
        <span className="text-xs font-mono tabular-nums text-gray-400 dark:text-gray-500 w-12 text-right flex-shrink-0">
          100%
        </span>
      </div>

      {revenueData.coveragePercent < 100 && (
        <p className="text-xs text-gray-400 dark:text-gray-500 italic mt-1">
          Attributed revenue covers {revenueData.coveragePercent}% of total Stripe revenue
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Revenue by Care Partner
// ---------------------------------------------------------------------------

function RevenueByCarePartner({ cpRevenue }: { cpRevenue: CPRevenueRow[] }) {
  if (cpRevenue.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-center">
        <Users className="w-8 h-8 text-gray-300 dark:text-gray-600 mb-2" />
        <p className="text-sm text-gray-400 dark:text-gray-500">No care partner revenue data</p>
      </div>
    );
  }

  // Sort by revenue descending
  const sorted = [...cpRevenue].sort((a, b) => b.revenue - a.revenue);

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-dark-border">
            <th className="text-left pb-3 font-medium">CP Name</th>
            <th className="text-right pb-3 font-medium">Clients</th>
            <th className="text-right pb-3 font-medium">Enrollments</th>
            <th className="text-right pb-3 font-medium">Revenue</th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {sorted.map((row) => {
            const isDirectRow = !row.cpAssociateId;
            return (
              <tr
                key={row.cpAssociateId ?? 'direct'}
                className="border-b border-gray-100 dark:border-dark-border last:border-0"
              >
                <td className="py-3 text-gray-700 dark:text-gray-300 font-medium">
                  <span className={isDirectRow ? 'italic text-gray-500 dark:text-gray-400' : ''}>
                    {isDirectRow ? 'Direct (no CP)' : row.cpName}
                  </span>
                </td>
                <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {row.clientCount.toLocaleString()}
                </td>
                <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {row.enrollmentCount.toLocaleString()}
                </td>
                <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {row.revenue > 0 ? formatMoney(row.revenue) : (
                    <span className="text-gray-400 dark:text-gray-500">-</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skeleton loader
// ---------------------------------------------------------------------------

function RevenueSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6 h-[360px]" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6 h-64" />
        <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6 h-64" />
      </div>
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6 h-48" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function RevenueTab({
  revenueTrend,
  revenueData,
  cpRevenue,
  cohortData,
  isLoading,
}: RevenueTabProps) {
  if (isLoading) {
    return <RevenueSkeleton />;
  }

  // Adapt revenue trend data for the existing chart component
  const chartData = adaptRevenueTrend(revenueTrend);

  // Find best cohort by conversion rate (at least 5 leads to be meaningful)
  const meaningfulCohorts = cohortData.filter((c) => c.totalLeads >= 5);
  const bestCohort = meaningfulCohorts.length > 0
    ? meaningfulCohorts.reduce((best, c) => c.conversionRate > best.conversionRate ? c : best, meaningfulCohorts[0])
    : null;

  return (
    <div className="space-y-6">
      {/* Section 1: Revenue Trend */}
      <AnalyticsCard
        title="Revenue Trend"
        subtitle="Program, store, and counter revenue stacked over time"
      >
        <RevenueTrendChart data={chartData} />
      </AnalyticsCard>

      {/* Section 2: Two-Column — Revenue by Program + Revenue by CP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AnalyticsCard
          title="Revenue by Program"
          subtitle="Breakdown by source with relative share"
        >
          <div className="flex items-center gap-2 mb-4">
            <DollarSign className="w-4 h-4 text-gray-400 dark:text-gray-500" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Source Breakdown
            </span>
          </div>
          <RevenueByProgram revenueData={revenueData} />
        </AnalyticsCard>

        <AnalyticsCard
          title="Revenue by Care Partner"
          subtitle="Attribution by care partner with client and enrollment counts"
        >
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-gray-400 dark:text-gray-500" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              CP Attribution
            </span>
          </div>
          <RevenueByCarePartner cpRevenue={cpRevenue} />
        </AnalyticsCard>
      </div>

      {/* Section 3: Cohort Analysis */}
      <AnalyticsCard
        title="Monthly Cohort Performance"
        helpKey="cohort"
      >
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-gray-400 dark:text-gray-500" />
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Shows leads created each month and how many enrolled at ANY later date — not just the same month.
          </span>
        </div>

        {bestCohort && (
          <div className="mb-4 rounded-lg border border-green-200 dark:border-green-800/40 bg-green-50/60 dark:bg-green-900/10 px-4 py-2.5">
            <p className="text-sm text-green-800 dark:text-green-200">
              <span className="font-medium">Best cohort:</span>{' '}
              {new Date(bestCohort.month + '-01T00:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              {' '}with a {formatPercent(bestCohort.conversionRate * 100)} enrollment rate
              {bestCohort.revenue > 0 && ` and ${formatMoney(bestCohort.revenue)} revenue`}
            </p>
          </div>
        )}

        <CohortTable cohorts={cohortData} />
      </AnalyticsCard>
    </div>
  );
}
