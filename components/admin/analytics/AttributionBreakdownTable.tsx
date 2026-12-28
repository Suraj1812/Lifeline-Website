import type { AttributionBreakdownRow } from '@/services/firestoreJourneyAnalytics';

interface Props {
  rows: AttributionBreakdownRow[];
  emptyMessage: string;
  primaryLabel: string;
}

function formatCurrency(amount: number): string {
  if (amount >= 1000) {
    return `$${(amount / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `$${amount.toLocaleString()}`;
}

export default function AttributionBreakdownTable({ rows, emptyMessage, primaryLabel }: Props) {
  if (rows.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-gray-400 dark:text-gray-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-dark-border">
            <th className="text-left pb-3 font-medium">{primaryLabel}</th>
            <th className="text-right pb-3 font-medium">Leads</th>
            <th className="text-right pb-3 font-medium">Enrollments</th>
            <th className="text-right pb-3 font-medium">Program Revenue</th>
            <th className="text-right pb-3 font-medium">Enrollment Rate</th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {rows.map((row) => (
            <tr
              key={row.key}
              className="border-b border-gray-100 dark:border-dark-border last:border-0 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
            >
              <td className="py-3 text-gray-700 dark:text-gray-300 max-w-[260px] truncate">
                {row.label}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {row.leads.toLocaleString()}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {row.programEnrollments.toLocaleString()}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {formatCurrency(row.revenue)}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {(row.enrollmentRate * 100).toFixed(1)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
