/**
 * KPI metric cards row showing key performance indicators with
 * period-over-period change indicators.
 *
 * Cards: Revenue | New Leads | Enrolled | Enrollment Rate
 */
import { TrendingUp, TrendingDown } from 'lucide-react';
import HelpTooltip from '@/components/admin/analytics/HelpTooltip';

interface Props {
  // Revenue
  revenue: number;
  prevRevenue: number;
  programRevenue: number;
  storeRevenue: number;
  counterRevenue?: number;
  // New Leads
  newLeads: number;
  prevNewLeads: number;
  // Enrolled (replaces Total Leads)
  enrolled: number;
  prevEnrolled: number;
  totalEnrolled: number; // all time
  // Win Rate (replaces Conversion Rate)
  winRate: number;
  prevWinRate: number;
  winRateEnrolled: number;
  winRateLost: number;
  // Revenue coverage
  revenueCoveragePercent: number;
}

interface KPICardConfig {
  label: string;
  helpKey: string;
  value: string;
  change: number;
  subtitle?: string;
  badge?: string;
}

function formatRevenue(amount: number): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    return `$${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
  }
  return `$${amount.toFixed(0)}`;
}

function formatRate(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

function formatNumber(n: number): string {
  return n.toLocaleString();
}

/**
 * Trend coloring: GREEN if current > previous (trending up),
 * RED if current < previous (trending down).
 */
function ChangeIndicator({ change }: { change: number }) {
  if (change === 0) {
    return (
      <span className="text-xs text-gray-400 dark:text-gray-500 font-mono tabular-nums">
        0%
      </span>
    );
  }

  const isPositive = change > 0;

  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium font-mono tabular-nums
        ${isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}
    >
      {isPositive ? (
        <TrendingUp className="w-3 h-3" />
      ) : (
        <TrendingDown className="w-3 h-3" />
      )}
      {isPositive ? '+' : ''}
      {change.toFixed(1)}%
    </span>
  );
}

export default function KPICards(props: Props) {
  // Compute period-over-period change percentages from raw values
  const pct = (curr: number, prev: number) =>
    prev === 0 ? (curr > 0 ? 100 : 0) : ((curr - prev) / prev) * 100;

  const revenueChange = pct(props.revenue, props.prevRevenue);
  const newLeadsChange = pct(props.newLeads, props.prevNewLeads);
  const enrolledChange = pct(props.enrolled, props.prevEnrolled);
  // Win rate change is absolute difference in percentage points
  const winRateChange = props.prevWinRate === 0
    ? (props.winRate > 0 ? 100 : 0)
    : ((props.winRate - props.prevWinRate) / props.prevWinRate) * 100;

  const cards: KPICardConfig[] = [
    {
      label: 'Revenue',
      helpKey: 'kpiRevenue',
      value: formatRevenue(props.revenue),
      change: revenueChange,
      subtitle: `Programs: ${formatRevenue(props.programRevenue)} \u00b7 Manual: ${formatRevenue(props.counterRevenue || 0)}`,
      badge: props.revenueCoveragePercent > 0
        ? `${props.revenueCoveragePercent}% traced to source`
        : undefined,
    },
    {
      label: 'New Leads',
      helpKey: 'kpiNewLeads',
      value: formatNumber(props.newLeads),
      change: newLeadsChange,
    },
    {
      label: 'Program Enrollments',
      helpKey: 'kpiEnrollments',
      value: formatNumber(props.enrolled),
      change: enrolledChange,
      subtitle: `${formatNumber(props.enrolled)} this period | ${formatNumber(props.totalEnrolled)} all time`,
    },
    {
      label: 'Enrollment Rate',
      helpKey: 'kpiEnrollmentRate',
      value: formatRate(props.winRate),
      change: winRateChange,
      subtitle: `${formatNumber(props.winRateEnrolled)} of ${formatNumber((props as any).winRateTotal || props.winRateEnrolled + props.winRateLost)} leads`,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border
            rounded-xl p-4"
        >
          <div className="flex items-center gap-1.5">
            <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
              {card.label}
            </p>
            <HelpTooltip metricKey={card.helpKey} />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-gray-900 dark:text-white">
              {card.value}
            </span>
            <ChangeIndicator change={card.change} />
          </div>
          {(card.subtitle || card.badge) && (
            <div className="mt-1 flex items-center gap-2 flex-wrap">
              {card.subtitle && (
                <p className="text-xs text-gray-400 dark:text-gray-500 font-mono tabular-nums">
                  {card.subtitle}
                </p>
              )}
              {card.badge && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium
                  bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">
                  {card.badge}
                </span>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
