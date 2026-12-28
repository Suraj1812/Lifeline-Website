import type { ReachState } from '@/hooks/useEnrollmentReach';
import { campLabel } from '@/utils/enrollmentReachSummary';

interface Props {
  state: ReachState;
  /** Small "Admin" tag for rows staff entered at the counter. */
  isAdmin?: boolean;
}

/**
 * Most CP names start with "Lifeline Wellness", so the full name truncates to the same words on
 * every row. Show the part that tells them apart ("Ramon", "DMV", "Kansas City", "Maranatha");
 * the tooltip keeps the full name.
 */
export function shortCpName(name: string): string {
  const short = name
    .replace(/^lifeline\s+wellness\s+(coaching\s+)?(of\s+)?/i, '')
    .replace(/\s+lifeline\s+wellness$/i, '')
    .replace(/,?\s+(llc|inc\.?)$/i, '')
    .trim();
  return short || name;
}

/**
 * The Reach cell on the Enrollments table: Care Partner (dot + CP name) or Organic, with one
 * short reason underneath and every reason in the tooltip. "Unknown" means we couldn't check —
 * it is never shown as Organic.
 */
export default function ReachCell({ state, isAdmin }: Props) {
  const adminTag = isAdmin ? (
    <span className="mt-1 inline-block rounded px-1 py-px text-[10px] font-semibold uppercase tracking-wide text-gray-600 bg-gray-100 dark:text-gray-300 dark:bg-gray-800">
      Admin
    </span>
  ) : null;

  if (state.status === 'loading') {
    // <span>s, not <div>s: React would otherwise reuse the grey bar for the text that replaces it,
    // and the site-wide background transition fades a grey box behind the answer.
    return (
      <span className="block space-y-1.5" aria-label="Checking reach">
        <span className="block h-3 w-24 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
        <span className="block h-2.5 w-14 rounded bg-gray-100 dark:bg-gray-800 animate-pulse" />
      </span>
    );
  }

  if (state.status === 'failed' || state.reach.kind === 'unknown') {
    return (
      <div className="max-w-[11rem]" title="We couldn't check this row. Reload the page to try again.">
        <div className="text-sm text-gray-500 dark:text-gray-400">Unknown</div>
        <div className="text-xs text-gray-400 dark:text-gray-500">couldn't check</div>
        {adminTag}
      </div>
    );
  }

  const { reach } = state;
  const tooltip = [
    reach.kind === 'care_partner' ? `Care Partner: ${reach.cpName}` : 'Organic',
    ...reach.details,
    reach.basis === 'approved' ? '(from the approved monthly record)' : '',
  ].filter(Boolean).join('\n');

  if (reach.kind === 'care_partner') {
    return (
      <div className="max-w-[11rem]" title={tooltip}>
        <div className="flex items-start gap-1.5">
          <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-primary" aria-hidden="true" />
          <span className="text-sm font-medium leading-5 text-gray-900 dark:text-gray-100 line-clamp-2 break-words">
            <span className="sr-only">Care Partner: </span>
            {shortCpName(reach.cpName ?? '')}
          </span>
        </div>
        {reach.camp
          ? <div className="pl-3 text-xs text-gray-500 dark:text-gray-400">{campLabel(reach.camp)}</div>
          : reach.reason && <div className="pl-3 text-xs text-gray-500 dark:text-gray-400">{reach.reason}</div>}
        {adminTag}
      </div>
    );
  }

  return (
    <div className="max-w-[11rem]" title={tooltip}>
      <div className="text-sm text-gray-600 dark:text-gray-300">Organic</div>
      {reach.reason && <div className="text-xs text-gray-400 dark:text-gray-500">{reach.reason}</div>}
      {adminTag}
    </div>
  );
}
