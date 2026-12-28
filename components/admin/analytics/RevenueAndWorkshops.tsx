/**
 * Program revenue attribution + workshop performance analytics card.
 *
 * Top section: horizontal bars showing revenue attribution by source.
 * Bottom section: expandable workshop performance with source breakdowns.
 */
import { useState, type ReactNode } from 'react';
import {
  DollarSign,
  Users,
  ChevronDown,
  ChevronUp,
  Calendar,
  ArrowRight,
} from 'lucide-react';
import AnalyticsCard from '@/components/admin/analytics/AnalyticsCard';
import WorkshopSourceBreakdown from '@/components/admin/analytics/WorkshopSourceBreakdown';
import type {
  RevenueBySourceData,
  WorkshopPerformanceData,
} from '@/services/firestoreJourneyAnalytics';

interface Props {
  revenueData: RevenueBySourceData;
  workshopData: WorkshopPerformanceData;
  onNavigateToDeepDive?: () => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SOURCE_COLORS: Record<string, { bar: string; dot: string }> = {
  workshops:     { bar: 'bg-green-500',  dot: 'bg-green-500' },
  organic:       { bar: 'bg-blue-500',   dot: 'bg-blue-500' },
  ads:           { bar: 'bg-purple-500',  dot: 'bg-purple-500' },
  email:         { bar: 'bg-orange-500',  dot: 'bg-orange-500' },
  counter:       { bar: 'bg-gray-500',    dot: 'bg-gray-500' },
  unattributed:  { bar: 'bg-gray-300 dark:bg-gray-600', dot: 'bg-gray-300 dark:bg-gray-600' },
};

function getSourceColor(key: string) {
  return SOURCE_COLORS[key] ?? SOURCE_COLORS.unattributed;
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
// Revenue section
// ---------------------------------------------------------------------------

function RevenueBySource({ revenueData }: { revenueData: RevenueBySourceData }) {
  const maxAmount = Math.max(...revenueData.sources.map((s) => s.amount), 1);
  const hasRevenue = revenueData.sources.some((s) => s.amount > 0);

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <DollarSign className="w-4 h-4 text-gray-400 dark:text-gray-500" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Program Revenue Attribution
        </span>
      </div>

      {!hasRevenue ? (
        <div className="space-y-3">
          {revenueData.sources.map((source) => {
            const color = getSourceColor(source.key);
            return (
              <div key={source.key} className="flex items-center gap-3">
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${color.dot}`}
                />
                <span className="text-sm text-gray-600 dark:text-gray-400 w-32 truncate flex-shrink-0">
                  {source.label}
                </span>
                <div className="flex-1 h-4 bg-gray-100 dark:bg-dark-bg rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${color.bar}`} style={{ width: '0%' }} />
                </div>
                <span className="text-sm font-mono tabular-nums text-gray-400 dark:text-gray-500 w-16 text-right flex-shrink-0">
                  $0
                </span>
              </div>
            );
          })}
          <p className="text-xs text-gray-400 dark:text-gray-500 italic mt-2">
            Program revenue will appear as enrollments are processed
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {revenueData.sources.map((source) => {
            const color = getSourceColor(source.key);
            const widthPercent = (source.amount / maxAmount) * 100;

            return (
              <div key={source.key} className="flex items-center gap-3">
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${color.dot}`}
                />
                <span className="text-sm text-gray-600 dark:text-gray-400 w-32 truncate flex-shrink-0">
                  {source.label}
                </span>
                <div className="flex-1 h-4 bg-gray-100 dark:bg-dark-bg rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${color.bar}`}
                    style={{ width: `${Math.max(widthPercent, 2)}%` }}
                  />
                </div>
                <span className="text-sm font-mono tabular-nums text-gray-900 dark:text-white w-16 text-right flex-shrink-0">
                  {formatMoney(source.amount)}
                </span>
                <span className="text-xs font-mono tabular-nums text-gray-400 dark:text-gray-500 w-8 text-right flex-shrink-0">
                  ({source.count})
                </span>
              </div>
            );
          })}

          <p className="text-xs text-gray-400 dark:text-gray-500 mt-3">
            Program-attributed revenue covers {revenueData.coveragePercent}% of total Stripe revenue
            {revenueData.coveragePercent < 100 &&
              ` (${100 - revenueData.coveragePercent}% not tied back to a lead source)`}
          </p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Workshop card (for 1-3 workshops)
// ---------------------------------------------------------------------------

interface WorkshopItemProps {
  workshop: WorkshopPerformanceData['workshops'][number];
}

function WorkshopCard({ workshop }: WorkshopItemProps) {
  const [showSources, setShowSources] = useState(false);

  return (
    <div className="rounded-lg border border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg p-4">
      <div className="flex items-start justify-between mb-2">
        <div className="min-w-0">
          <h5 className="text-sm font-medium text-gray-900 dark:text-white truncate">
            {workshop.title}
          </h5>
          <div className="flex items-center gap-1 mt-0.5">
            <Calendar className="w-3 h-3 text-gray-400 dark:text-gray-500" />
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {workshop.date}
            </span>
          </div>
        </div>
        <span className="text-sm font-mono tabular-nums font-medium text-green-600 dark:text-green-400 flex-shrink-0 ml-2">
          {formatMoney(workshop.revenue)}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2 mt-3">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">Registrations</p>
          <p className="text-sm font-mono tabular-nums font-medium text-gray-900 dark:text-white">
            {workshop.registrations}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">Leads</p>
          <p className="text-sm font-mono tabular-nums font-medium text-gray-900 dark:text-white">
            {workshop.leadsCreated}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">Program Enrolled</p>
          <p className="text-sm font-mono tabular-nums font-medium text-gray-900 dark:text-white">
            {workshop.enrolled}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">Conv %</p>
          <p className="text-sm font-mono tabular-nums font-medium text-gray-900 dark:text-white">
            {workshop.convPercent}%
          </p>
        </div>
      </div>

      {workshop.sourceBreakdown.length > 0 && (
        <div className="mt-3">
          <button
            onClick={() => setShowSources(!showSources)}
            className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
          >
            Sources
            {showSources ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
          {showSources && (
            <div className="mt-2">
              <WorkshopSourceBreakdown sourceBreakdown={workshop.sourceBreakdown} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Workshop table (for 4+ workshops)
// ---------------------------------------------------------------------------

type SortField = 'date' | 'registrations' | 'enrolled' | 'revenue' | 'convPercent';

function WorkshopTable({ workshops }: { workshops: WorkshopPerformanceData['workshops'] }) {
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const sorted = [...workshops].sort((a, b) => {
    let cmp = 0;
    if (sortField === 'date') {
      cmp = a.date.localeCompare(b.date);
    } else {
      cmp = a[sortField] - b[sortField];
    }
    return sortAsc ? cmp : -cmp;
  });

  const SortHeader = ({ field, children }: { field: SortField; children: ReactNode }) => (
    <th
      className="text-left pb-2 font-medium cursor-pointer select-none hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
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

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
            <th className="text-left pb-2 font-medium">Workshop</th>
            <SortHeader field="date">Date</SortHeader>
            <SortHeader field="registrations">Reg.</SortHeader>
            <th className="text-right pb-2 font-medium">Leads</th>
            <SortHeader field="enrolled">Program Enrolled</SortHeader>
            <SortHeader field="revenue">Revenue</SortHeader>
            <SortHeader field="convPercent">Conv %</SortHeader>
          </tr>
        </thead>
        <tbody className="text-sm">
          {sorted.map((ws) => (
            <tr
              key={ws.id}
              className="border-t border-gray-100 dark:border-dark-border group"
            >
              <td className="py-2 pr-2">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-gray-700 dark:text-gray-300 truncate max-w-[180px]">
                    {ws.title}
                  </span>
                  {ws.sourceBreakdown.length > 0 && (
                    <button
                      onClick={() =>
                        setExpandedId(expandedId === ws.id ? null : ws.id)
                      }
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
              <td className="py-2 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                {ws.date}
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {ws.registrations}
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {ws.leadsCreated}
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {ws.enrolled}
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {formatMoney(ws.revenue)}
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-gray-900 dark:text-white">
                {ws.convPercent}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Workshop section
// ---------------------------------------------------------------------------

function WorkshopPerformance({ workshopData }: { workshopData: WorkshopPerformanceData }) {
  const [expanded, setExpanded] = useState(false);
  const [showCombinedSources, setShowCombinedSources] = useState(false);
  const count = workshopData.workshops.length;

  if (count === 0) {
    return (
      <div>
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-gray-400 dark:text-gray-500" />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Workshop to Program Enrollment
          </span>
        </div>
        <p className="text-sm text-gray-400 dark:text-gray-500 mt-2 italic">
          No workshops in this period
        </p>
      </div>
    );
  }

  // Aggregate totals across all workshops
  const totals = workshopData.workshops.reduce(
    (acc, ws) => ({
      registrations: acc.registrations + ws.registrations,
      leadsCreated: acc.leadsCreated + ws.leadsCreated,
      enrolled: acc.enrolled + ws.enrolled,
      revenue: acc.revenue + ws.revenue,
    }),
    { registrations: 0, leadsCreated: 0, enrolled: 0, revenue: 0 },
  );
  const totalConvPercent = totals.registrations > 0
    ? Math.round(totals.enrolled / totals.registrations * 100) : 0;

  // Aggregate source breakdown across all workshops
  const combinedSourceMap: Record<string, number> = {};
  let totalSourceCount = 0;
  workshopData.workshops.forEach(ws => {
    ws.sourceBreakdown.forEach(s => {
      combinedSourceMap[s.source] = (combinedSourceMap[s.source] || 0) + s.count;
      totalSourceCount += s.count;
    });
  });
  const combinedSources = Object.entries(combinedSourceMap)
    .sort((a, b) => b[1] - a[1])
    .map(([source, c]) => ({
      source,
      count: c,
      percent: totalSourceCount > 0 ? Math.round(c / totalSourceCount * 100) : 0,
    }));

  return (
    <div>
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 w-full text-left group"
      >
        <Users className="w-4 h-4 text-gray-400 dark:text-gray-500" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">
          Workshop to Program Enrollment
        </span>
        <span className="text-xs font-mono tabular-nums bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 rounded-full px-2 py-0.5">
          {count}
        </span>
        <span className="ml-auto">
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-gray-400 dark:text-gray-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-400 dark:text-gray-500" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="mt-4 space-y-4">
          {/* Combined summary */}
          <div className="rounded-lg border border-blue-200 dark:border-blue-800/40 bg-blue-50/50 dark:bg-blue-900/10 p-4">
            <p className="text-xs uppercase tracking-wide text-blue-600 dark:text-blue-400 font-semibold mb-3">
              All Workshops Combined
            </p>
            <div className="grid grid-cols-5 gap-4">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Registrations</p>
                <p className="text-lg font-mono tabular-nums font-bold text-gray-900 dark:text-white">
                  {totals.registrations}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Leads Created</p>
                <p className="text-lg font-mono tabular-nums font-bold text-gray-900 dark:text-white">
                  {totals.leadsCreated}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Program Enrolled</p>
                <p className="text-lg font-mono tabular-nums font-bold text-gray-900 dark:text-white">
                  {totals.enrolled}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Revenue</p>
                <p className="text-lg font-mono tabular-nums font-bold text-green-600 dark:text-green-400">
                  {formatMoney(totals.revenue)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Conv %</p>
                <p className="text-lg font-mono tabular-nums font-bold text-gray-900 dark:text-white">
                  {totalConvPercent}%
                </p>
              </div>
            </div>

            {combinedSources.length > 0 && (
              <div className="mt-3 pt-3 border-t border-blue-200/60 dark:border-blue-800/30">
                <button
                  onClick={() => setShowCombinedSources(!showCombinedSources)}
                  className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                >
                  Combined sources
                  {showCombinedSources ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
                {showCombinedSources && (
                  <div className="mt-2">
                    <WorkshopSourceBreakdown sourceBreakdown={combinedSources} />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Individual workshops */}
          <p className="text-xs uppercase tracking-wide text-gray-400 dark:text-gray-500 font-semibold">
            Individual Workshops
          </p>
          {count <= 3 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {workshopData.workshops.map((ws) => (
                <div key={ws.id}>
                  <WorkshopCard workshop={ws} />
                </div>
              ))}
            </div>
          ) : (
            <WorkshopTable workshops={workshopData.workshops} />
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function RevenueAndWorkshops({
  revenueData,
  workshopData,
  onNavigateToDeepDive,
}: Props) {
  const action = onNavigateToDeepDive ? (
    <button
      onClick={onNavigateToDeepDive}
      className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
    >
      See details
      <ArrowRight className="w-3.5 h-3.5" />
    </button>
  ) : undefined;

  return (
    <AnalyticsCard
      title="Revenue and Workshops"
      subtitle="Program attribution is shown separately from workshop-to-program enrollment performance."
      action={action}
    >
      <div className="space-y-6">
        <RevenueBySource revenueData={revenueData} />

        <div className="border-t border-gray-100 dark:border-dark-border pt-5">
          <WorkshopPerformance workshopData={workshopData} />
        </div>
      </div>
    </AnalyticsCard>
  );
}
