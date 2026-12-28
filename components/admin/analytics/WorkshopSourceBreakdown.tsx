/**
 * Inline horizontal progress bars showing workshop attendee sources.
 */

interface Props {
  sourceBreakdown: Array<{ source: string; count: number; percent: number }>;
}

const BAR_COLORS = [
  'bg-blue-500',
  'bg-green-500',
  'bg-purple-500',
  'bg-orange-500',
  'bg-pink-500',
];

export default function WorkshopSourceBreakdown({ sourceBreakdown }: Props) {
  if (!sourceBreakdown || sourceBreakdown.length === 0) {
    return (
      <p className="text-xs text-gray-400 dark:text-gray-500 italic">
        No source data available
      </p>
    );
  }

  return (
    <div className="space-y-1.5">
      {sourceBreakdown.map((item, index) => (
        <div key={item.source} className="flex items-center gap-2 h-6">
          <span className="text-xs text-gray-600 dark:text-gray-400 w-28 truncate flex-shrink-0">
            {item.source}
          </span>
          <div className="flex-1 h-3 bg-gray-100 dark:bg-dark-bg rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${BAR_COLORS[index % BAR_COLORS.length]}`}
              style={{ width: `${Math.max(item.percent, 2)}%` }}
            />
          </div>
          <span className="text-xs font-mono tabular-nums text-gray-500 dark:text-gray-400 w-10 text-right flex-shrink-0">
            {item.percent}%
          </span>
          <span className="text-xs font-mono tabular-nums text-gray-400 dark:text-gray-500 w-8 text-right flex-shrink-0">
            ({item.count})
          </span>
        </div>
      ))}
    </div>
  );
}
