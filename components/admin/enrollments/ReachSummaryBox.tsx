import type { ReachSummary } from '@/utils/enrollmentReachSummary';

interface Props {
  summary: ReachSummary;
  /** The date range chosen above the table (YYYY-MM-DD), or ''. */
  from: string;
  to: string;
  /** loading: the rest of the rows are being fetched; incomplete: a load failed; capped: stopped at the bookings read limit. */
  status: 'complete' | 'loading' | 'incomplete' | 'capped';
}

const money = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const day = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/**
 * Enrollments and revenue per Care Partner (a sub-row per camp), then Organic and Unknown, for the
 * rows the table shows before the Reach filters. Rows still checking join the numbers once loaded.
 */
export default function ReachSummaryBox({ summary, from, to, status }: Props) {
  const range = from || to ? `${from ? day(from) : 'start'} – ${to ? day(to) : 'now'}` : 'all dates';
  if (summary.groups.length === 0 && summary.loading === 0) return null;

  return (
    <section
      aria-label="Care Partner summary"
      className="mb-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-x-auto"
    >
      <div className="px-4 pt-3 pb-1 text-sm font-medium text-gray-900 dark:text-gray-100">Summary ({range})</div>
      <table className="w-full min-w-[22rem] text-sm">
        <thead>
          <tr className="text-xs text-gray-500 dark:text-gray-400">
            <th className="text-left px-4 py-1.5 font-medium">CP / camp</th>
            <th className="text-right px-4 py-1.5 font-medium">Enrolls</th>
            <th className="text-right px-4 py-1.5 font-medium">Revenue</th>
          </tr>
        </thead>
        <tbody>
          {summary.groups.map((g) => (
            <SummaryRows key={g.key} group={g} />
          ))}
        </tbody>
      </table>
      <div className="px-4 pb-3 pt-1 text-xs text-gray-500 dark:text-gray-400 space-y-0.5">
        {summary.loading > 0 && <div>Checking Reach for {summary.loading} more rows. They join the numbers when ready.</div>}
        {summary.inrRows > 0 && <div>{summary.inrRows} rows paid in rupees are counted but not added to revenue.</div>}
        {status === 'loading' && <div>Loading the rest of the enrollments. The numbers are not final yet.</div>}
        {status === 'capped' && <div>Showing totals for the first 5,000 bookings. Pick a From date, or use Load more bookings, to go further back.</div>}
        {status === 'incomplete' && <div>Could not load every enrollment, so these numbers are incomplete. Reload the page to try again.</div>}
      </div>
    </section>
  );
}

function SummaryRows({ group }: { group: ReachSummary['groups'][number] }) {
  return (
    <>
      <tr className="border-t border-gray-100 dark:border-gray-800">
        <td className="px-4 py-1.5 font-medium text-gray-900 dark:text-gray-100">
          {group.kind === 'care_partner' && (
            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-brand-primary align-middle" aria-hidden="true" />
          )}
          {group.label}
        </td>
        <td className="px-4 py-1.5 text-right tabular-nums text-gray-900 dark:text-gray-100">{group.count}</td>
        <td className="px-4 py-1.5 text-right tabular-nums text-gray-900 dark:text-gray-100">{money(group.revenueCents)}</td>
      </tr>
      {group.camps.map((c) => (
        <tr key={c.key}>
          <td className="pl-8 pr-4 py-1 text-xs text-gray-600 dark:text-gray-400">{c.label}</td>
          <td className="px-4 py-1 text-right text-xs tabular-nums text-gray-600 dark:text-gray-400">{c.count}</td>
          <td className="px-4 py-1 text-right text-xs tabular-nums text-gray-600 dark:text-gray-400">{money(c.revenueCents)}</td>
        </tr>
      ))}
    </>
  );
}
