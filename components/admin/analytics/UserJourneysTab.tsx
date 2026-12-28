/**
 * UserJourneysTab — Redesigned: 3-section layout driven by lead data.
 * Section A: Journey Summary (4 cards)
 * Section B: Simplified Conversion Flow + Leads by Source
 * Section C: Lead Journey Lookup (search + snapshot + timeline)
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import JourneyInsightCards from '@/components/admin/analytics/JourneyInsightCards';
import JourneyUserSearch from '@/components/admin/analytics/JourneyUserSearch';
import type { SearchResult } from '@/components/admin/analytics/JourneyUserSearch';
import InteractiveStepMap from '@/components/admin/analytics/InteractiveStepMap';
import NodeDetailPanel from '@/components/admin/analytics/NodeDetailPanel';
import type { SessionAtNode } from '@/components/admin/analytics/NodeDetailPanel';
import EnhancedJourneyTimeline from '@/components/admin/analytics/EnhancedJourneyTimeline';
import type { Lead } from '@/types/lead';
import type { ProgramEnrollment } from '@/types/programEnrollment';
import type { JourneyEvent } from '@/types/journeyEvent';
import {
  getDailyStats,
  getLeadJourney,
  getSessionJourney,
  runJourneyAggregation,
  computeSimpleFunnel,
  computeJourneySummary,
  computeLeadsBySource,
  generateLeadSnapshot,
  STAGE_PROGRESS,
} from '@/services/firestoreJourneyAnalytics';
import type {
  JourneySummaryData,
  SimpleFunnelData,
  LeadsBySourceData,
  LeadSnapshot,
} from '@/services/firestoreJourneyAnalytics';

interface Props {
  dateRange: { start: string; end: string };
  allLeads: Lead[];
  prevLeads: Lead[];
  enrollments: ProgramEnrollment[];
}

export default function UserJourneysTab({ dateRange, allLeads, prevLeads, enrollments }: Props) {
  // Computed data from leads (zero additional queries)
  const summaryData = useMemo<JourneySummaryData | null>(() => {
    if (allLeads.length === 0 && prevLeads.length === 0) return null;
    // Visitor data loaded async — start with 0
    return computeJourneySummary(
      allLeads, prevLeads,
      enrollments.map(e => ({
        amountPaid: e.amountPaid, enrolledByAdmin: e.enrolledByAdmin, status: e.status, enrolledAt: e.enrolledAt,
      })),
      [], // dailyStats loaded async, will update
    );
  }, [allLeads, prevLeads, enrollments]);

  const funnelData = useMemo<SimpleFunnelData>(
    () => computeSimpleFunnel(allLeads),
    [allLeads],
  );

  const sourceData = useMemo<LeadsBySourceData>(
    () => computeLeadsBySource(allLeads),
    [allLeads],
  );

  // Visitor count (async, supplements summary)
  const [visitorSummary, setVisitorSummary] = useState<JourneySummaryData | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadVisitors() {
      try {
        const dailyStats = await getDailyStats(dateRange.start, dateRange.end);
        if (cancelled) return;
        const enriched = computeJourneySummary(
          allLeads, prevLeads,
          enrollments.map(e => ({
            amountPaid: e.amountPaid, enrolledByAdmin: e.enrolledByAdmin, status: e.status, enrolledAt: e.enrolledAt,
          })),
          dailyStats,
        );
        setVisitorSummary(enriched);
      } catch {
        // Graceful: summary without visitors is still useful
      }
    }
    if (allLeads.length > 0 || prevLeads.length > 0) {
      loadVisitors();
    }
    return () => { cancelled = true; };
  }, [dateRange.start, dateRange.end, allLeads, prevLeads, enrollments]);

  // Use enriched summary (with visitors) if available, else base summary
  const displaySummary = visitorSummary || summaryData;

  // Refresh aggregation (demoted — only refreshes visitor count)
  const [isAggregating, setIsAggregating] = useState(false);
  const handleRefreshAggregation = useCallback(async () => {
    setIsAggregating(true);
    try {
      await runJourneyAggregation();
      // Re-fetch visitors
      const dailyStats = await getDailyStats(dateRange.start, dateRange.end);
      const enriched = computeJourneySummary(
        allLeads, prevLeads,
        enrollments.map(e => ({
          amountPaid: e.amountPaid, enrolledByAdmin: e.enrolledByAdmin, status: e.status, enrolledAt: e.enrolledAt,
        })),
        dailyStats,
      );
      setVisitorSummary(enriched);
    } catch (err) {
      console.error('Error running aggregation:', err);
    } finally {
      setIsAggregating(false);
    }
  }, [dateRange.start, dateRange.end, allLeads, prevLeads, enrollments]);

  // Funnel stage click → open NodeDetailPanel with filtered leads
  const [selectedStage, setSelectedStage] = useState<string | null>(null);

  const stageLeads = useMemo<Lead[]>(() => {
    if (!selectedStage) return [];
    const funnelLeads = allLeads.filter(l =>
      l.pipeline === 'program' && l.source !== 'counter-enrollment' && l.source !== 'csv-import' && l.source !== 'manual'
    );
    switch (selectedStage) {
      case 'Discovered': return funnelLeads;
      case 'Engaged': return funnelLeads.filter(l => (STAGE_PROGRESS[l.stage] ?? 0) >= 2 || !!l.convertedAt);
      case 'Consulted': return funnelLeads.filter(l => (STAGE_PROGRESS[l.stage] ?? 0) >= 3 || !!l.convertedAt);
      case 'Enrolled': return funnelLeads.filter(l => (STAGE_PROGRESS[l.stage] ?? 0) >= 5 || !!l.convertedAt);
      default: return [];
    }
  }, [selectedStage, allLeads]);

  const handleStageClick = useCallback((stageLabel: string) => {
    setSelectedStage(prev => (prev === stageLabel ? null : stageLabel));
  }, []);
  const closeStagePanel = useCallback(() => setSelectedStage(null), []);

  // Timeline panel
  const [selectedSession, setSelectedSession] = useState<SessionAtNode | null>(null);
  const [selectedUser, setSelectedUser] = useState<SearchResult | null>(null);
  const [leadSnapshot, setLeadSnapshot] = useState<LeadSnapshot | null>(null);
  const [timelineEvents, setTimelineEvents] = useState<JourneyEvent[]>([]);

  const handleSelectSession = useCallback((session: SessionAtNode) => {
    setSelectedSession(session);
    setSelectedUser(null);
    setLeadSnapshot(null);
    // Load snapshot if lead data available
    if (session.leadId) {
      const lead = allLeads.find(l => l.id === session.leadId);
      if (lead) {
        getLeadJourney(session.leadId, 200, lead.email ? undefined : undefined, lead.email).then(events => {
          setTimelineEvents(events);
          setLeadSnapshot(generateLeadSnapshot(lead, events));
        }).catch(() => {});
      }
    }
  }, [allLeads]);

  // Client-side search over allLeads
  const searchAdapter = useCallback(
    async (term: string, maxResults = 10): Promise<SearchResult[]> => {
      const q = term.toLowerCase();
      return allLeads
        .filter(l => {
          const name = `${l.firstName} ${l.lastName}`.toLowerCase();
          return name.includes(q) || l.email?.toLowerCase().includes(q) || l.phone?.includes(q);
        })
        .slice(0, maxResults)
        .map(l => ({
          id: l.id,
          name: `${l.firstName} ${l.lastName}`.trim() || 'Unknown',
          email: l.email,
          phone: l.phone,
          source: l.source,
        }));
    },
    [allLeads],
  );

  const handleSelectUser = useCallback((lead: SearchResult) => {
    setSelectedUser(lead);
    setSelectedSession({
      sessionId: '',
      leadId: lead.id,
      leadName: lead.name,
      email: lead.email,
      isIdentified: true,
    });
    // Load snapshot
    const fullLead = allLeads.find(l => l.id === lead.id);
    if (fullLead) {
      getLeadJourney(lead.id, 200, undefined, fullLead.email).then(events => {
        setTimelineEvents(events);
        setLeadSnapshot(generateLeadSnapshot(fullLead, events));
      }).catch(() => {});
    }
  }, [allLeads]);

  const closeTimeline = useCallback(() => {
    setSelectedSession(null);
    setSelectedUser(null);
    setLeadSnapshot(null);
    setTimelineEvents([]);
  }, []);

  // No-op fetch sessions adapter (funnel uses leads directly)
  const noopFetchSessions = useCallback(
    async () => ({ sessions: [], hasMore: false }),
    [],
  );

  const isDataLoading = allLeads.length === 0 && !summaryData;

  return (
    <div className="space-y-6">
      {/* Section A: Journey Summary Cards */}
      <JourneyInsightCards summary={displaySummary} isLoading={isDataLoading} />

      {/* Section B: Conversion Flow + Leads by Source */}
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
            Program Conversion Funnel
          </h3>
          <button
            onClick={handleRefreshAggregation}
            disabled={isAggregating}
            className="inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-medium rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            title="Re-run daily aggregation to refresh visitor tracking"
          >
            <RefreshCw className={`w-3 h-3 ${isAggregating ? 'animate-spin' : ''}`} />
            {isAggregating ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
        <InteractiveStepMap
          funnelData={funnelData}
          sourceData={sourceData}
          onStageClick={handleStageClick}
          isLoading={isDataLoading}
        />
      </div>

      {/* Section C: Lead Journey Lookup */}
      <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-6">
        <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-4">
          Lead Journey Lookup
        </h3>
        <div className="max-w-md">
          <JourneyUserSearch
            onSelectUser={handleSelectUser}
            searchFn={searchAdapter}
          />
        </div>
        {allLeads.length === 0 && !isDataLoading && (
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-4">
            No leads in selected period. Try expanding the date range.
          </p>
        )}
      </div>

      {/* Funnel Stage Detail Panel */}
      <NodeDetailPanel
        nodeId={selectedStage || ''}
        nodeLabel={selectedStage || ''}
        nodeStats={null}
        isOpen={selectedStage !== null}
        onClose={closeStagePanel}
        onSelectSession={handleSelectSession}
        fetchSessions={noopFetchSessions}
        startDate={dateRange.start}
        endDate={dateRange.end}
        leads={stageLeads}
      />

      {/* Enhanced Timeline with Lead Snapshot */}
      <EnhancedJourneyTimeline
        isOpen={selectedSession !== null}
        onClose={closeTimeline}
        sessionId={selectedSession?.sessionId || ''}
        leadId={selectedSession?.leadId}
        leadName={selectedSession?.leadName}
        email={selectedSession?.email}
        deviceType={selectedSession?.deviceType}
        utmSource={selectedSession?.utmSource}
        landingPage={selectedSession?.landingPage}
        dataQuality={selectedSession?.dataQuality}
        conversionContext={selectedSession?.context}
        fetchLeadJourney={getLeadJourney}
        fetchSessionJourney={getSessionJourney}
        leadSnapshot={leadSnapshot}
      />
    </div>
  );
}
