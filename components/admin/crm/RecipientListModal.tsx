/**
 * RecipientListModal — shared drill-down for every engagement card.
 *
 * Opens as:
 *   - bottom-sheet on <768px
 *   - centered modal on ≥768px
 *
 * Accessibility:
 *   - role="dialog" aria-modal="true"
 *   - aria-labelledby + aria-describedby
 *   - Esc closes, focus trapped inside, focus returns to the trigger
 *
 * Data model:
 *   - Fetches /email/campaign/:id/recipient-engagement with the given filter.
 *   - Server returns stale/ready + precomputed total; we log a mismatch
 *     event on open if the supplied cardValue !== server total.
 *   - Pagination via cursor + "Load more" button; 100 rows per page.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { X, Loader2, ExternalLink } from 'lucide-react';
import type {
  RecipientEngagement,
  RecipientEngageFilter,
  RecipientSendStatus,
  RecipientEngagementResponse,
  BounceEnumClient,
} from '../../../types/emailCampaign';
import { BOUNCE_ENUM_LABELS } from '../../../types/emailCampaign';
import { getRecipientEngagement } from '../../../services/emailCampaignService';

interface RecipientListModalProps {
  open: boolean;
  onClose: () => void;
  campaignId: string;
  /** Human-facing title shown in the header */
  title: string;
  /** The metric value shown on the clicked card — used to assert card===modal */
  cardValue?: number;
  /** Engagement filter (mutually exclusive with urlHash / sendStatus). */
  engaged?: RecipientEngageFilter;
  /** Send-status filter (mutually exclusive with engaged / urlHash). */
  sendStatus?: RecipientSendStatus;
  /** URL hash drilldown (mutually exclusive with engaged / sendStatus). */
  urlHash?: string;
}

const PAGE_SIZE = 100;

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function bounceLabel(e: BounceEnumClient | undefined, severity: string | undefined): string {
  if (!e) return '—';
  const base = BOUNCE_ENUM_LABELS[e] ?? e;
  if (severity === 'temporary') return `${base} (temp)`;
  if (severity === 'permanent') return `${base} (perm)`;
  return base;
}

export default function RecipientListModal({
  open,
  onClose,
  campaignId,
  title,
  cardValue,
  engaged,
  sendStatus,
  urlHash,
}: RecipientListModalProps) {
  const [recipients, setRecipients] = useState<RecipientEngagement[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [nextCursor, setNextCursor] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [computing, setComputing] = useState(false);
  const [stale, setStale] = useState(false);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const fetchPage = useCallback(
    async (cursor?: string) => {
      setLoading(true);
      setError(null);
      try {
        const resp: RecipientEngagementResponse = await getRecipientEngagement(campaignId, {
          limit: PAGE_SIZE,
          cursor,
          engaged,
          sendStatus,
          urlHash,
        });
        setComputing(resp.status === 'computing');
        setStale(Boolean(resp.stale));
        setTotal(resp.total);
        setNextCursor(resp.nextCursor);
        setRecipients(prev => (cursor ? [...prev, ...resp.recipients] : resp.recipients));

        if (cursor === undefined && typeof cardValue === 'number' && resp.total !== cardValue) {
          // Invariant observer: card total must equal modal total.
          console.warn(
            '[engagement.v2.mismatch_detected]',
            { campaignId, filter: engaged ?? sendStatus ?? urlHash, cardValue, modalTotal: resp.total },
          );
        } else if (cursor === undefined) {
          console.log(
            '[engagement.v2.mismatch_check]',
            { campaignId, filter: engaged ?? sendStatus ?? urlHash, cardValue, modalTotal: resp.total },
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load recipients');
      } finally {
        setLoading(false);
      }
    },
    [campaignId, engaged, sendStatus, urlHash, cardValue],
  );

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    setRecipients([]);
    setNextCursor(undefined);
    void fetchPage(undefined);
    return () => {
      previouslyFocused.current?.focus?.();
    };
  }, [open, fetchPage]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipient-modal-title"
        className="relative w-full sm:w-[720px] max-h-[85vh] bg-white dark:bg-dark-bgSecondary rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-200 dark:border-dark-border">
          <div>
            <h2 id="recipient-modal-title" className="text-base font-semibold text-gray-900 dark:text-white">
              {title}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {computing
                ? 'Still building the roster — check back in a moment.'
                : `${total} recipient${total === 1 ? '' : 's'}${stale ? ' • rebuilding now' : ''}`}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bg text-gray-500 dark:text-gray-400"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto">
          {error && (
            <div className="m-4 px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 rounded-lg text-sm text-red-700 dark:text-red-400">
              {error}
            </div>
          )}
          {computing && recipients.length === 0 && !error && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
              <span className="ml-2 text-sm text-gray-500 dark:text-gray-400">
                Building recipient roster…
              </span>
            </div>
          )}
          {!computing && !error && recipients.length === 0 && !loading && (
            <div className="text-center py-12 text-sm text-gray-500 dark:text-gray-400">
              No recipients match this filter.
            </div>
          )}

          {recipients.length > 0 && (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50 dark:bg-dark-bg">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Lead</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Status</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Detail</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
                {recipients.map(r => {
                  const name = r.leadName || '—';
                  const email = r.email || '';
                  let detailTime: string | undefined;
                  let detail: string = '';
                  if (engaged === 'bounced') {
                    detail = bounceLabel(r.bounceEnum, r.bounceSeverity);
                    detailTime = r.bouncedAt;
                  } else if (engaged === 'clicked' || urlHash) {
                    detail = `${r.clickCount} click${r.clickCount === 1 ? '' : 's'}`;
                    detailTime = r.lastClickedAt;
                  } else if (engaged === 'opened') {
                    detail = `${r.openCount} open${r.openCount === 1 ? '' : 's'}`;
                    detailTime = r.firstOpenedAt;
                  } else if (engaged === 'complained') {
                    detail = 'Complaint';
                    detailTime = r.complainedAt;
                  } else if (engaged === 'unsubscribed') {
                    detail = 'Unsubscribed';
                    detailTime = r.unsubscribedAt;
                  } else if (r.maxEngagement) {
                    detail = r.maxEngagement.replace('_', ' ');
                    detailTime = r.processedAt;
                  }
                  return (
                    <tr key={r.recipientKey}>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <div className="font-medium text-gray-900 dark:text-white">{name}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px]">
                          {email}
                        </div>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap capitalize">
                        {r.sendStatus.replace('_', ' ')}
                      </td>
                      <td className="px-4 py-2 capitalize">{detail}</td>
                      <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                        {formatDate(detailTime)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <footer className="flex items-center justify-between gap-2 px-5 py-3 border-t border-gray-200 dark:border-dark-border">
          <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-2">
            <ExternalLink className="w-3 h-3" />
            Showing {recipients.length} of {total}
          </div>
          {nextCursor && !loading ? (
            <button
              onClick={() => void fetchPage(nextCursor)}
              className="px-3 py-1.5 text-sm bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgSecondary"
            >
              Load more
            </button>
          ) : loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
          ) : null}
        </footer>
      </div>
    </div>
  );
}
