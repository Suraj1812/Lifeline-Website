/**
 * Channels Tab — "What's working?" for the marketing team.
 *
 * Summary bar showing best / worst channel, followed by a single accordion
 * table where each channel row expands to show campaign-, workshop-, or
 * UTM-level detail.
 */
import { useState, useMemo } from 'react';
import { ChevronRight, ChevronDown, ChevronUp, TrendingUp, AlertTriangle } from 'lucide-react';
import AnalyticsCard from './AnalyticsCard';
import CampaignROITable from './CampaignROITable';
import AttributionBreakdownTable from './AttributionBreakdownTable';
import WorkshopSourceBreakdown from './WorkshopSourceBreakdown';
import type {
  CampaignData,
  RevenueBySourceData,
  WorkshopPerformanceData,
  AttributionBreakdownRow,
} from '@/services/firestoreJourneyAnalytics';

interface Props {
  revenueData: RevenueBySourceData;
  workshopData: WorkshopPerformanceData;
  campaignData: CampaignData[];
}

// ---------------------------------------------------------------------------
// Collapsible wrapper for UTM breakdowns (kept for optional detail sections)
// ---------------------------------------------------------------------------

function CollapsibleSection({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-t border-gray-100 dark:border-dark-border pt-4 mt-4">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors w-full text-left"
      >
        {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        {title}
      </button>
      {isOpen && <div className="mt-3">{children}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Money formatting
// ---------------------------------------------------------------------------

function formatMoney(amount: number): string {
  if (Math.abs(amount) >= 1000) {
    return `$${(amount / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `$${amount.toLocaleString()}`;
}

// ---------------------------------------------------------------------------
// Channel categorisation
// ---------------------------------------------------------------------------

/** Channel bucket definition for the accordion */
interface ChannelBucket {
  key: string;
  label: string;
  leads: number;
  enrollments: number;
  revenue: number;
  /** keys from sourceBreakdown that were rolled into this bucket */
  sourceKeys: string[];
}

/**
 * Map a sourceBreakdown key to a high-level channel bucket.
 * Uses the same heuristic as getOverviewRevenueBucket in the analytics service.
 */
function classifySource(key: string, label: string): string {
  const k = key.toLowerCase();
  const l = label.toLowerCase();

  // Workshops
  if (k === 'workshops' || k === 'workshop-subscription' || k === 'workshop-registration') return 'workshops';

  // Email campaigns
  if (k === 'email' || l.includes('email')) return 'email';

  // WhatsApp
  if (k === 'whatsapp' || l.includes('whatsapp')) return 'whatsapp';

  // Social / Ads
  if (['facebook', 'instagram', 'google', 'meta', 'fb', 'ig', 'ads', 'social'].some(s => k.includes(s) || l.includes(s))) return 'social';

  // Everything else => organic / direct
  return 'organic';
}

const CHANNEL_ORDER = ['email', 'workshops', 'social', 'whatsapp', 'organic'];

const CHANNEL_LABELS: Record<string, string> = {
  email: 'Email Campaigns',
  workshops: 'Workshops',
  social: 'Ads / Social Media',
  whatsapp: 'WhatsApp',
  organic: 'Organic / Direct',
};

function buildChannelBuckets(sourceBreakdown: AttributionBreakdownRow[]): ChannelBucket[] {
  const map: Record<string, ChannelBucket> = {};

  for (const row of sourceBreakdown) {
    const channelKey = classifySource(row.key, row.label);
    if (!map[channelKey]) {
      map[channelKey] = {
        key: channelKey,
        label: CHANNEL_LABELS[channelKey] || channelKey,
        leads: 0,
        enrollments: 0,
        revenue: 0,
        sourceKeys: [],
      };
    }
    map[channelKey].leads += row.leads;
    map[channelKey].enrollments += row.programEnrollments;
    map[channelKey].revenue += row.revenue;
    map[channelKey].sourceKeys.push(row.key);
  }

  // Sort by the canonical order, putting any unknown channels at the end
  return CHANNEL_ORDER
    .filter(k => map[k])
    .map(k => map[k])
    .concat(
      Object.keys(map)
        .filter(k => !CHANNEL_ORDER.includes(k))
        .map(k => map[k]),
    );
}

// ---------------------------------------------------------------------------
// Summary bar
// ---------------------------------------------------------------------------

function ChannelSummaryBar({ channels }: { channels: ChannelBucket[] }) {
  if (channels.length === 0) return null;

  const best = channels.reduce((a, b) => (a.enrollments > b.enrollments || (a.enrollments === b.enrollments && a.revenue > b.revenue) ? a : b), channels[0]);
  const worst = channels.reduce((a, b) => (a.enrollments < b.enrollments || (a.enrollments === b.enrollments && a.revenue < b.revenue) ? a : b), channels[0]);

  // Only show the bar if there is actual data
  const hasData = channels.some(c => c.leads > 0 || c.enrollments > 0);
  if (!hasData) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg px-4 py-3 text-sm">
      <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
        <TrendingUp className="w-4 h-4" />
        <span className="font-medium">Best:</span>
        <span>
          {best.label} ({best.enrollments} enrollment{best.enrollments !== 1 ? 's' : ''}, {formatMoney(best.revenue)})
        </span>
      </span>
      {worst.key !== best.key && (
        <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
          <AlertTriangle className="w-4 h-4" />
          <span className="font-medium">Needs attention:</span>
          <span>
            {worst.label} ({worst.enrollments} enrollment{worst.enrollments !== 1 ? 's' : ''})
          </span>
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Workshop drill-down table (reused from the old Section 3)
// ---------------------------------------------------------------------------

type WorkshopSortField = 'date' | 'registrations' | 'attended' | 'enrolled' | 'revenue';

function WorkshopDrillDown({ workshopData }: { workshopData: WorkshopPerformanceData }) {
  const [sortField, setSortField] = useState<WorkshopSortField>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (workshopData.workshops.length === 0) {
    return (
      <div className="flex items-center justify-center h-20 text-sm text-gray-400 dark:text-gray-500">
        No workshops in the selected period
      </div>
    );
  }

  const toggleSort = (field: WorkshopSortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const sorted = [...workshopData.workshops].sort((a, b) => {
    let cmp = 0;
    if (sortField === 'date') {
      cmp = a.date.localeCompare(b.date);
    } else {
      cmp = a[sortField] - b[sortField];
    }
    return sortAsc ? cmp : -cmp;
  });

  const SortHeader = ({ field, children, align = 'right' }: { field: WorkshopSortField; children: React.ReactNode; align?: 'left' | 'right' }) => (
    <th
      className={`${align === 'right' ? 'text-right' : 'text-left'} pb-2 font-medium cursor-pointer select-none hover:text-gray-700 dark:hover:text-gray-300 transition-colors`}
      onClick={() => toggleSort(field)}
    >
      <span className="inline-flex items-center gap-0.5">
        {children}
        {sortField === field && (
          <span className="text-[10px]">{sortAsc ? '\u25B2' : '\u25BC'}</span>
        )}
      </span>
    </th>
  );

  const totals = workshopData.workshops.reduce(
    (acc, ws) => ({
      registrations: acc.registrations + ws.registrations,
      attended: acc.attended + ws.attended,
      enrolled: acc.enrolled + ws.enrolled,
      revenue: acc.revenue + ws.revenue,
    }),
    { registrations: 0, attended: 0, enrolled: 0, revenue: 0 },
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-dark-border">
            <th className="text-left pb-2 font-medium">Workshop</th>
            <SortHeader field="date" align="left">Date</SortHeader>
            <SortHeader field="registrations">Registered</SortHeader>
            <SortHeader field="attended">Attended</SortHeader>
            <SortHeader field="enrolled">Enrolled</SortHeader>
            <SortHeader field="revenue">Revenue</SortHeader>
          </tr>
        </thead>
        <tbody className="text-sm">
          {sorted.map((ws) => {
            const convPercent = ws.registrations > 0
              ? Math.round((ws.enrolled / ws.registrations) * 100) : 0;

            return (
              <tr
                key={ws.id}
                className="border-b border-gray-100 dark:border-dark-border last:border-0 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
              >
                <td className="py-2.5 pr-2">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-gray-700 dark:text-gray-300 truncate max-w-[200px]">
                      {ws.title}
                    </span>
                    {ws.sourceBreakdown.length > 0 && (
                      <button
                        onClick={() => setExpandedId(expandedId === ws.id ? null : ws.id)}
                        className="text-gray-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors flex-shrink-0"
                      >
                        {expandedId === ws.id ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                  {expandedId === ws.id && ws.sourceBreakdown.length > 0 && (
                    <div className="mt-2 mb-1">
                      <WorkshopSourceBreakdown sourceBreakdown={ws.sourceBreakdown} />
                    </div>
                  )}
                </td>
                <td className="py-2.5 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                  {new Date(ws.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {ws.registrations}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {ws.attended}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {ws.enrolled}
                  {convPercent > 0 && (
                    <span className="text-xs text-gray-400 dark:text-gray-500 ml-1">
                      ({convPercent}%)
                    </span>
                  )}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                  {formatMoney(ws.revenue)}
                </td>
              </tr>
            );
          })}
        </tbody>
        {workshopData.workshops.length > 1 && (
          <tfoot>
            <tr className="border-t-2 border-gray-200 dark:border-dark-border font-medium">
              <td className="py-2.5 text-gray-700 dark:text-gray-300" colSpan={2}>Total</td>
              <td className="py-2.5 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {totals.registrations}
              </td>
              <td className="py-2.5 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {totals.attended}
              </td>
              <td className="py-2.5 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {totals.enrolled}
              </td>
              <td className="py-2.5 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {formatMoney(totals.revenue)}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Channel Accordion
// ---------------------------------------------------------------------------

function ChannelAccordion({
  channels,
  bestKey,
  revenueData,
  workshopData,
  campaignData,
}: {
  channels: ChannelBucket[];
  bestKey: string;
  revenueData: RevenueBySourceData;
  workshopData: WorkshopPerformanceData;
  campaignData: CampaignData[];
}) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggle = (key: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  if (channels.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-gray-400 dark:text-gray-500">
        No channel data for the selected period
      </div>
    );
  }

  /** Build the expanded content for a channel */
  function renderExpanded(channel: ChannelBucket) {
    switch (channel.key) {
      case 'email':
        return campaignData.length > 0 ? (
          <CampaignROITable campaigns={campaignData} />
        ) : (
          <div className="py-4 text-center text-sm text-gray-400 dark:text-gray-500">
            <p className="font-medium">No email campaign data for the selected period.</p>
            <p className="mt-1 text-xs">
              Add <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded">?utm_medium=email&amp;utm_campaign=...</code> to your email links.
            </p>
          </div>
        );

      case 'workshops':
        return <WorkshopDrillDown workshopData={workshopData} />;

      case 'social': {
        const socialRows = revenueData.utmSourceBreakdown.filter(r => {
          const k = r.key.toLowerCase();
          return ['facebook', 'instagram', 'google', 'meta', 'fb', 'ig', 'twitter', 'linkedin', 'tiktok', 'youtube'].some(s => k.includes(s));
        });
        return socialRows.length > 0 ? (
          <AttributionBreakdownTable
            rows={socialRows}
            primaryLabel="Platform"
            emptyMessage="No social/ads data"
          />
        ) : (
          <div className="py-4 text-center text-sm text-gray-400 dark:text-gray-500">
            No social/ads UTM data for the selected period
          </div>
        );
      }

      default: {
        // For whatsapp and organic, show the matching sourceBreakdown rows
        const matchingRows = revenueData.sourceBreakdown.filter(r =>
          channel.sourceKeys.includes(r.key),
        );
        // Also show any matching UTM campaign rows
        const utmRows = revenueData.utmCampaignBreakdown.filter(r => {
          const k = r.key.toLowerCase();
          if (channel.key === 'whatsapp') return k.includes('whatsapp');
          return false;
        });
        const rows = matchingRows.length > 1 ? matchingRows : utmRows;
        return rows.length > 0 ? (
          <AttributionBreakdownTable
            rows={rows}
            primaryLabel="Source"
            emptyMessage="No detailed breakdown"
          />
        ) : (
          <div className="py-4 text-center text-sm text-gray-400 dark:text-gray-500">
            No detailed breakdown available
          </div>
        );
      }
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-dark-border">
            <th className="text-left pb-3 font-medium">Channel</th>
            <th className="text-right pb-3 font-medium">Leads</th>
            <th className="text-right pb-3 font-medium">Enrollments</th>
            <th className="text-right pb-3 font-medium">Revenue</th>
            <th className="text-right pb-3 font-medium">Enrollment Rate</th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {channels.map((ch) => {
            const isOpen = expanded.has(ch.key);
            const rate = ch.leads > 0 ? (ch.enrollments / ch.leads) * 100 : 0;
            const isBest = ch.key === bestKey;
            const needsAttention = ch.enrollments === 0 && ch.leads > 0;

            // Row colour: green tint for best, amber tint for 0 enrollments
            const rowBg = isBest
              ? 'bg-emerald-50/60 dark:bg-emerald-900/10'
              : needsAttention
                ? 'bg-amber-50/50 dark:bg-amber-900/10'
                : '';

            return (
              <tr key={ch.key} className="border-b border-gray-100 dark:border-dark-border last:border-0">
                {/* Parent row */}
                <td colSpan={5} className="p-0">
                  <button
                    onClick={() => toggle(ch.key)}
                    className={`w-full text-left transition-colors hover:bg-gray-50 dark:hover:bg-dark-bg ${rowBg}`}
                  >
                    <div className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center w-full">
                      <span className="py-3 px-1 flex items-center gap-2 min-w-0">
                        <span className={`transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}>
                          <ChevronRight className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                        </span>
                        <span className="text-gray-800 dark:text-gray-200 font-medium truncate">
                          {ch.label}
                        </span>
                        {isBest && (
                          <span className="flex-shrink-0 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30 px-1.5 py-0.5 rounded">
                            Best
                          </span>
                        )}
                        {needsAttention && (
                          <span className="flex-shrink-0 text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 px-1.5 py-0.5 rounded">
                            Needs attention
                          </span>
                        )}
                      </span>
                      <span className="py-3 px-3 text-right font-mono tabular-nums text-gray-900 dark:text-white w-20">
                        {ch.leads.toLocaleString()}
                      </span>
                      <span className="py-3 px-3 text-right font-mono tabular-nums text-gray-900 dark:text-white w-24">
                        {ch.enrollments.toLocaleString()}
                      </span>
                      <span className="py-3 px-3 text-right font-mono tabular-nums text-gray-900 dark:text-white w-24">
                        {formatMoney(ch.revenue)}
                      </span>
                      <span className="py-3 px-3 text-right font-mono tabular-nums text-gray-900 dark:text-white w-28">
                        {rate.toFixed(1)}%
                      </span>
                    </div>
                  </button>

                  {/* Expanded child content */}
                  {isOpen && (
                    <div className="border-t border-gray-100 dark:border-dark-border bg-gray-50/50 dark:bg-dark-bg/50 px-6 py-4">
                      {renderExpanded(ch)}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function DeepDiveTab({
  revenueData,
  workshopData,
  campaignData,
}: Props) {
  const channels = useMemo(
    () => buildChannelBuckets(revenueData.sourceBreakdown),
    [revenueData.sourceBreakdown],
  );

  const bestKey = useMemo(() => {
    if (channels.length === 0) return '';
    return channels.reduce((a, b) =>
      a.enrollments > b.enrollments || (a.enrollments === b.enrollments && a.revenue > b.revenue) ? a : b,
    ).key;
  }, [channels]);

  return (
    <div className="space-y-6">
      {/* Summary bar */}
      <ChannelSummaryBar channels={channels} />

      {/* Channel Accordion Table */}
      <AnalyticsCard
        title="Channel Performance"
        helpKey="channelPerformance"
        subtitle="Click a channel to drill down into campaigns, workshops, or UTM sources. Based on first-touch attribution."
      >
        <ChannelAccordion
          channels={channels}
          bestKey={bestKey}
          revenueData={revenueData}
          workshopData={workshopData}
          campaignData={campaignData}
        />

        {/* Optional: full UTM breakdowns (collapsible) */}
        {revenueData.utmSourceBreakdown.length > 0 && (
          <CollapsibleSection title="Full UTM Source Breakdown">
            <AttributionBreakdownTable
              rows={revenueData.utmSourceBreakdown}
              primaryLabel="UTM Source"
              emptyMessage="No UTM source data for selected period"
            />
          </CollapsibleSection>
        )}

        {revenueData.utmCampaignBreakdown.length > 0 && (
          <CollapsibleSection title="Full UTM Campaign Breakdown">
            <AttributionBreakdownTable
              rows={revenueData.utmCampaignBreakdown}
              primaryLabel="UTM Campaign"
              emptyMessage="No UTM campaign data for selected period"
            />
          </CollapsibleSection>
        )}
      </AnalyticsCard>
    </div>
  );
}
