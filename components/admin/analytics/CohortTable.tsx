/**
 * Monthly cohort table with heatmap-style enrollment rate coloring
 * and revenue per cohort.
 */

interface CohortRow {
  month: string;
  totalLeads: number;
  conversions: number;
  conversionRate: number;
  revenue: number;
}

interface Props {
  cohorts: CohortRow[];
}

function formatMonthLabel(monthStr: string): string {
  const [year, month] = monthStr.split('-');
  const date = new Date(parseInt(year), parseInt(month) - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function formatRevenue(amount: number): string {
  if (amount >= 1000) return `$${(amount / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function getHeatmapClasses(rate: number): string {
  const pct = rate * 100;
  if (pct === 0) return 'bg-gray-50 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400';
  if (pct < 5) return 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400';
  if (pct < 10) return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300';
  if (pct < 20) return 'bg-green-200 dark:bg-green-900/40 text-green-800 dark:text-green-300';
  if (pct < 40) return 'bg-green-300 dark:bg-green-800/50 text-green-900 dark:text-green-200';
  return 'bg-green-400 dark:bg-green-700/60 text-green-950 dark:text-green-100';
}

export default function CohortTable({ cohorts }: Props) {
  if (cohorts.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-gray-400 dark:text-gray-500 text-sm">
        No cohort data for selected period
      </div>
    );
  }

  const hasRevenue = cohorts.some(c => c.revenue > 0);

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-dark-border">
            <th className="text-left pb-3 font-medium">Cohort Month</th>
            <th className="text-right pb-3 font-medium">Total Leads</th>
            <th className="text-right pb-3 font-medium">Program Enrollments</th>
            {hasRevenue && <th className="text-right pb-3 font-medium">Revenue</th>}
            <th className="text-right pb-3 font-medium">Enrollment Rate</th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {cohorts.map((row) => (
            <tr
              key={row.month}
              className="border-b border-gray-100 dark:border-dark-border last:border-0"
            >
              <td className="py-3 text-gray-700 dark:text-gray-300 font-medium">
                {formatMonthLabel(row.month)}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {row.totalLeads.toLocaleString()}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {row.conversions.toLocaleString()}
              </td>
              {hasRevenue && (
                <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {row.revenue > 0 ? formatRevenue(row.revenue) : (
                    <span className="text-gray-400 dark:text-gray-500">-</span>
                  )}
                </td>
              )}
              <td className="py-3 text-right">
                <span
                  className={`inline-block px-3 py-1 rounded-md font-mono tabular-nums text-xs font-medium
                    ${getHeatmapClasses(row.conversionRate)}`}
                >
                  {(row.conversionRate * 100).toFixed(1)}%
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
