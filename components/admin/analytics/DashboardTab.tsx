/**
 * Overview Tab — At-a-glance health check for CRM Analytics.
 * Shows: Smart Summary, Daily Briefing, Priority Queue, KPIs, Lead Trend, Top Channels, Recent Enrollments.
 */
import { useState } from 'react';
import type {
  DailyBriefingData,
  RevenueBySourceData,
  ActionableLead,
  AttributionBreakdownRow,
} from '@/services/firestoreJourneyAnalytics';
import DailyBriefing from './DailyBriefing';
import ActionableLeadsTable from './ActionableLeadsTable';
import KPICards from './KPICards';
import LeadTrendChart from './LeadTrendChart';
import { TrendingUp, Users, Calendar, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { Link } from 'react-router-dom';

interface EnrollmentSummary {
  id: string;
  userEmail: string;
  programId: string;
  amountPaid: number;
  enrolledAt: string;
  status?: string;
  cpAssociateId?: string;
}

interface Props {
  briefingData: DailyBriefingData;
  actionableLeads: ActionableLead[];
  onViewJourney?: (lead: ActionableLead) => void;
  kpiProps: {
    revenue: number;
    prevRevenue: number;
    programRevenue: number;
    storeRevenue: number;
    counterRevenue: number;
    newLeads: number;
    prevNewLeads: number;
    enrolled: number;
    prevEnrolled: number;
    totalEnrolled: number;
    winRate: number;
    prevWinRate: number;
    winRateEnrolled: number;
    winRateLost: number;
    revenueCoveragePercent: number;
  };
  leadTrendData?: { date: string; leads: number; enrollments: number }[];
  revenueData?: RevenueBySourceData;
  enrollments?: EnrollmentSummary[];
  onNavigateToLeads?: (filter: string) => void;
  programNames?: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Smart Summary
// ---------------------------------------------------------------------------

interface SummaryItem {
  type: 'success' | 'warning' | 'info' | 'neutral';
  text: string;
}

/** Map UTM source keys to friendly channel names */
function utmKeyToChannel(key: string): string {
  const k = key.toLowerCase();
  if (k === 'mailgun' || k === 'email') return 'Email Campaigns';
  if (k === 'whatsapp') return 'WhatsApp';
  if (['facebook', 'instagram', 'meta', 'fb', 'ig'].includes(k)) return 'Social Media';
  if (k === 'google') return 'Paid Search';
  if (k === 'referral') return 'Referrals';
  if (k === 'no_utm_source') return 'Organic / Direct';
  return k.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/** Aggregate UTM source rows into channel-level totals */
function aggregateChannels(rows: AttributionBreakdownRow[]): Array<{ channel: string; leads: number; programEnrollments: number }> {
  const map = new Map<string, { leads: number; programEnrollments: number }>();
  for (const row of rows) {
    const ch = utmKeyToChannel(row.key);
    const entry = map.get(ch) || { leads: 0, programEnrollments: 0 };
    entry.leads += row.leads;
    entry.programEnrollments += row.programEnrollments;
    map.set(ch, entry);
  }
  return Array.from(map.entries()).map(([channel, data]) => ({ channel, ...data }));
}

function generateSmartSummary(props: {
  kpiProps: Props['kpiProps'];
  revenueData?: RevenueBySourceData;
  briefingData: DailyBriefingData;
  enrollments?: EnrollmentSummary[];
  programNames?: Record<string, string>;
}): SummaryItem[] {
  const { kpiProps, revenueData, briefingData, enrollments, programNames } = props;
  const items: SummaryItem[] = [];

  // 1. Revenue comparison
  const revStr = `$${kpiProps.revenue.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  if (kpiProps.prevRevenue > 0) {
    const pctChange = ((kpiProps.revenue - kpiProps.prevRevenue) / kpiProps.prevRevenue) * 100;
    const dir = pctChange >= 0 ? 'up' : 'down';
    items.push({
      type: 'info',
      text: `Revenue this period: ${revStr} — ${dir} ${Math.abs(pctChange).toFixed(0)}% from last period`,
    });
  } else if (kpiProps.revenue > 0) {
    items.push({ type: 'info', text: `Revenue this period: ${revStr}` });
  } else {
    items.push({ type: 'neutral', text: 'No revenue recorded this period' });
  }

  // 2. Best channel by enrollments (using UTM source → channel grouping)
  const utmRows = revenueData?.utmSourceBreakdown;
  const channels = utmRows && utmRows.length > 0 ? aggregateChannels(utmRows) : [];
  if (channels.length > 0) {
    const best = [...channels].sort((a, b) => b.programEnrollments - a.programEnrollments)[0];
    if (best && best.programEnrollments > 0) {
      items.push({
        type: 'success',
        text: `${best.channel} drove the most enrollments (${best.programEnrollments})`,
      });
    }
  }

  // 3. Enrollments count
  if (kpiProps.enrolled > 0) {
    items.push({ type: 'success', text: `${kpiProps.enrolled} new enrollments this period` });
  } else {
    items.push({ type: 'warning', text: 'No enrollments this period — check your campaigns' });
  }

  // 4. Hot leads / follow-ups due
  const followUpsDue = briefingData.today.followUpsDue;
  if (followUpsDue > 0) {
    items.push({ type: 'info', text: `${followUpsDue} lead${followUpsDue === 1 ? '' : 's'} need follow-up today` });
  }

  // 5. Stale leads warning (from briefing alerts)
  const staleAlert = briefingData.alerts?.find(
    (a) => a.type === 'warning' && /stale|haven.t progressed|inactive/i.test(a.message)
  );
  if (staleAlert) {
    items.push({ type: 'warning', text: staleAlert.message });
  } else if (briefingData.today.overdueFollowUps > 0) {
    items.push({
      type: 'warning',
      text: `${briefingData.today.overdueFollowUps} lead${briefingData.today.overdueFollowUps === 1 ? '' : 's'} have overdue follow-ups`,
    });
  }

  // 6. Zero-enrollment channels
  if (channels.length > 0) {
    const zeroChannels = channels
      .filter((ch) => ch.leads > 0 && ch.programEnrollments === 0)
      .map((ch) => ch.channel);
    if (zeroChannels.length > 0 && zeroChannels.length < channels.length) {
      items.push({
        type: 'warning',
        text: `No enrollments from ${zeroChannels.slice(0, 3).join(', ')}${zeroChannels.length > 3 ? ` and ${zeroChannels.length - 3} more` : ''}`,
      });
    }
  }

  // 7. Top program by enrollment count
  const activeEnrollments = (enrollments || []).filter((e) => e.status === 'active');
  if (activeEnrollments.length > 0) {
    const countByProgram: Record<string, number> = {};
    for (const e of activeEnrollments) {
      countByProgram[e.programId] = (countByProgram[e.programId] || 0) + 1;
    }
    const topEntry = Object.entries(countByProgram).sort((a, b) => b[1] - a[1])[0];
    if (topEntry && topEntry[1] > 1) {
      const programLabel = programNames?.[topEntry[0]] || topEntry[0];
      items.push({
        type: 'info',
        text: `${programLabel} is your most enrolled program (${topEntry[1]})`,
      });
    }
  }

  return items;
}

const DOT_COLORS: Record<SummaryItem['type'], string> = {
  success: 'bg-green-500',
  warning: 'bg-amber-500',
  info: 'bg-blue-500',
  neutral: 'bg-gray-400 dark:bg-gray-500',
};

function SmartSummary({
  kpiProps,
  revenueData,
  briefingData,
  enrollments,
  programNames,
}: {
  kpiProps: Props['kpiProps'];
  revenueData?: RevenueBySourceData;
  briefingData: DailyBriefingData;
  enrollments?: EnrollmentSummary[];
  programNames?: Record<string, string>;
}) {
  const items = generateSmartSummary({ kpiProps, revenueData, briefingData, enrollments, programNames });
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  const VISIBLE_COUNT = 5;
  const hasMore = items.length > VISIBLE_COUNT;
  const visible = expanded ? items : items.slice(0, VISIBLE_COUNT);

  // Determine overall health for left border color
  const hasWarning = items.some((i) => i.type === 'warning');
  const hasSuccess = items.some((i) => i.type === 'success');
  const borderColor = hasWarning
    ? 'border-l-amber-500'
    : hasSuccess
      ? 'border-l-green-500'
      : 'border-l-blue-500';

  return (
    <div
      className={`rounded-xl border border-gray-200 dark:border-dark-border border-l-4 ${borderColor} bg-white dark:bg-dark-bgSecondary p-4`}
    >
      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2.5">
        This Period at a Glance
      </p>
      <ul className="space-y-1.5">
        {visible.map((item, idx) => (
          <li key={idx} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
            <span
              className={`mt-1.5 flex-shrink-0 w-2 h-2 rounded-full ${DOT_COLORS[item.type]}`}
              aria-hidden="true"
            />
            <span>{item.text}</span>
          </li>
        ))}
      </ul>
      {hasMore && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 flex items-center gap-1 text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
        >
          {expanded ? (
            <>Show less <ChevronUp className="w-3 h-3" /></>
          ) : (
            <>Show more ({items.length - VISIBLE_COUNT}) <ChevronDown className="w-3 h-3" /></>
          )}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Top Channels & Recent Enrollments
// ---------------------------------------------------------------------------

function TopChannels({ sourceBreakdown }: { sourceBreakdown?: AttributionBreakdownRow[] }) {
  const channels = (sourceBreakdown || [])
    .filter(r => r.leads > 0)
    .sort((a, b) => b.programEnrollments - a.programEnrollments || b.leads - a.leads)
    .slice(0, 6);

  if (channels.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
        No channel data yet
      </div>
    );
  }

  const maxLeads = Math.max(...channels.map(c => c.leads), 1);

  return (
    <div className="space-y-3">
      {channels.map((ch) => (
        <div key={ch.label} className="flex items-center gap-3">
          <div className="w-28 text-sm font-medium text-gray-700 dark:text-gray-300 truncate">
            {ch.label}
          </div>
          <div className="flex-1 flex items-center gap-2">
            <div className="flex-1 bg-gray-100 dark:bg-dark-bg rounded-full h-5 overflow-hidden">
              <div
                className="h-full bg-brand-primary/20 dark:bg-brand-primary/30 rounded-full flex items-center px-2"
                style={{ width: `${Math.max((ch.leads / maxLeads) * 100, 10)}%` }}
              >
                <span className="text-xs font-mono text-gray-600 dark:text-gray-400">{ch.leads}</span>
              </div>
            </div>
            <div className="w-20 text-right">
              {ch.programEnrollments > 0 ? (
                <span className="text-xs font-semibold text-green-600 dark:text-green-400">
                  {ch.programEnrollments} enrolled
                </span>
              ) : (
                <span className="text-xs text-gray-400 dark:text-gray-500">0 enrolled</span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function RecentEnrollments({ enrollments }: { enrollments?: EnrollmentSummary[] }) {
  const recent = (enrollments || [])
    .filter(e => e.status === 'active')
    .sort((a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime())
    .slice(0, 5);

  if (recent.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
        No enrollments yet
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {recent.map((e) => {
        const date = new Date(e.enrolledAt);
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const revenue = e.amountPaid ? `$${(e.amountPaid / 100).toFixed(0)}` : 'Free';
        return (
          <div key={e.id} className="flex items-center justify-between py-1">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
              <span className="text-sm text-gray-700 dark:text-gray-300 truncate">{e.userEmail}</span>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0 ml-2">
              <span className="text-xs text-gray-500 dark:text-gray-400">{dateStr}</span>
              <span className="text-xs font-semibold text-green-600 dark:text-green-400">{revenue}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function DashboardTab({
  briefingData,
  actionableLeads,
  onViewJourney,
  kpiProps,
  leadTrendData,
  revenueData,
  enrollments,
  onNavigateToLeads,
  programNames,
}: Props) {
  return (
    <div className="space-y-6">
      {/* Smart Summary */}
      <SmartSummary
        kpiProps={kpiProps}
        revenueData={revenueData}
        briefingData={briefingData}
        enrollments={enrollments}
        programNames={programNames}
      />

      {/* Daily Briefing + Priority Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_0.85fr] gap-6">
        <DailyBriefing data={briefingData} onNavigateToLeads={onNavigateToLeads} />
        <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-4">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
            Priority Queue
          </p>
          <ActionableLeadsTable
            leads={actionableLeads}
            compact
            maxItems={5}
            onViewJourney={onViewJourney}
          />
        </div>
      </div>

      {/* KPI Cards */}
      <KPICards {...kpiProps} />

      {/* Lead Trend + Top Channels */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-6">
        {/* Lead & Enrollment Trend */}
        <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-brand-primary" />
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Lead & Enrollment Trend</h3>
          </div>
          {leadTrendData && leadTrendData.length > 0 ? (
            <LeadTrendChart data={leadTrendData} />
          ) : (
            <div className="text-center py-12 text-gray-400 text-sm">No trend data for this period</div>
          )}
        </div>

        {/* Top Channels */}
        <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-brand-primary" />
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Top Channels</h3>
            </div>
            <Link to="#" onClick={(e) => { e.preventDefault(); }} className="text-xs text-brand-primary hover:underline flex items-center gap-1">
              See all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <TopChannels sourceBreakdown={revenueData?.sourceBreakdown} />
        </div>
      </div>

      {/* Recent Enrollments */}
      <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-5">
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="w-4 h-4 text-green-500" />
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Recent Enrollments</h3>
        </div>
        <RecentEnrollments enrollments={enrollments} />
      </div>
    </div>
  );
}
