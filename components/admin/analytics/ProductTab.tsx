/**
 * Product Tab — "Which pages convert?" view for CRM Analytics.
 * Sections: Program Page Performance Table, Expanded Funnel,
 * Pipeline Health Table (stage durations), Stale Leads Alert.
 */
import { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight, AlertTriangle, ExternalLink, Clock, Users, Info } from 'lucide-react';
import AnalyticsCard from '@/components/admin/analytics/AnalyticsCard';
import StageDurationChart from '@/components/admin/analytics/StageDurationChart';
import type { ProgramPageFunnel, StageDuration } from '@/services/firestoreJourneyAnalytics';

interface ProductTabProps {
  programFunnels: ProgramPageFunnel[];
  stageDurations: StageDuration[];
  isLoading: boolean;
  dateRange: { start: Date; end: Date };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function pct(numerator: number, denominator: number): string {
  if (denominator === 0) return '0%';
  return `${((numerator / denominator) * 100).toFixed(1)}%`;
}

function fmtCurrency(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

function formatStageName(stage: string): string {
  const specialCases: Record<string, string> = {
    'consultation-done': 'Consultation Complete',
    'consultation-scheduled': 'Consultation Booked',
  };
  if (specialCases[stage]) return specialCases[stage];
  return stage
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

// ---------------------------------------------------------------------------
// Expanded Funnel (horizontal bars)
// ---------------------------------------------------------------------------

interface ExpandedFunnelProps {
  funnel: ProgramPageFunnel;
}

const FUNNEL_STEPS = [
  { key: 'pageViews', label: 'Page Visit', gradient: 'from-blue-500 to-blue-400' },
  { key: 'ctaClicks', label: 'CTA Click', gradient: 'from-blue-400 to-cyan-400' },
  { key: 'checkoutStarts', label: 'Checkout', gradient: 'from-cyan-400 to-emerald-400' },
  { key: 'enrollments', label: 'Enrolled', gradient: 'from-emerald-400 to-green-500' },
] as const;

function ExpandedFunnel({ funnel }: ExpandedFunnelProps) {
  const steps = FUNNEL_STEPS.map(s => ({
    ...s,
    count: funnel[s.key] as number,
  }));
  const maxCount = Math.max(...steps.map(s => s.count), 1);

  return (
    <div className="mt-3 mb-1 px-4 py-4 bg-gray-50 dark:bg-dark-bg rounded-lg border border-gray-100 dark:border-dark-border">
      <div className="space-y-1">
        {steps.map((step, idx) => {
          const barWidth = (step.count / maxCount) * 100;
          const prevCount = idx > 0 ? steps[idx - 1].count : null;
          const dropPct = prevCount && prevCount > 0
            ? ((prevCount - step.count) / prevCount * 100).toFixed(0)
            : null;

          return (
            <div key={step.key}>
              <div className="flex items-center gap-4">
                <div className="w-24 flex-shrink-0 text-sm text-gray-600 dark:text-gray-400 truncate">
                  {step.label}
                </div>
                <div className="flex-1 h-7 bg-gray-100 dark:bg-dark-bgSecondary rounded-md overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${step.gradient} rounded-md transition-all duration-500`}
                    style={{ width: `${Math.max(barWidth, 3)}%` }}
                  />
                </div>
                <div className="w-16 flex-shrink-0 text-right">
                  <span className="font-mono tabular-nums text-sm font-medium text-gray-900 dark:text-white">
                    {step.count.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Drop % between stages */}
              {dropPct !== null && (
                <div className="ml-24 pl-4 my-0.5 flex items-center gap-1">
                  <span className="text-xs text-gray-400 dark:text-gray-500 font-mono tabular-nums">
                    &darr; {dropPct}% drop
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function Skeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6 h-64" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6 h-56" />
        <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6 h-56" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

// Follow-up pipeline stages (middle stages that indicate manual follow-up process)
const FOLLOW_UP_STAGES = ['contacted', 'qualified', 'consultation-scheduled', 'consultation-done', 'proposal-sent'];

export default function ProductTab({ programFunnels, stageDurations, isLoading }: ProductTabProps) {
  const [expandedProgram, setExpandedProgram] = useState<string | null>(null);
  const [pipelineExpanded, setPipelineExpanded] = useState(false);

  // Sort by visitors descending
  const sortedFunnels = useMemo(
    () => [...programFunnels].sort((a, b) => b.pageViews - a.pageViews),
    [programFunnels],
  );

  // Stale leads summary
  const totalStale = useMemo(
    () => stageDurations.reduce((sum, s) => sum + s.staleCount, 0),
    [stageDurations],
  );

  // Stage with highest avg days (for highlight)
  const slowestStage = useMemo(() => {
    if (stageDurations.length === 0) return null;
    return stageDurations.reduce((prev, curr) => curr.avgDays > prev.avgDays ? curr : prev);
  }, [stageDurations]);

  // Pipeline follow-up vs direct purchase stats
  const pipelineStats = useMemo(() => {
    if (stageDurations.length === 0) return null;
    const totalLeads = stageDurations.reduce((sum, s) => sum + s.currentCount, 0);
    const followUpCount = stageDurations
      .filter(s => FOLLOW_UP_STAGES.includes(s.stage))
      .reduce((sum, s) => sum + s.currentCount, 0);
    const directCount = totalLeads - followUpCount;
    const directPct = totalLeads > 0 ? Math.round((directCount / totalLeads) * 100) : 0;
    return { totalLeads, followUpCount, directCount, directPct };
  }, [stageDurations]);

  if (isLoading) return <Skeleton />;

  return (
    <div className="space-y-6">
      {/* Section 1: Program Page Performance Table */}
      <AnalyticsCard
        title="Program Page Performance"
        helpKey="pagePerformance"
        subtitle="Funnel from page visit to enrollment for each program"
      >
        {sortedFunnels.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-gray-400 dark:text-gray-500 text-sm gap-2">
            <Users className="w-8 h-8 opacity-50" />
            Page tracking started recently. Data will appear as users visit program pages and click enrollment buttons.
          </div>
        ) : (
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-gray-100 dark:border-dark-border">
                  <th className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 pr-4">
                    Program
                  </th>
                  <th className="text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 px-3">
                    Visitors
                  </th>
                  <th className="text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 px-3">
                    CTA Clicks
                  </th>
                  <th className="text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 px-3">
                    Checkouts
                  </th>
                  <th className="text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 px-3">
                    Enrolled
                  </th>
                  <th className="text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 pl-3">
                    Revenue
                  </th>
                </tr>
              </thead>
              {sortedFunnels.map((f) => {
                const isExpanded = expandedProgram === f.programSlug;

                return (
                  <tbody key={f.programSlug}>
                    <tr
                      onClick={() => setExpandedProgram(isExpanded ? null : f.programSlug)}
                      className="border-b border-gray-50 dark:border-dark-border/50 cursor-pointer hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors group"
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          {isExpanded
                            ? <ChevronDown className="w-4 h-4 text-gray-400 dark:text-gray-500 flex-shrink-0" />
                            : <ChevronRight className="w-4 h-4 text-gray-400 dark:text-gray-500 flex-shrink-0 group-hover:text-gray-600 dark:group-hover:text-gray-300" />
                          }
                          <span className="text-sm font-medium text-gray-900 dark:text-white truncate max-w-[200px]">
                            {f.programName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-sm text-gray-900 dark:text-white">
                        {f.pageViews.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right text-sm">
                        <span className="font-mono tabular-nums text-gray-900 dark:text-white">{f.ctaClicks.toLocaleString()}</span>
                        <span className="ml-1 text-gray-400 dark:text-gray-500 text-xs">({pct(f.ctaClicks, f.pageViews)})</span>
                      </td>
                      <td className="py-3 px-3 text-right text-sm">
                        <span className="font-mono tabular-nums text-gray-900 dark:text-white">{f.checkoutStarts.toLocaleString()}</span>
                        <span className="ml-1 text-gray-400 dark:text-gray-500 text-xs">({pct(f.checkoutStarts, f.pageViews)})</span>
                      </td>
                      <td className="py-3 px-3 text-right text-sm">
                        <span className="font-mono tabular-nums text-gray-900 dark:text-white">{f.enrollments.toLocaleString()}</span>
                        <span className="ml-1 text-gray-400 dark:text-gray-500 text-xs">({pct(f.enrollments, f.pageViews)})</span>
                      </td>
                      <td className="py-3 pl-3 text-right font-mono tabular-nums text-sm font-medium text-gray-900 dark:text-white">
                        {fmtCurrency(f.revenue)}
                      </td>
                    </tr>

                    {/* Expanded funnel */}
                    {isExpanded && (
                      <tr>
                        <td colSpan={6} className="pb-3">
                          <ExpandedFunnel funnel={f} />
                        </td>
                      </tr>
                    )}
                  </tbody>
                );
              })}
            </table>
          </div>
        )}
      </AnalyticsCard>

      {/* Section 2: Pipeline Health */}
      <AnalyticsCard
        title="Pipeline Health"
        helpKey="pipelineHealth"
        subtitle="Time leads spend at each stage"
      >
        {stageDurations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 text-gray-400 dark:text-gray-500 text-sm gap-2">
            <Clock className="w-8 h-8 opacity-50" />
            No pipeline data available
          </div>
        ) : (
          <div className="space-y-4">
            {/* Context note */}
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/30">
              <Info className="w-4 h-4 text-blue-500 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">
                Most leads purchase directly online. The pipeline below tracks leads in the follow-up process.
              </p>
            </div>

            {/* Quick stat: follow-up vs direct */}
            {pipelineStats && pipelineStats.totalLeads > 0 && (
              <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-gray-50 dark:bg-dark-bg border border-gray-100 dark:border-dark-border">
                <Users className="w-4 h-4 text-gray-400 dark:text-gray-500 flex-shrink-0" />
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  <span className="font-medium font-mono tabular-nums">{pipelineStats.followUpCount}</span>
                  {' '}of{' '}
                  <span className="font-medium font-mono tabular-nums">{pipelineStats.totalLeads}</span>
                  {' '}leads are in the follow-up pipeline
                  <span className="text-gray-400 dark:text-gray-500 ml-1">
                    ({pipelineStats.directPct}% purchase directly)
                  </span>
                </p>
              </div>
            )}

            {/* Collapsible pipeline details */}
            <div>
              <button
                onClick={() => setPipelineExpanded(!pipelineExpanded)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
              >
                {pipelineExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
                {pipelineExpanded ? 'Hide' : 'Show'} follow-up pipeline details
              </button>

              {pipelineExpanded && (
                <div className="mt-3 space-y-6">
                  {/* Stage duration table */}
                  <div className="overflow-x-auto -mx-6 px-6">
                    <table className="w-full min-w-[400px]">
                      <thead>
                        <tr className="border-b border-gray-100 dark:border-dark-border">
                          <th className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 pr-4">
                            Stage
                          </th>
                          <th className="text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 px-3">
                            Current
                          </th>
                          <th className="text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 px-3">
                            Avg Days in Stage
                          </th>
                          <th className="text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide pb-3 pl-3">
                            Stale (7+ d)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {stageDurations.map((s) => {
                          const isSlowest = slowestStage?.stage === s.stage && s.avgDays > 0;

                          return (
                            <tr
                              key={s.stage}
                              className={`border-b border-gray-50 dark:border-dark-border/50 ${
                                isSlowest ? 'bg-amber-50/60 dark:bg-amber-900/10' : ''
                              }`}
                            >
                              <td className="py-2.5 pr-4">
                                <span className="text-sm text-gray-900 dark:text-white font-medium">
                                  {formatStageName(s.stage)}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sm text-gray-700 dark:text-gray-300">
                                {s.currentCount}
                              </td>
                              <td className={`py-2.5 px-3 text-right font-mono tabular-nums text-sm font-medium ${
                                isSlowest ? 'text-amber-600 dark:text-amber-400' : 'text-gray-900 dark:text-white'
                              }`}>
                                {s.avgDays.toFixed(1)}
                              </td>
                              <td className="py-2.5 pl-3 text-right">
                                {s.staleCount > 0 ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs font-medium">
                                    <AlertTriangle className="w-3 h-3" />
                                    {s.staleCount}
                                  </span>
                                ) : (
                                  <span className="text-sm font-mono tabular-nums text-gray-400 dark:text-gray-500">
                                    0
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Stage Duration Chart */}
                  <div>
                    <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                      Stage Duration (visual)
                    </h4>
                    <StageDurationChart durations={stageDurations} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </AnalyticsCard>

      {/* Section 4: Stale Leads Alert */}
      {totalStale > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10 px-5 py-4">
          <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
              {totalStale} stale lead{totalStale !== 1 ? 's' : ''} detected
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
              Leads sitting in the same stage for more than 7 days need attention.
            </p>
          </div>
          <a
            href="/admin/crm?filter=stale"
            className="flex items-center gap-1.5 text-sm font-medium text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100 transition-colors"
          >
            View in CRM
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}
