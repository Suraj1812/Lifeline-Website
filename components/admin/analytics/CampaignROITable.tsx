/**
 * Campaign ROI table showing sessions, program enrollments, revenue, and enrollment rate.
 * Pre-sorted by revenue descending from the data service.
 */

interface CampaignRow {
  campaign: string;
  sessions: number;
  conversions: number;
  revenue: number;
  conversionRate: number;
}

interface Props {
  campaigns: CampaignRow[];
}

function formatCurrency(amount: number): string {
  return '$' + amount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function formatCampaignName(name: string): string {
  return name
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function CampaignROITable({ campaigns }: Props) {
  if (campaigns.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-gray-400 dark:text-gray-500 text-sm">
        No campaign data for selected period
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-dark-border">
            <th className="text-left pb-3 font-medium">Campaign</th>
            <th className="text-right pb-3 font-medium">Visits</th>
            <th className="text-right pb-3 font-medium">Enrollments</th>
            <th className="text-right pb-3 font-medium">Program Revenue</th>
            <th className="text-right pb-3 font-medium">Enrollment Rate</th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {campaigns.map((row) => (
            <tr
              key={row.campaign}
              className="border-b border-gray-100 dark:border-dark-border last:border-0
                hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
            >
              <td className="py-3 text-gray-700 dark:text-gray-300 max-w-[200px] truncate">
                {formatCampaignName(row.campaign)}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {row.sessions.toLocaleString()}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {row.conversions.toLocaleString()}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white font-medium">
                {formatCurrency(row.revenue)}
              </td>
              <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {(row.conversionRate * 100).toFixed(1)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
