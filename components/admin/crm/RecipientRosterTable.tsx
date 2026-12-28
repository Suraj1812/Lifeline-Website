/**
 * RecipientRosterTable — the headline V2 detail view.
 *
 * Replaces the old Results table with a per-recipient roster that tells
 * the full story: for every person on this campaign, did they receive
 * the email, open it, click anything, bounce, complain, or unsubscribe.
 *
 * Data source: /email/campaign/:id/recipient-engagement (backed by the
 * precomputed recipientEngagement subcollection).
 *
 * Filter chips switch the server-side filter, cursor-paginated "Load more"
 * at the bottom; expandable row reveals open/click counts + URLs clicked.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Mail,
  MailOpen,
  MousePointerClick,
  XCircle,
  AlertOctagon,
  BanIcon,
  Loader2,
  ChevronDown,
  ChevronRight,
  Search,
  Download,
} from 'lucide-react';
import { getRecipientEngagement } from '../../../services/emailCampaignService';
import type {
  RecipientEngagement,
  RecipientEngageFilter,
  RecipientSendStatus,
  RecipientMaxEngagement,
  BounceEnumClient,
} from '../../../types/emailCampaign';
import { BOUNCE_ENUM_LABELS } from '../../../types/emailCampaign';

interface RecipientRosterTableProps {
  campaignId: string;
  /** Totals from the card summary — used as filter-chip counts. */
  totals: {
    deliveredRecipients: number;
    uniqueOpeners: number;
    uniqueClickers: number;
    bouncedRecipients: number;
    complainedRecipients: number;
    unsubscribedRecipients: number;
  };
  totalRecipients: number;
  failedCount: number;
  skippedCount: number;
}

type FilterMode =
  | 'all'
  | 'opened'
  | 'clicked'
  | 'bounced'
  | 'complained'
  | 'unsubscribed'
  | 'failed'
  | 'skipped';

const MAX_BADGE: Record<RecipientMaxEngagement, { label: string; bg: string; text: string; icon: typeof Mail }> = {
  not_processed: { label: 'Not processed', bg: 'bg-gray-100 dark:bg-gray-800/50', text: 'text-gray-500 dark:text-gray-400', icon: Mail },
  skipped: { label: 'Skipped', bg: 'bg-amber-50 dark:bg-amber-900/20', text: 'text-amber-700 dark:text-amber-400', icon: AlertOctagon },
  failed: { label: 'Failed', bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-700 dark:text-red-400', icon: XCircle },
  sent: { label: 'Sent', bg: 'bg-sky-50 dark:bg-sky-900/20', text: 'text-sky-700 dark:text-sky-400', icon: Mail },
  delivered: { label: 'Delivered', bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-700 dark:text-blue-400', icon: Mail },
  opened: { label: 'Opened', bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-700 dark:text-emerald-400', icon: MailOpen },
  clicked: { label: 'Clicked', bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-700 dark:text-violet-400', icon: MousePointerClick },
  bounced: { label: 'Bounced', bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-700 dark:text-red-400', icon: XCircle },
  complained: { label: 'Complained', bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-700 dark:text-orange-400', icon: AlertOctagon },
  unsubscribed: { label: 'Unsubscribed', bg: 'bg-slate-100 dark:bg-slate-800/50', text: 'text-slate-600 dark:text-slate-400', icon: BanIcon },
};

const SEND_STATUS_BADGE: Record<RecipientSendStatus, { label: string; bg: string; text: string }> = {
  sent: { label: 'Sent', bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-400' },
  failed: { label: 'Failed', bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400' },
  skipped: { label: 'Skipped', bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-700 dark:text-amber-400' },
  not_processed: { label: 'Not processed', bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-600 dark:text-gray-400' },
};

const PAGE_SIZE = 100;

function formatDate(iso: string | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function bounceLabel(e: BounceEnumClient | undefined, severity: 'permanent' | 'temporary' | undefined): string {
  if (!e) return '—';
  const base = BOUNCE_ENUM_LABELS[e] ?? e;
  if (severity === 'temporary') return `${base} (temp)`;
  if (severity === 'permanent') return `${base} (perm)`;
  return base;
}

export default function RecipientRosterTable({
  campaignId,
  totals,
  totalRecipients,
  failedCount,
  skippedCount,
}: RecipientRosterTableProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [rows, setRows] = useState<RecipientEngagement[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [computing, setComputing] = useState(false);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');

  const serverFilter = useMemo(() => {
    switch (filter) {
      case 'opened':
      case 'clicked':
      case 'bounced':
      case 'complained':
      case 'unsubscribed':
        return { engaged: filter as RecipientEngageFilter };
      case 'failed':
        return { sendStatus: 'failed' as RecipientSendStatus };
      case 'skipped':
        return { sendStatus: 'skipped' as RecipientSendStatus };
      case 'all':
      default:
        return {};
    }
  }, [filter]);

  const fetchPage = useCallback(
    async (cursorParam?: string) => {
      setLoading(true);
      setError(null);
      try {
        const resp = await getRecipientEngagement(campaignId, {
          limit: PAGE_SIZE,
          cursor: cursorParam,
          ...serverFilter,
        });
        setComputing(resp.status === 'computing');
        setStale(Boolean(resp.stale));
        setTotal(resp.total);
        setCursor(resp.nextCursor);
        setRows(prev => (cursorParam ? [...prev, ...resp.recipients] : resp.recipients));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load recipients');
      } finally {
        setLoading(false);
      }
    },
    [campaignId, serverFilter],
  );

  useEffect(() => {
    setRows([]);
    setCursor(undefined);
    setExpanded(new Set());
    void fetchPage(undefined);
  }, [fetchPage]);

  const toggleExpanded = (recipientKey: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(recipientKey)) next.delete(recipientKey);
      else next.add(recipientKey);
      return next;
    });
  };

  const visibleRows = useMemo(() => {
    if (!searchTerm.trim()) return rows;
    const q = searchTerm.trim().toLowerCase();
    return rows.filter(r =>
      (r.leadName ?? '').toLowerCase().includes(q) ||
      (r.email ?? '').toLowerCase().includes(q),
    );
  }, [rows, searchTerm]);

  const handleExportCSV = () => {
    const header = [
      'Lead Name',
      'Email',
      'Send Status',
      'Max Engagement',
      'Delivered',
      'Opened',
      'Open Count',
      'First Opened',
      'Last Opened',
      'Clicked',
      'Click Count',
      'First Clicked',
      'Last Clicked',
      'Bounced',
      'Bounce Category',
      'Bounce Severity',
      'Complained',
      'Unsubscribed',
      'Clicked URLs',
    ].join(',');
    const rowsCsv = rows.map(r => {
      const cell = (v: unknown) => {
        if (v === null || v === undefined) return '';
        const str = String(v);
        return `"${str.replace(/"/g, '""')}"`;
      };
      return [
        cell(r.leadName ?? ''),
        cell(r.email ?? ''),
        cell(r.sendStatus),
        cell(r.maxEngagement),
        cell(r.delivered),
        cell(r.opened),
        cell(r.openCount),
        cell(r.firstOpenedAt ?? ''),
        cell(r.lastOpenedAt ?? ''),
        cell(r.clicked),
        cell(r.clickCount),
        cell(r.firstClickedAt ?? ''),
        cell(r.lastClickedAt ?? ''),
        cell(r.bounced),
        cell(r.bounceEnum ? BOUNCE_ENUM_LABELS[r.bounceEnum] : ''),
        cell(r.bounceSeverity ?? ''),
        cell(r.complained),
        cell(r.unsubscribed),
        cell((r.clickedUrls ?? []).join(' | ')),
      ].join(',');
    });
    const csv = [header, ...rowsCsv].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campaign-${campaignId}-recipients.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filterChips: Array<{ id: FilterMode; label: string; count: number | undefined; tone: string }> = [
    { id: 'all', label: 'All', count: totalRecipients, tone: 'gray' },
    { id: 'opened', label: 'Opened', count: totals.uniqueOpeners, tone: 'emerald' },
    { id: 'clicked', label: 'Clicked', count: totals.uniqueClickers, tone: 'violet' },
    { id: 'bounced', label: 'Bounced', count: totals.bouncedRecipients, tone: 'red' },
    { id: 'complained', label: 'Complained', count: totals.complainedRecipients, tone: 'orange' },
    { id: 'unsubscribed', label: 'Unsubscribed', count: totals.unsubscribedRecipients, tone: 'slate' },
    { id: 'failed', label: 'Failed', count: failedCount, tone: 'red' },
    { id: 'skipped', label: 'Skipped', count: skippedCount, tone: 'amber' },
  ];

  return (
    <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl overflow-hidden">
      {/* Header: title + search + CSV */}
      <div className="px-6 py-4 border-b border-gray-100 dark:border-dark-border flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Every recipient</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {total} shown{stale ? ' • rebuilding now, data may lag a few seconds' : ''}
          </p>
        </div>
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search name or email…"
            className="w-full pl-10 pr-3 py-1.5 rounded-md border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
          />
        </div>
        <button
          onClick={handleExportCSV}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgSecondary rounded-md"
        >
          <Download className="w-3.5 h-3.5" />
          CSV
        </button>
      </div>

      {/* Filter chips */}
      <div className="px-6 py-3 border-b border-gray-100 dark:border-dark-border flex items-center gap-2 overflow-x-auto">
        {filterChips.map(chip => {
          const active = filter === chip.id;
          const countLabel = chip.count === undefined ? '' : ` ${chip.count}`;
          return (
            <button
              key={chip.id}
              onClick={() => setFilter(chip.id)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                active
                  ? 'bg-brand-primary text-white'
                  : 'bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-border'
              }`}
            >
              {chip.label}
              {chip.count !== undefined && (
                <span className={`ml-1 ${active ? 'text-white/80' : 'text-gray-400 dark:text-gray-500'}`}>
                  {countLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div className="m-4 px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 rounded-lg text-sm text-red-700 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Empty / computing / populated */}
      {computing && rows.length === 0 && !error ? (
        <div className="flex items-center justify-center py-12 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Building engagement summary…
          </span>
        </div>
      ) : loading && rows.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="text-center py-12">
          <Mail className="w-10 h-10 mx-auto text-gray-300 dark:text-gray-600 mb-2" />
          <p className="text-gray-500 dark:text-gray-400 text-sm">No recipients match this filter.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-dark-bg">
                <th className="w-6" />
                <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Lead</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide hidden md:table-cell">Send</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Engagement</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide hidden lg:table-cell">Bounce reason</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide hidden sm:table-cell">Last activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
              {visibleRows.map(r => {
                const isExpanded = expanded.has(r.recipientKey);
                const maxCfg = MAX_BADGE[r.maxEngagement] ?? MAX_BADGE.not_processed;
                const MaxIcon = maxCfg.icon;
                const sendCfg = SEND_STATUS_BADGE[r.sendStatus] ?? SEND_STATUS_BADGE.not_processed;
                const lastActivity =
                  r.lastClickedAt ?? r.lastOpenedAt ?? r.bouncedAt ?? r.complainedAt ?? r.unsubscribedAt ?? r.deliveredAt ?? r.processedAt;
                return (
                  <>
                    <tr
                      key={r.recipientKey}
                      className="hover:bg-gray-50 dark:hover:bg-dark-bg cursor-pointer"
                      onClick={() => toggleExpanded(r.recipientKey)}
                    >
                      <td className="pl-4">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-gray-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-gray-400" />
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-gray-900 dark:text-white">
                          {r.leadName || '—'}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[240px]">
                          {r.email || ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${sendCfg.bg} ${sendCfg.text}`}>
                          {sendCfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${maxCfg.bg} ${maxCfg.text}`}>
                          <MaxIcon className="w-3 h-3" />
                          {maxCfg.label}
                        </span>
                        {r.openCount > 0 && (
                          <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                            {r.openCount} open{r.openCount === 1 ? '' : 's'}
                            {r.clickCount > 0 ? `, ${r.clickCount} click${r.clickCount === 1 ? '' : 's'}` : ''}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell text-gray-600 dark:text-gray-400">
                        {r.bounced ? bounceLabel(r.bounceEnum, r.bounceSeverity) : '—'}
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {formatDate(lastActivity)}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${r.recipientKey}-detail`} className="bg-gray-50/50 dark:bg-dark-bg/50">
                        <td />
                        <td colSpan={5} className="px-4 py-3">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                            <DetailCell label="First opened" value={formatDate(r.firstOpenedAt)} />
                            <DetailCell label="Last opened" value={formatDate(r.lastOpenedAt)} />
                            <DetailCell label="First clicked" value={formatDate(r.firstClickedAt)} />
                            <DetailCell label="Last clicked" value={formatDate(r.lastClickedAt)} />
                            <DetailCell label="Total opens" value={r.openCount} />
                            <DetailCell label="Total clicks" value={r.clickCount} />
                            <DetailCell label="Complained" value={r.complained ? 'Yes' : 'No'} />
                            <DetailCell label="Unsubscribed" value={r.unsubscribed ? 'Yes' : 'No'} />
                          </div>
                          {r.bounced && (
                            <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
                              <span className="font-medium">Bounce:</span> {bounceLabel(r.bounceEnum, r.bounceSeverity)} at {formatDate(r.bouncedAt)}
                            </p>
                          )}
                          {r.clickedUrls && r.clickedUrls.length > 0 && (
                            <div className="mt-3">
                              <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Clicked URLs</p>
                              <ul className="space-y-0.5">
                                {r.clickedUrls.map((u, i) => (
                                  <li key={i} className="text-xs text-gray-600 dark:text-gray-400 truncate max-w-full">
                                    {u}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {(r.failureReason || r.skipReason) && (
                            <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
                              <span className="font-medium">{r.failureReason ? 'Failure' : 'Skip'} reason:</span> {r.failureReason || r.skipReason}
                            </p>
                          )}
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Footer: load more */}
      {cursor && !loading && (
        <div className="px-6 py-3 border-t border-gray-100 dark:border-dark-border flex items-center justify-between">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Showing {rows.length} of {total}
          </span>
          <button
            onClick={() => void fetchPage(cursor)}
            className="px-3 py-1.5 text-xs bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgSecondary"
          >
            Load more
          </button>
        </div>
      )}
    </div>
  );
}

function DetailCell({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-gray-500 dark:text-gray-400">{label}</p>
      <p className="text-gray-800 dark:text-gray-200 font-medium">{value}</p>
    </div>
  );
}
