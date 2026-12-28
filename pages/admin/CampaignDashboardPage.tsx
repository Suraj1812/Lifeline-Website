/**
 * Campaign Dashboard Page
 * Lists all email campaigns with status filter tabs.
 * Clicking a campaign row expands an inline detail view with results,
 * error summary, retry/cancel actions, and CSV export.
 */
import { useState, useEffect, useCallback } from 'react';
import {
  Send,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Ban,
  Download,
  RefreshCw,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Search,
  Mail,
  MailOpen,
  MousePointerClick,
  AlertOctagon,
  UserX,
  Loader2,
  ArrowRight,
  PauseCircle,
  Play,
  ShieldOff,
  Pencil,
} from 'lucide-react';
import {
  listCampaigns,
  getCampaignResults,
  getCampaignErrorSummary,
  cancelCampaign,
  retryCampaignFailed,
  getCampaignEngagement,
  resumeCampaign,
  getCampaignBounced,
  suppressCampaignBounced,
  getBouncedLeads,
  suppressLeads,
  correctLeadEmail,
} from '../../services/emailCampaignService';
import type { EmailCampaign, EmailCampaignResult, CampaignStatus, CampaignEngagement, RecipientEngageFilter, BouncedRecipient, BouncedLeadRow } from '../../types/emailCampaign';
import { useToast } from '../../contexts/ToastContext';
import { useFeatureFlag } from '../../services/adminBootstrap';
import { formatRate } from '../../services/rateFormatter';
import RecipientListModal from '../../components/admin/crm/RecipientListModal';
import RecipientRosterTable from '../../components/admin/crm/RecipientRosterTable';
import CampaignWaves from '../../components/admin/crm/CampaignWaves';

// ---------------------------------------------------------------------------
// Constants & helpers
// ---------------------------------------------------------------------------

const PAGE_SIZE = 50;

type StatusFilterTab = 'all' | CampaignStatus;

const STATUS_TABS: Array<{ id: StatusFilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'processing', label: 'Processing' },
  { id: 'paused', label: 'Paused' },
  { id: 'completed', label: 'Completed' },
  { id: 'failed', label: 'Failed' },
  { id: 'cancelled', label: 'Cancelled' },
];

interface StatusBadgeConfig {
  label: string;
  bg: string;
  text: string;
  icon: typeof CheckCircle;
}

const STATUS_CONFIG: Record<CampaignStatus, StatusBadgeConfig> = {
  queued: {
    label: 'Queued',
    bg: 'bg-blue-100 dark:bg-blue-900/30',
    text: 'text-blue-700 dark:text-blue-400',
    icon: Clock,
  },
  scheduled: {
    label: 'Scheduled',
    bg: 'bg-purple-100 dark:bg-purple-900/30',
    text: 'text-purple-700 dark:text-purple-400',
    icon: Clock,
  },
  processing: {
    label: 'Processing',
    bg: 'bg-blue-100 dark:bg-blue-900/30',
    text: 'text-blue-700 dark:text-blue-400',
    icon: RefreshCw,
  },
  paused: {
    label: 'Paused',
    bg: 'bg-orange-100 dark:bg-orange-900/30',
    text: 'text-orange-700 dark:text-orange-400',
    icon: PauseCircle,
  },
  completed: {
    label: 'Completed',
    bg: 'bg-green-100 dark:bg-green-900/30',
    text: 'text-green-700 dark:text-green-400',
    icon: CheckCircle,
  },
  completed_with_errors: {
    label: 'Completed w/ Errors',
    bg: 'bg-amber-100 dark:bg-amber-900/30',
    text: 'text-amber-700 dark:text-amber-400',
    icon: AlertTriangle,
  },
  failed: {
    label: 'Failed',
    bg: 'bg-red-100 dark:bg-red-900/30',
    text: 'text-red-700 dark:text-red-400',
    icon: XCircle,
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-gray-100 dark:bg-gray-800',
    text: 'text-gray-600 dark:text-gray-400',
    icon: Ban,
  },
};

const RESULT_STATUS_CONFIG = {
  sent: { label: 'Sent', bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-400' },
  failed: { label: 'Failed', bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400' },
  skipped: { label: 'Skipped', bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-700 dark:text-amber-400' },
};

function formatDate(val: any): string {
  if (!val) return '—';
  // Handle Firestore Timestamp objects (from older campaigns)
  const date = val._seconds ? new Date(val._seconds * 1000) : new Date(val);
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: CampaignStatus }) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status || 'Unknown',
    bg: 'bg-gray-100 dark:bg-gray-800',
    text: 'text-gray-600 dark:text-gray-400',
    icon: AlertTriangle,
  };
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}

function ResultStatusBadge({ status }: { status: 'sent' | 'failed' | 'skipped' }) {
  const cfg = RESULT_STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      {cfg.label}
    </span>
  );
}

type EngagementTone = 'blue' | 'emerald' | 'violet' | 'red' | 'orange' | 'slate';

const ENGAGEMENT_TONE: Record<EngagementTone, { bg: string; icon: string; text: string; accent: string; ring: string }> = {
  blue:    { bg: 'bg-blue-50 dark:bg-blue-900/20',       icon: 'text-blue-500 dark:text-blue-400',       text: 'text-blue-700 dark:text-blue-300',     accent: 'text-blue-600 dark:text-blue-400',     ring: 'hover:ring-blue-300 dark:hover:ring-blue-700' },
  emerald: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', icon: 'text-emerald-500 dark:text-emerald-400', text: 'text-emerald-700 dark:text-emerald-300', accent: 'text-emerald-600 dark:text-emerald-400', ring: 'hover:ring-emerald-300 dark:hover:ring-emerald-700' },
  violet:  { bg: 'bg-violet-50 dark:bg-violet-900/20',   icon: 'text-violet-500 dark:text-violet-400',   text: 'text-violet-700 dark:text-violet-300', accent: 'text-violet-600 dark:text-violet-400', ring: 'hover:ring-violet-300 dark:hover:ring-violet-700' },
  red:     { bg: 'bg-red-50 dark:bg-red-900/20',         icon: 'text-red-500 dark:text-red-400',         text: 'text-red-700 dark:text-red-300',       accent: 'text-red-600 dark:text-red-400',       ring: 'hover:ring-red-300 dark:hover:ring-red-700' },
  orange:  { bg: 'bg-orange-50 dark:bg-orange-900/20',   icon: 'text-orange-500 dark:text-orange-400',   text: 'text-orange-700 dark:text-orange-300', accent: 'text-orange-600 dark:text-orange-400', ring: 'hover:ring-orange-300 dark:hover:ring-orange-700' },
  slate:   { bg: 'bg-slate-100 dark:bg-slate-800/50',    icon: 'text-slate-500 dark:text-slate-400',     text: 'text-slate-700 dark:text-slate-300',   accent: 'text-slate-600 dark:text-slate-400',   ring: 'hover:ring-slate-300 dark:hover:ring-slate-700' },
};

interface EngagementCardProps {
  icon: React.ComponentType<{ className?: string }>;
  value: string;
  label: string;
  sub?: string;
  tone: EngagementTone;
  onClick?: () => void;
}

function EngagementCard({ icon: Icon, value, label, sub, tone, onClick }: EngagementCardProps) {
  const t = ENGAGEMENT_TONE[tone];
  return (
    <button
      onClick={onClick}
      aria-label={`${label}: ${value}. ${sub ? sub + '.' : ''} Tap to see who.`}
      className={`relative text-left p-4 rounded-xl ${t.bg} border border-transparent hover:border-gray-200 dark:hover:border-dark-border hover:ring-2 ${t.ring} transition-all group`}
    >
      <div className="flex items-start justify-between mb-2">
        <Icon className={`w-5 h-5 ${t.icon}`} />
        <ArrowRight className={`w-4 h-4 text-gray-300 dark:text-gray-600 group-hover:${t.accent.replace('text-', 'text-')} transition-colors opacity-0 group-hover:opacity-100`} />
      </div>
      <p className={`text-2xl font-semibold leading-tight ${t.accent}`}>{value}</p>
      <p className={`text-xs font-medium mt-1 ${t.text}`}>{label}</p>
      {sub && (
        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">{sub}</p>
      )}
    </button>
  );
}

/**
 * Inline performance chips on the campaigns list — reads the write-through
 * engagement counters already on the campaign doc. No extra fetch. Dash '—'
 * when we don't have the data yet (pre-Phase-2B campaigns, or not-yet-sent).
 */
function PerformanceCell({ campaign }: { campaign: any }) {
  const eng = (campaign.engagement ?? {}) as any;
  const delivered = Number(eng.email_delivered?.count ?? 0);
  const opened = Number(eng.email_opened?.count ?? 0);
  const botOpens = Number(eng.botOpens?.count ?? 0);
  const clicked = Number(eng.email_clicked?.count ?? 0);
  const bounced = Number(eng.email_bounced?.count ?? 0);
  const uniqueOpeners = Array.isArray(eng.uniqueLeadsOpened) ? eng.uniqueLeadsOpened.length : Math.max(0, opened - botOpens);
  const uniqueClickers = Array.isArray(eng.uniqueLeadsClicked) ? eng.uniqueLeadsClicked.length : clicked;

  if (!delivered && !opened && !clicked && !bounced) {
    return <span className="text-xs text-gray-400 dark:text-gray-500">—</span>;
  }

  const openRate = delivered > 0 ? (uniqueOpeners / delivered) * 100 : null;
  const clickRate = delivered > 0 ? (uniqueClickers / delivered) * 100 : null;
  const bounceRate = (campaign.totalLeads ?? 0) > 0 ? (bounced / campaign.totalLeads) * 100 : null;

  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
        <MailOpen className="w-3 h-3" />
        {formatRate(openRate)}
      </span>
      <span className="inline-flex items-center gap-1 text-violet-600 dark:text-violet-400">
        <MousePointerClick className="w-3 h-3" />
        {formatRate(clickRate)}
      </span>
      {bounced > 0 && (
        <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
          <XCircle className="w-3 h-3" />
          {formatRate(bounceRate)}
        </span>
      )}
    </div>
  );
}

function ProgressBar({ sent, failed, skipped, total }: { sent: number; failed: number; skipped: number; total: number }) {
  const safeTotal = total || 1;
  const sentPct = Math.round((sent / safeTotal) * 100);
  const failedPct = Math.round((failed / safeTotal) * 100);
  const skippedPct = Math.round((skipped / safeTotal) * 100);

  return (
    <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden flex">
      <div className="h-full bg-green-500" style={{ width: `${sentPct}%` }} title={`Sent: ${sent}`} />
      <div className="h-full bg-amber-400" style={{ width: `${skippedPct}%` }} title={`Skipped: ${skipped}`} />
      <div className="h-full bg-red-500" style={{ width: `${failedPct}%` }} title={`Failed: ${failed}`} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Detail View
// ---------------------------------------------------------------------------

interface DetailViewProps {
  campaign: EmailCampaign;
  onBack: () => void;
  onRetrySuccess: (newCampaignId: string) => void;
  onCancelSuccess: () => void;
}

function DetailView({ campaign, onBack, onRetrySuccess, onCancelSuccess }: DetailViewProps) {
  const toast = useToast();
  const v2Enabled = useFeatureFlag('campaign_dashboard_v2');
  const [results, setResults] = useState<EmailCampaignResult[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [resultsPage, setResultsPage] = useState(0);
  const [resultsFilter, setResultsFilter] = useState<'all' | 'sent' | 'failed' | 'skipped'>('all');
  const [loadingResults, setLoadingResults] = useState(true);
  const [errorSummary, setErrorSummary] = useState<Record<string, number>>({});
  const [loadingErrors, setLoadingErrors] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [engagement, setEngagement] = useState<CampaignEngagement | null>(null);

  // Bounced-recipient cleanup panel (lazy-loaded).
  const [bounced, setBounced] = useState<BouncedRecipient[] | null>(null);
  const [bouncedSummary, setBouncedSummary] = useState<{ total: number; suppressed: number } | null>(null);
  const [loadingBounced, setLoadingBounced] = useState(false);
  const [suppressing, setSuppressing] = useState(false);

  // V2 drilldown modal state — which metric was clicked (if any).
  const [drilldown, setDrilldown] = useState<
    | { kind: 'engaged'; engaged: RecipientEngageFilter; title: string; cardValue?: number }
    | { kind: 'url'; urlHash: string; title: string; cardValue?: number }
    | null
  >(null);

  useEffect(() => {
    if (['completed', 'completed_with_errors'].includes(campaign.status)) {
      getCampaignEngagement(campaign.id)
        .then(data => setEngagement(data.engagement))
        .catch(() => {});
    } else {
      setEngagement(null);
    }
  }, [campaign.id, campaign.status]);

  const canRetry = campaign.failed > 0;
  const canCancel = ['processing', 'scheduled', 'queued'].includes(campaign.status);
  const canResume = campaign.status === 'paused';

  const loadResults = useCallback(async (filter: string, page: number) => {
    setLoadingResults(true);
    try {
      const data = await getCampaignResults(campaign.id, {
        status: filter === 'all' ? undefined : filter,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      if (page === 0) {
        setResults(data.items);
      } else {
        setResults(prev => [...prev, ...data.items]);
      }
      setTotal(data.total);
      setHasMore(data.hasMore);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load results';
      toast.error('Load failed', msg);
    } finally {
      setLoadingResults(false);
    }
  }, [campaign.id, toast]);

  const loadErrorSummary = useCallback(async () => {
    setLoadingErrors(true);
    try {
      const data = await getCampaignErrorSummary(campaign.id);
      setErrorSummary(data.errors);
    } catch {
      // Non-critical — just skip
    } finally {
      setLoadingErrors(false);
    }
  }, [campaign.id]);

  useEffect(() => {
    loadResults('all', 0);
    loadErrorSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.id]);

  const handleFilterChange = (filter: 'all' | 'sent' | 'failed' | 'skipped') => {
    setResultsFilter(filter);
    setResultsPage(0);
    loadResults(filter, 0);
  };

  const handleLoadMore = () => {
    const nextPage = resultsPage + 1;
    setResultsPage(nextPage);
    loadResults(resultsFilter, nextPage);
  };

  const handleRetry = async () => {
    if (!window.confirm('Retry all failed recipients? This will create a new campaign.')) return;
    setRetrying(true);
    try {
      const result = await retryCampaignFailed(campaign.id);
      toast.success('Retry started', `New campaign created for ${result.totalLeads} failed recipients.`);
      onRetrySuccess(result.campaignId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Retry failed';
      toast.error('Retry failed', msg);
    } finally {
      setRetrying(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Cancel this campaign? Emails already sent will not be recalled.')) return;
    setCancelling(true);
    try {
      await cancelCampaign(campaign.id);
      toast.success('Campaign cancelled');
      onCancelSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Cancel failed';
      toast.error('Cancel failed', msg);
    } finally {
      setCancelling(false);
    }
  };

  const handleResume = async () => {
    if (!window.confirm('Resume this campaign? It will send ONLY to recipients who were never attempted — anyone already sent to is skipped.')) return;
    setResuming(true);
    try {
      const r = await resumeCampaign(campaign.id);
      if (r.resumed) {
        toast.success('Campaign resumed', `Sending to ${r.remaining} remaining recipient(s); ${r.alreadyProcessed} already processed were skipped.`);
      } else {
        toast.success('Nothing to resume', r.message || 'All recipients already processed.');
      }
      onCancelSuccess(); // refresh + return to list (shows live processing status)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Resume failed';
      toast.error('Resume failed', msg);
    } finally {
      setResuming(false);
    }
  };

  const loadBounced = async () => {
    setLoadingBounced(true);
    try {
      const data = await getCampaignBounced(campaign.id);
      setBounced(data.items);
      setBouncedSummary({ total: data.total, suppressed: data.suppressed });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load bounced recipients';
      toast.error('Load failed', msg);
    } finally {
      setLoadingBounced(false);
    }
  };

  const handleSuppressBounced = async () => {
    if (!window.confirm('Suppress all bounced recipients for this campaign? They will be excluded from all future emails.')) return;
    setSuppressing(true);
    try {
      const r = await suppressCampaignBounced(campaign.id);
      toast.success('Suppressed', `${r.suppressed} recipient(s) suppressed.`);
      await loadBounced();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Suppress failed';
      toast.error('Suppress failed', msg);
    } finally {
      setSuppressing(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      // Fetch all results (no limit)
      const allPages: EmailCampaignResult[] = [];
      let offset = 0;
      const batchSize = 500;
      let more = true;

      while (more) {
        const data = await getCampaignResults(campaign.id, {
          status: resultsFilter === 'all' ? undefined : resultsFilter,
          limit: batchSize,
          offset,
        });
        allPages.push(...data.items);
        more = data.hasMore;
        offset += batchSize;
      }

      const header = 'Lead Name,Email,Status,Error,Timestamp';
      const rows = allPages.map(r => {
        const name = `"${(r.leadName || '').replace(/"/g, '""')}"`;
        const email = `"${(r.email || '').replace(/"/g, '""')}"`;
        const error = `"${((r.error || r.skipReason) || '').replace(/"/g, '""')}"`;
        const ts = `"${r.processedAt || ''}"`;
        return `${name},${email},${r.status},${error},${ts}`;
      });

      const csv = [header, ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `campaign-${campaign.id}-results.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Export failed';
      toast.error('Export failed', msg);
    }
  };

  const errorEntries = (Object.entries(errorSummary) as [string, number][]).sort(([, a], [, b]) => b - a);
  const processed = campaign.sent + campaign.failed + campaign.skipped;

  return (
    <div className="space-y-6">
      {/* Back + Title */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to campaigns
        </button>
        <div className="flex items-center gap-2">
          {canResume && (
            <button
              onClick={handleResume}
              disabled={resuming}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors disabled:opacity-60"
            >
              {resuming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              Resume
            </button>
          )}
          {canRetry && (
            <button
              onClick={handleRetry}
              disabled={retrying}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition-colors disabled:opacity-60"
            >
              {retrying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Retry Failed
            </button>
          )}
          {canCancel && (
            <button
              onClick={handleCancel}
              disabled={cancelling}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors disabled:opacity-60"
            >
              {cancelling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ban className="w-3.5 h-3.5" />}
              Cancel
            </button>
          )}
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Campaign Metadata */}
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">{campaign.subject}</h2>
            {campaign.templateName && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Template: <span className="font-medium text-gray-700 dark:text-gray-300">{campaign.templateName}</span>
              </p>
            )}
          </div>
          <StatusBadge status={campaign.status} />
        </div>

        {campaign.waveState && (
          <div className="mb-4 rounded-lg bg-gray-50 dark:bg-dark-bgTertiary p-3">
            <CampaignWaves campaign={campaign} />
            {campaign.pausedBy === 'wave-check' && campaign.pausedReason && (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">Held: {campaign.pausedReason}</p>
            )}
            {campaign.includeInactive && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Inactive people included by {campaign.includeInactiveBy || 'unknown'} ({campaign.inactiveIncluded ?? 0}).
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-gray-500 dark:text-gray-400 mb-0.5">Created by</p>
            <p className="font-medium text-gray-900 dark:text-white">{campaign.createdByName || campaign.createdBy}</p>
          </div>
          <div>
            <p className="text-gray-500 dark:text-gray-400 mb-0.5">Created</p>
            <p className="font-medium text-gray-900 dark:text-white">{formatShortDate(campaign.createdAt)}</p>
          </div>
          {campaign.startedAt && (
            <div>
              <p className="text-gray-500 dark:text-gray-400 mb-0.5">Started</p>
              <p className="font-medium text-gray-900 dark:text-white">{formatDate(campaign.startedAt)}</p>
            </div>
          )}
          {campaign.completedAt && (
            <div>
              <p className="text-gray-500 dark:text-gray-400 mb-0.5">Completed</p>
              <p className="font-medium text-gray-900 dark:text-white">{formatDate(campaign.completedAt)}</p>
            </div>
          )}
          {campaign.scheduledAt && !campaign.startedAt && (
            <div>
              <p className="text-gray-500 dark:text-gray-400 mb-0.5">Scheduled for</p>
              <p className="font-medium text-gray-900 dark:text-white">{formatDate(campaign.scheduledAt)}</p>
            </div>
          )}
        </div>
      </div>

      {/* Progress Summary */}
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Progress</h3>
        <div className="mb-3">
          <ProgressBar
            sent={campaign.sent}
            failed={campaign.failed}
            skipped={campaign.skipped}
            total={campaign.totalLeads}
          />
        </div>
        <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-4">
          <span>{processed} of {campaign.totalLeads} processed</span>
          {campaign.totalLeads > 0 && (
            <span className="ml-1">({Math.round((processed / campaign.totalLeads) * 100)}%)</span>
          )}
          {campaign.totalLeads - processed > 0 && (
            <span className="ml-2 px-1.5 py-0.5 rounded bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-300 font-medium">
              {campaign.totalLeads - processed} remaining
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center p-3 bg-green-50 dark:bg-green-900/10 rounded-lg">
            <p className="text-2xl font-bold text-green-600 dark:text-green-400">{campaign.sent}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Sent</p>
          </div>
          <div className="text-center p-3 bg-red-50 dark:bg-red-900/10 rounded-lg">
            <p className="text-2xl font-bold text-red-600 dark:text-red-400">{campaign.failed}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Failed</p>
          </div>
          <div className="text-center p-3 bg-amber-50 dark:bg-amber-900/10 rounded-lg">
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{campaign.skipped}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Skipped</p>
          </div>
        </div>
      </div>

      {/* Bounced recipients — cleanup */}
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6">
        <div className="flex items-center justify-between gap-3 mb-1">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
            <ShieldOff className="w-4 h-4 text-red-500" />
            Bounced recipients
          </h3>
          {bounced === null ? (
            <button
              onClick={loadBounced}
              disabled={loadingBounced}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg rounded-lg transition-colors disabled:opacity-60"
            >
              {loadingBounced && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              View bounced
            </button>
          ) : (
            bouncedSummary && bouncedSummary.total - bouncedSummary.suppressed > 0 && (
              <button
                onClick={handleSuppressBounced}
                disabled={suppressing}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors disabled:opacity-60"
              >
                {suppressing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldOff className="w-3.5 h-3.5" />}
                Suppress all bounced
              </button>
            )
          )}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-500 mb-3">
          Addresses that bounced from this campaign. Permanent bounces are auto-suppressed already; use this to catch the rest.
        </p>
        {bounced !== null && (
          bounced.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">No bounces recorded for this campaign.</p>
          ) : (
            <>
              {bouncedSummary && (
                <p className="text-xs text-gray-600 dark:text-gray-300 mb-2">
                  {bouncedSummary.total} bounced · {bouncedSummary.suppressed} already suppressed · {bouncedSummary.total - bouncedSummary.suppressed} to clean
                </p>
              )}
              <div className="max-h-64 overflow-y-auto border border-gray-100 dark:border-dark-border rounded-lg divide-y divide-gray-100 dark:divide-dark-border">
                {bounced.map((b) => (
                  <div key={b.leadId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 dark:text-white truncate">{b.email}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {b.leadName}{b.bounceEnum ? ` · ${b.bounceEnum}` : ''}{b.severity ? ` · ${b.severity}` : ''}
                      </p>
                    </div>
                    {b.alreadySuppressed ? (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 dark:bg-dark-bg text-gray-500 dark:text-gray-400 whitespace-nowrap">Suppressed</span>
                    ) : (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 whitespace-nowrap">Active</span>
                    )}
                  </div>
                ))}
              </div>
            </>
          )
        )}
      </div>

      {/* Engagement Metrics — V1 or V2 depending on feature flag */}
      {engagement && (
        v2Enabled ? (
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Engagement</h3>
              <span className="text-xs text-gray-400 dark:text-gray-500">Tap any card to see who</span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-500 mb-4">
              Unique-recipient metrics. Rate = unique people / delivered.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              <EngagementCard
                icon={Mail}
                value={String(engagement.deliveredRecipients)}
                label="Delivered"
                sub={engagement.deliveredRecipients > 0 ? 'Successfully received' : undefined}
                tone="blue"
                onClick={() =>
                  setDrilldown({
                    kind: 'engaged',
                    engaged: 'opened',
                    title: `Openers of the ${engagement.deliveredRecipients} delivered`,
                    cardValue: engagement.uniqueOpeners,
                  })
                }
              />
              <EngagementCard
                icon={MailOpen}
                value={formatRate(engagement.uniqueOpenRate)}
                label="Unique Open Rate"
                sub={`${engagement.uniqueOpeners} openers · ${engagement.totalOpens} total opens`}
                tone="emerald"
                onClick={() =>
                  setDrilldown({
                    kind: 'engaged',
                    engaged: 'opened',
                    title: `Unique openers (${engagement.uniqueOpeners})`,
                    cardValue: engagement.uniqueOpeners,
                  })
                }
              />
              <EngagementCard
                icon={MousePointerClick}
                value={formatRate(engagement.uniqueClickRate)}
                label="Unique Click Rate"
                sub={`${engagement.uniqueClickers} clickers · ${engagement.totalClicks} total clicks`}
                tone="violet"
                onClick={() =>
                  setDrilldown({
                    kind: 'engaged',
                    engaged: 'clicked',
                    title: `Unique clickers (${engagement.uniqueClickers})`,
                    cardValue: engagement.uniqueClickers,
                  })
                }
              />
              <EngagementCard
                icon={XCircle}
                value={String(engagement.bouncedRecipients)}
                label="Bounced"
                sub={engagement.bouncedRecipients > 0 ? 'See reasons →' : 'None'}
                tone="red"
                onClick={() =>
                  setDrilldown({
                    kind: 'engaged',
                    engaged: 'bounced',
                    title: `Bounced recipients (${engagement.bouncedRecipients})`,
                    cardValue: engagement.bouncedRecipients,
                  })
                }
              />
              {engagement.complainedRecipients > 0 && (
                <EngagementCard
                  icon={AlertOctagon}
                  value={String(engagement.complainedRecipients)}
                  label="Complaints"
                  sub="Marked as spam"
                  tone="orange"
                  onClick={() =>
                    setDrilldown({
                      kind: 'engaged',
                      engaged: 'complained',
                      title: `Complaints (${engagement.complainedRecipients})`,
                      cardValue: engagement.complainedRecipients,
                    })
                  }
                />
              )}
              {engagement.unsubscribedRecipients > 0 && (
                <EngagementCard
                  icon={UserX}
                  value={String(engagement.unsubscribedRecipients)}
                  label="Unsubscribed"
                  sub="Opted out"
                  tone="slate"
                  onClick={() =>
                    setDrilldown({
                      kind: 'engaged',
                      engaged: 'unsubscribed',
                      title: `Unsubscribed (${engagement.unsubscribedRecipients})`,
                      cardValue: engagement.unsubscribedRecipients,
                    })
                  }
                />
              )}
            </div>

            {engagement.botOpens > 0 && (
              <p className="text-xs text-gray-400 dark:text-gray-500 mb-4">
                {engagement.botOpens} bot/proxy opens filtered out of unique counts
              </p>
            )}

            {engagement.clickedUrls.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Most-clicked links</h4>
                <div className="divide-y divide-gray-100 dark:divide-dark-border">
                  {engagement.clickedUrls.map((item, i) => (
                    <button
                      key={i}
                      onClick={() =>
                        item.urlHash && setDrilldown({
                          kind: 'url',
                          urlHash: item.urlHash,
                          title: `Clickers of ${item.url}`,
                          cardValue: item.count,
                        })
                      }
                      disabled={!item.urlHash}
                      className="w-full flex items-center justify-between gap-4 py-2 px-1 text-sm hover:bg-gray-50 dark:hover:bg-dark-bg disabled:cursor-default disabled:hover:bg-transparent text-left group"
                    >
                      <span className="text-gray-600 dark:text-gray-400 truncate flex-1">{item.url}</span>
                      <span className="text-gray-900 dark:text-white font-medium">{item.count}</span>
                      {item.urlHash && (
                        <ArrowRight className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600 group-hover:text-gray-500 dark:group-hover:text-gray-400 transition-colors" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Engagement</h3>
            <p className="text-xs text-gray-400 dark:text-gray-500 mb-4">Updates as recipients interact with the email</p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{engagement.delivered}</p>
                <p className="text-xs text-blue-700 dark:text-blue-500">Delivered</p>
              </div>
              <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">{engagement.openRate}%</p>
                <p className="text-xs text-green-700 dark:text-green-500">Open Rate ({engagement.opened})</p>
              </div>
              <div className="text-center p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">{engagement.clickRate}%</p>
                <p className="text-xs text-purple-700 dark:text-purple-500">Click Rate ({engagement.clicked})</p>
              </div>
              <div className="text-center p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <p className="text-2xl font-bold text-red-600 dark:text-red-400">{engagement.bounced}</p>
                <p className="text-xs text-red-700 dark:text-red-500">Bounced</p>
              </div>
            </div>

            {engagement.botOpens > 0 && (
              <p className="text-xs text-gray-400 dark:text-gray-500 mb-4">
                {engagement.botOpens} bot/proxy opens filtered out
              </p>
            )}

            {engagement.clickedUrls.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Clicked Links</h4>
                <div className="space-y-1">
                  {engagement.clickedUrls.map((item, i) => (
                    <div key={i} className="flex items-center justify-between text-sm py-1 border-b border-gray-100 dark:border-dark-border last:border-0">
                      <span className="text-gray-600 dark:text-gray-400 truncate max-w-md">{item.url}</span>
                      <span className="text-gray-900 dark:text-white font-medium ml-4">{item.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      )}

      {drilldown && (
        <RecipientListModal
          open={drilldown !== null}
          onClose={() => setDrilldown(null)}
          campaignId={campaign.id}
          title={drilldown.title}
          cardValue={drilldown.cardValue}
          engaged={drilldown.kind === 'engaged' ? drilldown.engaged : undefined}
          urlHash={drilldown.kind === 'url' ? drilldown.urlHash : undefined}
        />
      )}

      {/* Error Summary */}
      {!loadingErrors && errorEntries.length > 0 && (
        <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 dark:border-dark-border">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Error Summary</h3>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-dark-bg">
                <th className="px-6 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Error</th>
                <th className="px-6 py-2.5 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Count</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
              {errorEntries.map(([error, count]) => (
                <tr key={error} className="hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors">
                  <td className="px-6 py-3 text-gray-700 dark:text-gray-300 font-mono text-xs">{error}</td>
                  <td className="px-6 py-3 text-right font-medium text-red-600 dark:text-red-400">{count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Recipient Roster — V2 */}
      {v2Enabled && engagement ? (
        <RecipientRosterTable
          campaignId={campaign.id}
          totalRecipients={campaign.totalLeads}
          failedCount={campaign.failed}
          skippedCount={campaign.skipped}
          totals={{
            deliveredRecipients: engagement.deliveredRecipients,
            uniqueOpeners: engagement.uniqueOpeners,
            uniqueClickers: engagement.uniqueClickers,
            bouncedRecipients: engagement.bouncedRecipients,
            complainedRecipients: engagement.complainedRecipients,
            unsubscribedRecipients: engagement.unsubscribedRecipients,
          }}
        />
      ) : (
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-dark-border flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Results</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{total} total</p>
          </div>
          {/* Results filter tabs */}
          <div className="flex items-center gap-1">
            {(['all', 'sent', 'failed', 'skipped'] as const).map(f => (
              <button
                key={f}
                onClick={() => handleFilterChange(f)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors
                  ${resultsFilter === f
                    ? 'bg-brand-primary text-white'
                    : 'bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-border'
                  }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {loadingResults && results.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : results.length === 0 ? (
          <div className="text-center py-12">
            <Mail className="w-10 h-10 mx-auto text-gray-300 dark:text-gray-600 mb-2" />
            <p className="text-gray-500 dark:text-gray-400 text-sm">No results found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-dark-bg">
                    <th className="px-6 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Lead Name</th>
                    <th className="px-6 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Email</th>
                    <th className="px-6 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Status</th>
                    <th className="px-6 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Error / Reason</th>
                    <th className="px-6 py-2.5 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
                  {results.map((r, idx) => (
                    <tr key={r.id || `${r.leadId}-${idx}`} className="hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors">
                      <td className="px-6 py-3 font-medium text-gray-900 dark:text-white whitespace-nowrap">
                        {r.leadName || '—'}
                      </td>
                      <td className="px-6 py-3 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {r.email}
                      </td>
                      <td className="px-6 py-3">
                        <ResultStatusBadge status={r.status} />
                      </td>
                      <td className="px-6 py-3 text-gray-500 dark:text-gray-400 max-w-xs truncate">
                        {r.error || r.skipReason || '—'}
                      </td>
                      <td className="px-6 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {r.processedAt ? formatDate(r.processedAt) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {hasMore && (
              <div className="px-6 py-4 border-t border-gray-100 dark:border-dark-border flex items-center justify-between">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Showing {results.length} of {total}
                </p>
                <button
                  onClick={handleLoadMore}
                  disabled={loadingResults}
                  className="flex items-center gap-1.5 px-4 py-2 text-sm bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgSecondary rounded-lg transition-colors disabled:opacity-60"
                >
                  {loadingResults ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Load more
                </button>
              </div>
            )}
          </>
        )}
      </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

// Common typo domains → the address the sender almost certainly meant. Used to
// pre-fill the inline "fix email" editor so a gmial.com → gmail.com correction
// is one click.
const TYPO_FIX: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gnail.com': 'gmail.com',
  'gmail.cm': 'gmail.com', 'gmaill.com': 'gmail.com', 'gmali.com': 'gmail.com', 'gmail.con': 'gmail.com',
  'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com', 'yahoo.co': 'yahoo.com', 'ymail.con': 'ymail.com',
  'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outloo.com': 'outlook.com', 'iclould.com': 'icloud.com', 'iclud.com': 'icloud.com',
};
function suggestEmailFix(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 0) return email;
  const domain = email.slice(at + 1).toLowerCase();
  return TYPO_FIX[domain] ? `${email.slice(0, at)}@${TYPO_FIX[domain]}` : email;
}

// ---------------------------------------------------------------------------
// Bounce Cleanup panel — account-wide list of addresses that bounced
// (permanent) but are still active, so they keep being re-emailed. Lets the
// admin suppress them in bulk OR fix typo'd addresses inline.
// ---------------------------------------------------------------------------
function BouncedCleanupPanel() {
  const toast = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [data, setData] = useState<{ items: BouncedLeadRow[]; needsCleanup: number; alreadySuppressed: number; totalPermanentBouncers: number; windowDays: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suppressing, setSuppressing] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await getBouncedLeads(30);
      setData(d);
      setSelected(new Set());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load bounced addresses');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = (id: string) => setSelected(prev => {
    const n = new Set(prev);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });
  const allSelected = !!data && data.items.length > 0 && selected.size === data.items.length;
  const toggleAll = () => {
    if (!data) return;
    setSelected(allSelected ? new Set() : new Set(data.items.map(i => i.leadId)));
  };

  const suppress = async (ids: string[]) => {
    if (ids.length === 0) return;
    if (!window.confirm(`Suppress ${ids.length} address(es)? They will be excluded from all future emails.`)) return;
    setSuppressing(true);
    try {
      const r = await suppressLeads(ids);
      toast.success('Cleaned', `${r.suppressed} address(es) suppressed — they won't be emailed again.`);
      await load();
    } catch (e: unknown) {
      toast.error('Suppress failed', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSuppressing(false);
    }
  };

  const startEdit = (row: BouncedLeadRow) => {
    setEditingId(row.leadId);
    setEditValue(suggestEmailFix(row.email)); // pre-fill the likely correction
  };
  const saveEmail = async (leadId: string) => {
    const email = editValue.trim();
    if (!email) return;
    setSavingEmail(true);
    try {
      await correctLeadEmail(leadId, email);
      toast.success('Email corrected', `Updated to ${email} and re-activated for sending.`);
      setEditingId(null);
      await load();
    } catch (e: unknown) {
      toast.error('Could not fix email', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSavingEmail(false);
    }
  };

  return (
    <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6">
      <div className="flex items-start justify-between gap-3 mb-1">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
            <ShieldOff className="w-4 h-4 text-red-500" />
            Bounce Cleanup
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
            Addresses that bounced permanently (last 30 days) but are still active — they keep getting emailed and re-bouncing. Suppress them to protect your sender reputation.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg rounded-lg transition-colors disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Refresh
          </button>
          {data && data.needsCleanup > 0 && (
            <>
              {selected.size > 0 && (
                <button
                  onClick={() => suppress([...selected])}
                  disabled={suppressing}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition-colors disabled:opacity-60"
                >
                  {suppressing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldOff className="w-3.5 h-3.5" />}
                  Suppress selected ({selected.size})
                </button>
              )}
              <button
                onClick={() => suppress(data.items.map(i => i.leadId))}
                disabled={suppressing}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors disabled:opacity-60"
              >
                {suppressing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldOff className="w-3.5 h-3.5" />}
                Suppress all {data.needsCleanup}
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 mt-3 px-3 py-2 bg-red-50 dark:bg-red-900/10 rounded-lg text-sm text-red-700 dark:text-red-400">
          <XCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {data && (
        <p className="text-xs text-gray-600 dark:text-gray-300 mt-3 mb-2">
          {data.totalPermanentBouncers} permanent bouncers in window · <span className="font-medium text-red-600 dark:text-red-400">{data.needsCleanup} still active (need cleanup)</span> · {data.alreadySuppressed} already suppressed
        </p>
      )}

      {loading && !data ? (
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" /> Loading bounced addresses…
        </div>
      ) : data && data.items.length === 0 ? (
        <div className="py-10 text-center">
          <ShieldOff className="w-10 h-10 mx-auto text-gray-300 dark:text-gray-600 mb-2" />
          <p className="text-sm text-gray-600 dark:text-gray-400 font-medium">Nothing to clean up.</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">No active addresses have a permanent bounce in the last 30 days.</p>
        </div>
      ) : data ? (
        <div className="border border-gray-100 dark:border-dark-border rounded-lg overflow-hidden">
          <div className="flex items-center gap-3 px-3 py-2 bg-gray-50 dark:bg-dark-bg text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
            <input type="checkbox" checked={allSelected} onChange={toggleAll} className="rounded" />
            <span className="flex-1">Address</span>
            <span className="hidden sm:block w-32">Reason</span>
            <span className="hidden md:block w-36">Last bounced</span>
          </div>
          <div className="max-h-[28rem] overflow-y-auto divide-y divide-gray-100 dark:divide-dark-border">
            {data.items.map(row => {
              const isEditing = editingId === row.leadId;
              return (
                <div key={row.leadId} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-dark-bg">
                  <input type="checkbox" checked={selected.has(row.leadId)} onChange={() => toggle(row.leadId)} className="rounded shrink-0" />
                  <div className="flex-1 min-w-0">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="email"
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') saveEmail(row.leadId); if (e.key === 'Escape') setEditingId(null); }}
                          autoFocus
                          className="flex-1 min-w-0 px-2 py-1 rounded border border-gray-300 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                        />
                        <button onClick={() => saveEmail(row.leadId)} disabled={savingEmail}
                          className="shrink-0 px-2.5 py-1 text-xs bg-green-600 hover:bg-green-700 text-white rounded disabled:opacity-60">
                          {savingEmail ? '…' : 'Save'}
                        </button>
                        <button onClick={() => setEditingId(null)} disabled={savingEmail}
                          className="shrink-0 px-2 py-1 text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 dark:text-white truncate">{row.email}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{row.leadName}</p>
                        </div>
                        <button onClick={() => startEdit(row)} title="Fix email address"
                          className="shrink-0 p-1 text-gray-400 hover:text-blue-500 transition-colors">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  {!isEditing && (
                    <>
                      <span className="hidden sm:block w-32 text-xs text-gray-500 dark:text-gray-400 truncate">
                        {row.bounceEnum || '—'}{row.bounceCode ? ` (${row.bounceCode})` : ''}
                      </span>
                      <span className="hidden md:block w-36 text-xs text-gray-500 dark:text-gray-400">
                        {row.bouncedAt ? formatShortDate(row.bouncedAt) : '—'}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function CampaignDashboardPage() {
  const toast = useToast();
  const v2Enabled = useFeatureFlag('campaign_dashboard_v2');
  const retryGrouping = useFeatureFlag('campaign_dashboard_v2_retry_grouping');

  // List state
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilterTab>('all');
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [listPage, setListPage] = useState(0);
  const [expandedRoots, setExpandedRoots] = useState<Set<string>>(() => {
    try {
      const raw = sessionStorage.getItem('campaign-dashboard:expanded-roots');
      return new Set(raw ? JSON.parse(raw) : []);
    } catch {
      return new Set();
    }
  });

  // Detail state
  const [selectedCampaign, setSelectedCampaign] = useState<EmailCampaign | null>(null);

  const loadCampaigns = useCallback(async (status: StatusFilterTab, page: number) => {
    setLoadingList(true);
    setListError(null);
    try {
      const data = await listCampaigns({
        status: status === 'all' ? undefined : status,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
        groupRetries: retryGrouping,
      });
      if (page === 0) {
        setCampaigns(data.items);
      } else {
        setCampaigns(prev => [...prev, ...data.items]);
      }
      setTotal(data.total);
      setHasMore(data.hasMore);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load campaigns';
      setListError(msg);
      toast.error('Load failed', msg);
    } finally {
      setLoadingList(false);
    }
  }, [toast, retryGrouping]);

  const toggleRootExpansion = (rootId: string) => {
    setExpandedRoots(prev => {
      const next = new Set(prev);
      if (next.has(rootId)) next.delete(rootId);
      else next.add(rootId);
      try {
        sessionStorage.setItem(
          'campaign-dashboard:expanded-roots',
          JSON.stringify(Array.from(next)),
        );
      } catch {
        // Non-fatal — sessionStorage may be unavailable.
      }
      return next;
    });
  };

  useEffect(() => {
    loadCampaigns(statusFilter, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleStatusFilterChange = (filter: StatusFilterTab) => {
    setCleanupOpen(false);
    setStatusFilter(filter);
    setListPage(0);
    setSelectedCampaign(null);
  };

  const handleLoadMore = () => {
    const nextPage = listPage + 1;
    setListPage(nextPage);
    loadCampaigns(statusFilter, nextPage);
  };

  const handleRowClick = (campaign: EmailCampaign) => {
    setSelectedCampaign(campaign);
  };

  const handleBack = () => {
    setSelectedCampaign(null);
    // Refresh list to show any status changes
    loadCampaigns(statusFilter, 0);
    setListPage(0);
  };

  const handleRetrySuccess = (_newCampaignId: string) => {
    setSelectedCampaign(null);
    loadCampaigns('all', 0);
    setStatusFilter('all');
    setListPage(0);
  };

  const handleCancelSuccess = () => {
    setSelectedCampaign(null);
    loadCampaigns(statusFilter, 0);
    setListPage(0);
  };

  // Client-side search filter (subject)
  const filteredCampaigns = searchQuery.trim()
    ? campaigns.filter(c =>
        c.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.createdByName?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : campaigns;

  // Detail view
  if (selectedCampaign) {
    return (
      <div className="space-y-6">
        {/* Header stays visible */}
        <div className="flex items-center gap-3">
          <Send className="w-6 h-6 text-blue-500" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Email Campaigns</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Bulk email delivery history and results</p>
          </div>
        </div>
        <DetailView
          campaign={selectedCampaign}
          onBack={handleBack}
          onRetrySuccess={handleRetrySuccess}
          onCancelSuccess={handleCancelSuccess}
        />
      </div>
    );
  }

  // List view
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Send className="w-6 h-6 text-blue-500" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Email Campaigns</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Bulk email delivery history and results</p>
          </div>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200 dark:border-dark-border overflow-x-auto">
        {STATUS_TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => handleStatusFilterChange(tab.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap
              ${statusFilter === tab.id
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
          >
            {tab.label}
          </button>
        ))}
        <button
          onClick={() => setCleanupOpen(true)}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap flex items-center gap-1.5
            ${cleanupOpen
              ? 'border-red-500 text-red-600 dark:text-red-400'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
            }`}
        >
          <ShieldOff className="w-3.5 h-3.5" />
          Bounce Cleanup
        </button>
      </div>

      {cleanupOpen ? (
        <BouncedCleanupPanel />
      ) : (
       <>
      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search campaigns..."
          className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
            bg-white dark:bg-dark-bg text-gray-900 dark:text-white
            focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm"
        />
      </div>

      {/* Campaigns Table */}
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl overflow-hidden">
        {/* Error state */}
        {listError && !loadingList && (
          <div className="flex items-center gap-3 px-6 py-4 bg-red-50 dark:bg-red-900/10 border-b border-red-200 dark:border-red-900/20">
            <XCircle className="w-5 h-5 text-red-500 shrink-0" />
            <p className="text-sm text-red-700 dark:text-red-400">{listError}</p>
            <button
              onClick={() => loadCampaigns(statusFilter, 0)}
              className="ml-auto text-sm text-red-600 dark:text-red-400 underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {loadingList && campaigns.length === 0 ? (
          <div className="divide-y divide-gray-100 dark:divide-dark-border animate-pulse">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="px-6 py-4 flex items-center gap-4">
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-20 ml-auto" />
              </div>
            ))}
          </div>
        ) : filteredCampaigns.length === 0 ? (
          /* Empty state */
          <div className="text-center py-16">
            <Mail className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-gray-600 dark:text-gray-400 font-medium">
              {searchQuery ? 'No campaigns match your search' : 'No campaigns yet'}
            </p>
            {!searchQuery && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Campaigns will appear here once you send a bulk email.
              </p>
            )}
          </div>
        ) : (
          /* Table */
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-dark-bg">
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Subject</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Sent / Failed / Total</th>
                  {v2Enabled && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Performance</th>
                  )}
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Created</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Creator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
                {filteredCampaigns.flatMap(campaign => {
                  const children = campaign.children ?? [];
                  const isExpanded = expandedRoots.has(campaign.id);
                  const rootRow = (
                    <tr
                      key={campaign.id}
                      onClick={(e) => {
                        // Don't trigger row selection when clicking the chevron.
                        if ((e.target as HTMLElement).closest('[data-chevron]')) return;
                        handleRowClick(campaign);
                      }}
                      className="hover:bg-gray-50 dark:hover:bg-dark-bg cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-start gap-2">
                          {retryGrouping && children.length > 0 ? (
                            <button
                              data-chevron
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleRootExpansion(campaign.id);
                              }}
                              className="mt-0.5 p-0.5 rounded hover:bg-gray-200 dark:hover:bg-dark-border"
                              aria-label={isExpanded ? 'Collapse retries' : 'Expand retries'}
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-gray-500" />
                              )}
                            </button>
                          ) : retryGrouping ? (
                            <span className="mt-0.5 w-5 inline-block" aria-hidden />
                          ) : null}
                          <div className="min-w-0">
                            <div className="font-medium text-gray-900 dark:text-white max-w-xs truncate">
                              {campaign.subject}
                              {retryGrouping && children.length > 0 && (
                                <span className="ml-2 text-xs text-gray-400">
                                  +{children.length} resend{children.length === 1 ? '' : 's'}
                                </span>
                              )}
                            </div>
                            {campaign.templateName && (
                              <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                {campaign.templateName}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={campaign.status} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-sm">
                          <span className="text-green-600 dark:text-green-400 font-medium">{campaign.sent}</span>
                          <span className="text-gray-400">/</span>
                          <span className="text-red-600 dark:text-red-400 font-medium">{campaign.failed}</span>
                          <span className="text-gray-400">/</span>
                          <span className="text-gray-600 dark:text-gray-400">{campaign.totalLeads}</span>
                        </div>
                        <div className="mt-1.5 w-32">
                          <ProgressBar
                            sent={campaign.sent}
                            failed={campaign.failed}
                            skipped={campaign.skipped}
                            total={campaign.totalLeads}
                          />
                        </div>
                      </td>
                      {v2Enabled && (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <PerformanceCell campaign={campaign} />
                        </td>
                      )}
                      <td className="px-6 py-4 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {formatShortDate(campaign.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {campaign.createdByName || campaign.createdBy}
                      </td>
                    </tr>
                  );
                  if (!retryGrouping || !isExpanded || children.length === 0) {
                    return [rootRow];
                  }
                  const childRows = children.map((child, idx) => (
                    <tr
                      key={child.id}
                      onClick={() => handleRowClick(child)}
                      className="hover:bg-gray-50 dark:hover:bg-dark-bg cursor-pointer transition-colors bg-gray-50/50 dark:bg-dark-bg/50"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 pl-6">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                            Resend #{idx + 1}
                          </span>
                          <div className="font-medium text-gray-800 dark:text-gray-200 max-w-xs truncate">
                            {child.subject}
                          </div>
                          <code className="ml-auto text-[10px] font-mono text-gray-400">
                            …{child.id.slice(-8)}
                          </code>
                        </div>
                      </td>
                      <td className="px-6 py-4"><StatusBadge status={child.status} /></td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-sm">
                          <span className="text-green-600 dark:text-green-400 font-medium">{child.sent}</span>
                          <span className="text-gray-400">/</span>
                          <span className="text-red-600 dark:text-red-400 font-medium">{child.failed}</span>
                          <span className="text-gray-400">/</span>
                          <span className="text-gray-600 dark:text-gray-400">{child.totalLeads}</span>
                        </div>
                      </td>
                      {v2Enabled && (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <PerformanceCell campaign={child} />
                        </td>
                      )}
                      <td className="px-6 py-4 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {formatShortDate(child.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {child.createdByName || child.createdBy}
                      </td>
                    </tr>
                  ));
                  return [rootRow, ...childRows];
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination / Load more */}
        {!loadingList && filteredCampaigns.length > 0 && (
          <div className="px-6 py-4 border-t border-gray-100 dark:border-dark-border flex items-center justify-between">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Showing {filteredCampaigns.length} of {total}
            </p>
            {hasMore && !searchQuery && (
              <button
                onClick={handleLoadMore}
                disabled={loadingList}
                className="flex items-center gap-1.5 px-4 py-2 text-sm bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgSecondary rounded-lg transition-colors disabled:opacity-60"
              >
                {loadingList ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Load more
              </button>
            )}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}
