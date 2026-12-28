/**
 * Email performance bar chart with full funnel and rate annotations.
 */
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface Props {
  sent: number;
  accepted: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  temporaryFailed: number;
  unsubscribed: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
  deliveryRate: number;
  complaintRate: number;
  unsubscribeRate: number;
}

const BAR_COLORS: Record<string, string> = {
  Sent: '#94a3b8',       // slate-400
  Accepted: '#38bdf8',   // sky-400
  Delivered: '#34d399',  // emerald-400
  Opened: '#60a5fa',     // blue-400
  Clicked: '#4ade80',    // green-400
  Bounced: '#f87171',    // red-400
  'Temp Failed': '#fbbf24', // amber-400
  Complained: '#fb7185', // rose-400
  Unsubscribed: '#9ca3af', // gray-400
};

interface TooltipPayloadItem {
  name: string;
  value: number;
  payload: { name: string; value: number };
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];

  return (
    <div
      className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border
        rounded-lg shadow-lg p-3 text-sm"
    >
      <p className="font-medium text-gray-700 dark:text-gray-300">{entry.payload.name}</p>
      <p className="font-mono tabular-nums text-gray-900 dark:text-white">
        {entry.value.toLocaleString()}
      </p>
    </div>
  );
}

function RateBadge({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${color}`} />
      <span className="text-gray-500 dark:text-gray-400">{label}:</span>
      <span className="font-mono tabular-nums font-medium text-gray-900 dark:text-white">
        {(value * 100).toFixed(1)}%
      </span>
    </div>
  );
}

export default function EmailPerformance(props: Props) {
  const chartData = [
    { name: 'Sent', value: props.sent },
    { name: 'Accepted', value: props.accepted },
    { name: 'Delivered', value: props.delivered },
    { name: 'Opened', value: props.opened },
    { name: 'Clicked', value: props.clicked },
    { name: 'Bounced', value: props.bounced },
    { name: 'Temp Failed', value: props.temporaryFailed },
    { name: 'Complained', value: props.complained },
    { name: 'Unsubscribed', value: props.unsubscribed },
  ];

  const hasData = props.sent > 0;

  if (!hasData) {
    return (
      <div className="flex items-center justify-center h-48 text-gray-400 dark:text-gray-500 text-sm">
        No email data for selected period
      </div>
    );
  }

  return (
    <div>
      {/* Rate summary above chart */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-4 text-xs">
        <RateBadge color="bg-emerald-400" label="Delivery Rate" value={props.deliveryRate} />
        <RateBadge color="bg-blue-400" label="Open Rate" value={props.openRate} />
        <RateBadge color="bg-green-400" label="Click Rate" value={props.clickRate} />
        <RateBadge color="bg-red-400" label="Bounce Rate" value={props.bounceRate} />
        <RateBadge color="bg-rose-400" label="Complaint Rate" value={props.complaintRate} />
        <RateBadge color="bg-gray-400" label="Unsub Rate" value={props.unsubscribeRate} />
      </div>

      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 10, fill: '#94a3b8' }}
            axisLine={{ stroke: '#e2e8f0' }}
            tickLine={false}
            interval={0}
            angle={-30}
            textAnchor="end"
            height={50}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#94a3b8' }}
            axisLine={false}
            tickLine={false}
            width={40}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
          <Bar
            dataKey="value"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
          >
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={BAR_COLORS[entry.name] || '#94a3b8'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
