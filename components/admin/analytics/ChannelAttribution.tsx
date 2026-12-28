/**
 * Program channel attribution with a pie chart and breakdown table.
 */
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface ChannelDataItem {
  channel: string;
  sessions: number;
  pageViews: number;
  conversions: number;
}

interface Props {
  data: ChannelDataItem[];
}

const CHANNEL_COLORS = [
  '#64748b', // slate-500
  '#3b82f6', // blue-500
  '#22c55e', // green-500
  '#f59e0b', // amber-500
  '#8b5cf6', // violet-500
  '#ec4899', // pink-500
  '#06b6d4', // cyan-500
  '#f97316', // orange-500
];

function formatChannelName(channel: string): string {
  return channel
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

interface TooltipPayloadItem {
  name: string;
  value: number;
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
      <p className="font-medium text-gray-700 dark:text-gray-300">
        {formatChannelName(entry.name)}
      </p>
      <p className="font-mono tabular-nums text-gray-900 dark:text-white">
        {entry.value.toLocaleString()} sessions
      </p>
    </div>
  );
}

export default function ChannelAttribution({ data }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-gray-400 dark:text-gray-500 text-sm">
        No data for selected period
      </div>
    );
  }

  const pieData = data.map((d) => ({
    name: d.channel,
    value: d.sessions,
  }));

  const totalSessions = data.reduce((sum, d) => sum + d.sessions, 0);

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Pie chart */}
      <div className="flex-shrink-0 flex items-center justify-center">
        <ResponsiveContainer width={200} height={200}>
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={80}
              innerRadius={40}
              strokeWidth={2}
              stroke="transparent"
            >
              {pieData.map((_entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={CHANNEL_COLORS[index % CHANNEL_COLORS.length]}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Breakdown table */}
      <div className="flex-1 min-w-0">
        <table className="w-full">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
              <th className="text-left pb-2 font-medium">Channel</th>
              <th className="text-right pb-2 font-medium">Sessions</th>
              <th className="text-right pb-2 font-medium">Program Enrolled</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {data.map((item, index) => (
              <tr
                key={item.channel}
                className="border-t border-gray-100 dark:border-dark-border"
              >
                <td className="py-2 flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{
                      backgroundColor:
                        CHANNEL_COLORS[index % CHANNEL_COLORS.length],
                    }}
                  />
                  <span className="text-gray-700 dark:text-gray-300 truncate">
                    {formatChannelName(item.channel)}
                  </span>
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {item.sessions.toLocaleString()}
                  <span className="text-gray-400 dark:text-gray-500 text-xs ml-1">
                    ({totalSessions > 0
                      ? ((item.sessions / totalSessions) * 100).toFixed(0)
                      : 0}%)
                  </span>
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {item.conversions.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
