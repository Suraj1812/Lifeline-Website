/**
 * CRM Analytics Dashboard Page — 5-tab layout
 *
 * Tab 1: Overview — "How are we doing?" (briefing, KPI, trends, top channels, recent enrollments)
 * Tab 2: Channels — "What's working?" (source breakdown, UTM, campaigns, win rate)
 * Tab 3: Page Performance — "Which pages convert?" (per-program funnels, stage durations)
 * Tab 4: Revenue — "Where's the money?" (revenue trends, CP attribution, store)
 * Tab 5: Engagement — "Are users succeeding?" (post-enrollment engagement, retention)
 */
import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { BarChart3, LayoutDashboard, Target, ShoppingBag, DollarSign, Activity } from 'lucide-react';
import DateRangePicker from '@/components/admin/analytics/DateRangePicker';
import DashboardTab from '@/components/admin/analytics/DashboardTab';
import DeepDiveTab from '@/components/admin/analytics/DeepDiveTab';
import {
  getDailyStats,
  getActionableLeads,
  getEmailPerformance,
  getTopPages,
  fetchKPIMetrics,
  fetchLeadTrendData,
  fetchConversionFunnel,
  fetchChannelAttribution,
  fetchCampaignPerformance,
  fetchCohortData,
  buildRevenueTrendFromStripe,
  getLeadJourney,
  getSessionJourney,
  fetchAllLeadsInRange,
  computeDailyBriefing,
  computeSimpleFunnel,
  computeRevenueBySource,
  computePipelineForecast,
  fetchWorkshopPerformance,
  computeWinRateBySource,
  computeProgramPageFunnels,
  computeStageDurations,
  computeCPRevenue,
  computeProgramEngagement,
} from '@/services/firestoreJourneyAnalytics';
import type {
  ActionableLead,
  KPIMetrics,
  ConversionFunnelData,
  ChannelData,
  EmailPerformanceData,
  CampaignData,
  CohortData,
  DailyBriefingData,
  SimpleFunnelData,
  RevenueBySourceData,
  PipelineForecastData,
  WorkshopPerformanceData,
  WinRateBySourceData,
  ProgramPageFunnel,
  StageDuration,
  CPRevenueRow,
  ProgramEngagement,
} from '@/services/firestoreJourneyAnalytics';
import type { Lead } from '@/types/lead';
import type { ProgramEnrollment } from '@/types/programEnrollment';
import EnhancedJourneyTimeline from '@/components/admin/analytics/EnhancedJourneyTimeline';
import firestoreEnrollmentsApi from '@/services/firestoreEnrollments';
import { apiRequest } from '@/services/api';
import { useRegion } from '@/contexts/RegionContext';

const UserJourneysTab = lazy(() => import('@/components/admin/analytics/UserJourneysTab'));
const ProductTab = lazy(() => import('@/components/admin/analytics/ProductTab'));
const RevenueTab = lazy(() => import('@/components/admin/analytics/RevenueTab'));
const EngagementTab = lazy(() => import('@/components/admin/analytics/EngagementTab'));

type AnalyticsTab = 'overview' | 'attribution' | 'product' | 'revenue' | 'engagement';

// ---------------------------------------------------------------------------
// Stripe stats response shape
// ---------------------------------------------------------------------------

interface StripeRevenueStats {
  totalRevenue: number;
  programRevenue: number;
  storeRevenue: number;
  otherRevenue: number;
  chargeCount: number;
  programChargeCount: number;
  storeChargeCount: number;
  otherChargeCount: number;
  dailyRevenue: Record<string, number>;
  dailyProgramRevenue: Record<string, number>;
  dailyStoreRevenue: Record<string, number>;
  dailyOtherRevenue: Record<string, number>;
  todayRevenue: number;
  todayProgramRevenue: number;
  todayStoreRevenue: number;
  totalRefunded: number;
  period: { start: string; end: string };
  counterRevenue?: number;
  counterChargeCount?: number;
  dailyCounterRevenue?: Record<string, number>;
  todayCounterRevenue?: number;
}

// ---------------------------------------------------------------------------
// Date range helpers
// ---------------------------------------------------------------------------

type DateRange = 'last7days' | 'last30days' | 'last90days' | 'thisYear';

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDateRangeBounds(range: DateRange): { start: string; end: string; daysCount: number } {
  const now = new Date();
  const end = formatDate(now);
  switch (range) {
    case 'last7days': { const s = new Date(now); s.setDate(s.getDate() - 6); return { start: formatDate(s), end, daysCount: 7 }; }
    case 'last30days': { const s = new Date(now); s.setDate(s.getDate() - 29); return { start: formatDate(s), end, daysCount: 30 }; }
    case 'last90days': { const s = new Date(now); s.setDate(s.getDate() - 89); return { start: formatDate(s), end, daysCount: 90 }; }
    case 'thisYear': { const s = new Date(now.getFullYear(), 0, 1); const dc = Math.ceil((now.getTime() - s.getTime()) / 86400000) + 1; return { start: formatDate(s), end, daysCount: dc }; }
  }
}

function getPreviousPeriodBounds(startDate: string, daysCount: number): { start: string; end: string } {
  const startD = new Date(startDate + 'T00:00:00');
  const prevEnd = new Date(startD); prevEnd.setDate(prevEnd.getDate() - 1);
  const prevStart = new Date(prevEnd); prevStart.setDate(prevStart.getDate() - daysCount + 1);
  return { start: formatDate(prevStart), end: formatDate(prevEnd) };
}

// ---------------------------------------------------------------------------
// Skeleton loader
// ---------------------------------------------------------------------------

const skeletonCard = (h: string, key?: number) => (
  <div key={key} className={`bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6 ${h}`} />
);

function SkeletonDashboard() {
  return (
    <div className="space-y-6 animate-pulse">
      {skeletonCard('h-24')}
      {skeletonCard('h-40')}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-4 h-20" />
        ))}
      </div>
      {skeletonCard('h-48')}
    </div>
  );
}

function SkeletonDeepDive() {
  return (
    <div className="space-y-6 animate-pulse">
      {skeletonCard('h-64')}
      {skeletonCard('h-48')}
      {skeletonCard('h-40')}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function CRMAnalyticsPage() {
  const { activeRegion } = useRegion();
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [dateRange, setDateRange] = useState<DateRange>('last7days');
  const [isLoading, setIsLoading] = useState(true);

  // Dashboard tab data
  const [briefingData, setBriefingData] = useState<DailyBriefingData>({
    yesterday: { newLeads: 0, enquiries: 0, enrolled: 0, enrolledNames: [], revenue: 0, counterRevenue: 0, vsLastWeek: { newLeads: 0, enrolled: 0, revenue: 0 } },
    today: { followUpsDue: 0, overdueFollowUps: 0, abandonedCheckouts: 0 },
    alerts: [],
    allClear: true,
  });
  const [funnelData, setFunnelData] = useState<SimpleFunnelData>({ stages: [], biggestDropoff: null, topLostReason: null, directEnrollments: 0 });
  const [revenueSourceData, setRevenueSourceData] = useState<RevenueBySourceData>({
    sources: [],
    totalAttributed: 0,
    totalStripe: 0,
    coveragePercent: 100,
    sourceBreakdown: [],
    utmSourceBreakdown: [],
    utmCampaignBreakdown: [],
    workshopBreakdown: [],
  });
  const [forecastData, setForecastData] = useState<PipelineForecastData>({ totalForecast: 0, stageBreakdown: [], highestROIAction: null, hasEnoughData: false });
  const [workshopData, setWorkshopData] = useState<WorkshopPerformanceData>({ workshops: [] });
  const [winRateBySource, setWinRateBySource] = useState<WinRateBySourceData>({ sources: [] });
  const [actionableLeads, setActionableLeads] = useState<ActionableLead[]>([]);

  // KPI state
  const [kpiMetrics, setKpiMetrics] = useState<KPIMetrics>({
    totalLeads: 0, newLeads: 0, conversionRate: 0, revenue: 0,
    programRevenue: 0, storeRevenue: 0, otherRevenue: 0,
    totalLeadsChange: 0, newLeadsChange: 0, conversionRateChange: 0, revenueChange: 0,
    programRevenueChange: 0, storeRevenueChange: 0,
    prevRevenue: 0, prevNewLeads: 0, enrolled: 0, prevEnrolled: 0, totalEnrolled: 0,
    winRate: 0, prevWinRate: 0, winRateEnrolled: 0, winRateLost: 0,
    revenueCoveragePercent: 0,
  });

  // Deep dive tab data (existing charts)
  const [leadTrendData, setLeadTrendData] = useState<Array<{ date: string; pageViews: number; formSubmissions: number; conversions: number }>>([]);
  const [revenueTrendData, setRevenueTrendData] = useState<Array<{ date: string; revenue: number; storeRevenue: number; programRevenue: number; otherRevenue: number; counterRevenue: number }>>([]);
  const [deepFunnelData, setDeepFunnelData] = useState<ConversionFunnelData>({ stages: [] });
  const [channelData, setChannelData] = useState<ChannelData[]>([]);
  const [emailData, setEmailData] = useState<EmailPerformanceData>({
    sent: 0, accepted: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0,
    complained: 0, temporaryFailed: 0, unsubscribed: 0,
    openRate: 0, clickRate: 0, bounceRate: 0, deliveryRate: 0, complaintRate: 0, unsubscribeRate: 0,
  });
  const [campaignData, setCampaignData] = useState<CampaignData[]>([]);
  const [cohortData, setCohortData] = useState<CohortData[]>([]);
  const [topPagesData, setTopPagesData] = useState<Array<{ path: string; views: number }>>([]);

  // New tab data
  const [programFunnels, setProgramFunnels] = useState<ProgramPageFunnel[]>([]);
  const [stageDurations, setStageDurations] = useState<StageDuration[]>([]);
  const [cpRevenue, setCpRevenue] = useState<CPRevenueRow[]>([]);
  const [programEngagement, setProgramEngagement] = useState<ProgramEngagement[]>([]);
  const [programNames, setProgramNames] = useState<Record<string, string>>({});

  const [selectedJourneyLead, setSelectedJourneyLead] = useState<ActionableLead | null>(null);

  // Consolidated lead/enrollment data (shared across tabs)
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [prevLeads, setPrevLeads] = useState<Lead[]>([]);
  const [enrollments, setEnrollments] = useState<ProgramEnrollment[]>([]);

  // Track last fetch params to avoid redundant re-fetches on tab switch
  const lastFetchKey = useRef('');

  // Consolidated data fetch
  useEffect(() => {
    const fetchKey = `${dateRange}|${activeRegion}`;
    if (lastFetchKey.current === fetchKey) return; // Already fetched for these params
    let cancelled = false;

    async function fetchData() {
      setIsLoading(true);
      try {
        const { start, end, daysCount } = getDateRangeBounds(dateRange);
        const prev = getPreviousPeriodBounds(start, daysCount);
        const startISO = new Date(start + 'T00:00:00').toISOString();
        const endISO = new Date(end + 'T23:59:59').toISOString();
        const prevStartISO = new Date(prev.start + 'T00:00:00').toISOString();
        const prevEndISO = new Date(prev.end + 'T23:59:59').toISOString();

        // Phase 1: Consolidated lead fetch + parallel data
        const [allLeads, prevLeads, enrollments, kpi, leadTrend, funnel, channels, campaigns, cohorts, journeyStats, leads, stripeCurrent, stripePrev] =
          await Promise.all([
            fetchAllLeadsInRange(start, end),
            fetchAllLeadsInRange(prev.start, prev.end),
            firestoreEnrollmentsApi.getInRange(start, end).catch(() => []),
            fetchKPIMetrics(start, end, prev.start, prev.end),
            fetchLeadTrendData(start, end),
            fetchConversionFunnel(start, end),
            fetchChannelAttribution(start, end),
            fetchCampaignPerformance(start, end),
            fetchCohortData(start, end),
            getDailyStats(start, end),
            getActionableLeads(start, end, 15),
            apiRequest<StripeRevenueStats>(`/payments/stats?startDate=${startISO}&endDate=${endISO}`, { requireAuth: true }).catch(() => null),
            apiRequest<StripeRevenueStats>(`/payments/stats?startDate=${prevStartISO}&endDate=${prevEndISO}`, { requireAuth: true }).catch(() => null),
          ]);

        if (cancelled) return;

        // Store leads/enrollments for Journeys tab
        setAllLeads(allLeads);
        setPrevLeads(prevLeads);
        setEnrollments(enrollments);

        // Phase 2: Pure computations using consolidated leads
        const briefing = computeDailyBriefing(allLeads, enrollments.map(e => ({
          enrolledAt: e.enrolledAt, amountPaid: e.amountPaid, enrolledByAdmin: e.enrolledByAdmin, status: e.status,
        })));
        const simpleFunnel = computeSimpleFunnel(allLeads);
        const enrollmentData = enrollments.map(e => ({
          userEmail: e.userEmail, amountPaid: e.amountPaid, enrolledByAdmin: e.enrolledByAdmin, status: e.status, enrolledAt: e.enrolledAt,
        }));
        const attributionStripeTotal = (stripeCurrent?.programRevenue || 0) + (stripeCurrent?.counterRevenue || 0);
        const revBySource = computeRevenueBySource(allLeads, enrollmentData, attributionStripeTotal);
        const forecast = computePipelineForecast(allLeads, enrollmentData);
        const wrBySource = computeWinRateBySource(allLeads);
        const cpRevenueRows = computeCPRevenue(enrollmentData.map(e => ({
          ...e, cpAssociateId: (e as Record<string, unknown>).cpAssociateId as string | undefined,
        })));
        const stageDurs = computeStageDurations(allLeads);

        // Override KPI revenue with Stripe data
        if (stripeCurrent) {
          kpi.revenue = stripeCurrent.programRevenue + (stripeCurrent.counterRevenue || 0);
          kpi.programRevenue = stripeCurrent.programRevenue;
          kpi.storeRevenue = 0; // Excluded from analytics
          kpi.otherRevenue = stripeCurrent.otherRevenue;
          kpi.counterRevenue = stripeCurrent.counterRevenue || 0;
          const programTotal = stripeCurrent.programRevenue + (stripeCurrent.counterRevenue || 0);
          kpi.revenueCoveragePercent = programTotal > 0 ? Math.round(programTotal / programTotal * 100) : 0;

          if (stripePrev) {
            kpi.prevRevenue = (stripePrev.programRevenue || 0) + (stripePrev.counterRevenue || 0);
            const pct = (c: number, p: number) => p === 0 ? (c > 0 ? 100 : 0) : ((c - p) / p) * 100;
            kpi.revenueChange = pct(kpi.revenue, kpi.prevRevenue);
            kpi.programRevenueChange = pct(stripeCurrent.programRevenue, stripePrev.programRevenue);
            kpi.storeRevenueChange = 0;
          }
          setRevenueTrendData(buildRevenueTrendFromStripe(
            stripeCurrent.dailyRevenue, stripeCurrent.dailyStoreRevenue,
            stripeCurrent.dailyProgramRevenue, stripeCurrent.dailyOtherRevenue || {},
            start, end, stripeCurrent.dailyCounterRevenue || {},
          ));
        } else {
          setRevenueTrendData([]);
        }

        // Extend KPI with new fields
        kpi.prevNewLeads = prevLeads.filter(l => !['csv-import', 'manual'].includes(l.source)).length;

        // Set all state
        setBriefingData(briefing);
        setFunnelData(simpleFunnel);
        setRevenueSourceData(revBySource);
        setForecastData(forecast);
        setWinRateBySource(wrBySource);
        setActionableLeads(leads);
        setKpiMetrics(kpi);
        setLeadTrendData(leadTrend);
        setDeepFunnelData(funnel);
        setChannelData(channels);
        setCampaignData(campaigns);
        setCohortData(cohorts);
        setEmailData(getEmailPerformance(journeyStats));
        setTopPagesData(getTopPages(journeyStats));
        setStageDurations(stageDurs);

        // Phase 3: Workshop data + program page funnels (async, load separately)
        fetchWorkshopPerformance(allLeads, start, end)
          .then(ws => { if (!cancelled) setWorkshopData(ws); })
          .catch(() => {});

        const startDate = new Date(start + 'T00:00:00');
        const endDate = new Date(end + 'T23:59:59');
        computeProgramPageFunnels(startDate, endDate)
          .then(funnels => { if (!cancelled) setProgramFunnels(funnels); })
          .catch(() => {});

        // Load program names for display
        import('@/services/firestorePrograms').then(({ firestoreProgramsApi }) =>
          firestoreProgramsApi.list().then(({ programs }) => {
            if (!cancelled) {
              const names: Record<string, string> = {};
              programs.forEach(p => { names[p.id] = p.name || p.slug || p.id; });
              setProgramNames(names);
            }
          })
        ).catch(() => {});

        // Load engagement data (fire-and-forget — may be slow due to user lookups)
        computeProgramEngagement(enrollments.map(e => ({
          id: e.id,
          userEmail: e.userEmail || '',
          programId: e.programId || '',
          amountPaid: e.amountPaid || 0,
          status: e.status,
          enrolledAt: e.enrolledAt || '',
          userPhone: e.userPhone || '',
        })))
          .then(engagement => { if (!cancelled) setProgramEngagement(engagement); })
          .catch(err => console.error('Engagement load failed:', err));

      } catch (error: unknown) {
        console.error('Error loading analytics data:', error);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
          lastFetchKey.current = fetchKey;
        }
      }
    }

    fetchData();
    return () => { cancelled = true; };
  }, [dateRange, activeRegion]);

  const tabs: Array<{ id: AnalyticsTab; label: string; subtitle: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Overview', subtitle: 'How are we doing?', icon: LayoutDashboard },
    { id: 'attribution', label: 'Channels', subtitle: "What's working?", icon: Target },
    { id: 'product', label: 'Page Performance', subtitle: 'Which pages convert?', icon: ShoppingBag },
    { id: 'revenue', label: 'Revenue', subtitle: "Where's the money?", icon: DollarSign },
    { id: 'engagement', label: 'Engagement', subtitle: 'Are users succeeding?', icon: Activity },
  ];

  const suspenseFallback = (
    <div className="flex items-center justify-center py-16">
      <div className="w-5 h-5 border-2 border-gray-300 dark:border-gray-600 border-t-blue-500 rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-6 h-6 text-blue-500" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Track growth, attribution, conversions, revenue, and engagement</p>
          </div>
        </div>
        <DateRangePicker value={dateRange} onChange={(v) => setDateRange(v as DateRange)} />
      </div>

      {/* Tab Bar */}
      <div className="flex items-center gap-1 border-b border-gray-200 dark:border-dark-border overflow-x-auto">
        {tabs.map(tab => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap
                ${isActive
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        isLoading ? <SkeletonDashboard /> : (
          <DashboardTab
            briefingData={briefingData}
            actionableLeads={actionableLeads}
            onViewJourney={(lead) => setSelectedJourneyLead(lead)}
            kpiProps={{
              revenue: kpiMetrics.revenue,
              prevRevenue: kpiMetrics.prevRevenue,
              programRevenue: kpiMetrics.programRevenue,
              storeRevenue: kpiMetrics.storeRevenue,
              counterRevenue: kpiMetrics.counterRevenue || 0,
              newLeads: kpiMetrics.newLeads,
              prevNewLeads: kpiMetrics.prevNewLeads,
              enrolled: kpiMetrics.enrolled,
              prevEnrolled: kpiMetrics.prevEnrolled,
              totalEnrolled: kpiMetrics.totalEnrolled,
              winRate: kpiMetrics.winRate,
              prevWinRate: kpiMetrics.prevWinRate,
              winRateEnrolled: kpiMetrics.winRateEnrolled,
              winRateLost: kpiMetrics.winRateLost,
              revenueCoveragePercent: kpiMetrics.revenueCoveragePercent,
            }}
            leadTrendData={leadTrendData}
            revenueData={revenueSourceData}
            enrollments={enrollments}
            programNames={programNames}
          />
        )
      )}

      {/* Attribution Tab */}
      {activeTab === 'attribution' && (
        isLoading ? <SkeletonDeepDive /> : (
          <DeepDiveTab
            revenueData={revenueSourceData}
            workshopData={workshopData}
            campaignData={campaignData}
          />
        )
      )}

      {/* Product Tab */}
      {activeTab === 'product' && (
        <Suspense fallback={suspenseFallback}>
          {isLoading ? <SkeletonDeepDive /> : (
            <ProductTab
              programFunnels={programFunnels}
              stageDurations={stageDurations}
              isLoading={isLoading}
              dateRange={{ start: new Date(getDateRangeBounds(dateRange).start + 'T00:00:00'), end: new Date(getDateRangeBounds(dateRange).end + 'T23:59:59') }}
            />
          )}
        </Suspense>
      )}

      {/* Revenue Tab */}
      {activeTab === 'revenue' && (
        <Suspense fallback={suspenseFallback}>
          {isLoading ? <SkeletonDeepDive /> : (
            <RevenueTab
              revenueTrend={revenueTrendData.map(d => ({
                date: d.date,
                program: d.programRevenue || 0,
                store: d.storeRevenue || 0,
                counter: d.counterRevenue || 0,
              }))}
              revenueData={revenueSourceData}
              cpRevenue={cpRevenue}
              cohortData={cohortData}
              isLoading={isLoading}
            />
          )}
        </Suspense>
      )}

      {/* Engagement Tab */}
      {activeTab === 'engagement' && (
        <Suspense fallback={suspenseFallback}>
          {isLoading ? <SkeletonDeepDive /> : (
            <EngagementTab
              programEngagement={programEngagement}
              isLoading={isLoading}
              onDrillDown={(slug) => { /* TODO: load user engagement for drill-down */ }}
            />
          )}
        </Suspense>
      )}

      {/* Journey slide-over */}
      <EnhancedJourneyTimeline
        isOpen={!!selectedJourneyLead}
        onClose={() => setSelectedJourneyLead(null)}
        sessionId=""
        leadId={selectedJourneyLead?.id}
        leadName={selectedJourneyLead?.name}
        email={selectedJourneyLead?.email}
        fetchLeadJourney={async (leadId, maxEvents) =>
          getLeadJourney(leadId, maxEvents, selectedJourneyLead?.userId, selectedJourneyLead?.email)
        }
        fetchSessionJourney={getSessionJourney}
      />
    </div>
  );
}
