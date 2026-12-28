/**
 * Revenue trend stacked area chart — program enrollment (indigo) + store (amber).
 */
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface DataPoint {
  date: string;
  revenue: number;
  storeRevenue: number;
  programRevenue: number;
  otherRevenue: number;
}

interface Props {
  data: DataPoint[];
}

function formatDateLabel(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatCurrency(value: number): string {
  if (value >= 1000) {
    return `$${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}K`;
  }
  return `$${value.toFixed(0)}`;
}

interface TooltipPayloadItem {
  value: number;
  dataKey: string;
  color: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;

  const program = payload.find((p) => p.dataKey === 'programRevenue');
  const store = payload.find((p) => p.dataKey === 'storeRevenue');
  const other = payload.find((p) => p.dataKey === 'otherRevenue');
  const total = (program?.value || 0) + (store?.value || 0) + (other?.value || 0);

  return (
    <div
      className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border
        rounded-lg shadow-lg p-3 text-sm"
    >
      <p className="font-medium text-gray-700 dark:text-gray-300 mb-2">
        {label ? formatDateLabel(label) : ''}
      </p>
      <div className="space-y-1">
        {program && program.value > 0 && (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />
            <span className="text-gray-500 dark:text-gray-400">Programs:</span>
            <span className="font-mono tabular-nums font-medium text-gray-900 dark:text-white">
              ${program.value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </div>
        )}
        {store && store.value > 0 && (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />
            <span className="text-gray-500 dark:text-gray-400">Store:</span>
            <span className="font-mono tabular-nums font-medium text-gray-900 dark:text-white">
              ${store.value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </div>
        )}
        {other && other.value > 0 && (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-slate-400 flex-shrink-0" />
            <span className="text-gray-500 dark:text-gray-400">Manual Sales:</span>
            <span className="font-mono tabular-nums font-medium text-gray-900 dark:text-white">
              ${other.value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </div>
        )}
        <div className="flex items-center gap-2 pt-1 border-t border-gray-100 dark:border-dark-border">
          <span className="w-2 h-2 flex-shrink-0" />
          <span className="text-gray-500 dark:text-gray-400 font-medium">Total:</span>
          <span className="font-mono tabular-nums font-semibold text-gray-900 dark:text-white">
            ${total.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function RevenueTrendChart({ data }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-gray-400 dark:text-gray-500 text-sm">
        No data for selected period
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -8 }}>
        <defs>
          <linearGradient id="programGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
            <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="storeGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15} />
            <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="otherGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.15} />
            <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
        <XAxis
          dataKey="date"
          tickFormatter={formatDateLabel}
          tick={{ fontSize: 11, fill: '#94a3b8' }}
          axisLine={{ stroke: '#e2e8f0' }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatCurrency}
          tick={{ fontSize: 11, fill: '#94a3b8' }}
          axisLine={false}
          tickLine={false}
          width={50}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          verticalAlign="top"
          height={28}
          iconType="circle"
          iconSize={8}
          formatter={(value: string) => (
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {value === 'programRevenue' ? 'Programs' : value === 'storeRevenue' ? 'Store' : 'Manual Sales'}
            </span>
          )}
        />
        <Area
          type="monotone"
          dataKey="programRevenue"
          name="programRevenue"
          stackId="1"
          stroke="#6366f1"
          strokeWidth={2}
          fill="url(#programGradient)"
          activeDot={{ r: 4, fill: '#6366f1' }}
        />
        {/* Store revenue excluded from analytics — program-only dashboard */}
        <Area
          type="monotone"
          dataKey="otherRevenue"
          name="otherRevenue"
          stackId="1"
          stroke="#94a3b8"
          strokeWidth={2}
          fill="url(#otherGradient)"
          activeDot={{ r: 4, fill: '#94a3b8' }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
