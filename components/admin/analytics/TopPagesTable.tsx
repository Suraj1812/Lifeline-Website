/**
 * Top pages table with rank numbers and relative volume bars behind each row.
 */

interface PageRow {
  path: string;
  views: number;
}

interface Props {
  pages: PageRow[];
}

export default function TopPagesTable({ pages }: Props) {
  if (pages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-32 text-gray-400 dark:text-gray-500 text-sm gap-1">
        <span>No page data for selected period</span>
        <span className="text-xs text-gray-400 dark:text-gray-600">
          Only public page visits are tracked (admin and POS routes are excluded)
        </span>
      </div>
    );
  }

  const maxViews = Math.max(...pages.map((p) => p.views), 1);

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-dark-border">
            <th className="text-left pb-3 font-medium w-10">#</th>
            <th className="text-left pb-3 font-medium">Page Path</th>
            <th className="text-right pb-3 font-medium">Views</th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {pages.map((page, index) => {
            const barWidth = (page.views / maxViews) * 100;

            return (
              <tr
                key={page.path}
                className="border-b border-gray-100 dark:border-dark-border last:border-0 relative"
              >
                <td className="py-3 text-gray-400 dark:text-gray-500 font-mono tabular-nums text-xs">
                  {index + 1}
                </td>
                <td className="py-3 relative">
                  {/* Background bar */}
                  <div
                    className="absolute inset-y-0 left-0 bg-slate-50 dark:bg-slate-800/30 rounded-r"
                    style={{ width: `${barWidth}%` }}
                  />
                  <span className="relative font-mono text-sm text-gray-700 dark:text-gray-300">
                    {page.path}
                  </span>
                </td>
                <td className="py-3 text-right font-mono tabular-nums text-gray-900 dark:text-white font-medium relative">
                  {page.views.toLocaleString()}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
