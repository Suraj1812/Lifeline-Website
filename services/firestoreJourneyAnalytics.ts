/**
 * Firestore query service for CRM Journey Analytics Dashboard
 *
 * Provides data fetching and aggregation functions for the analytics
 * dashboard: daily stats, funnels, channel attribution, campaigns,
 * cohorts, email performance, and KPI metrics.
 */
import {
  collection,
  collectionGroup,
  doc,
  documentId,
  getDoc,
  Timestamp,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  startAfter,
} from 'firebase/firestore';
import type { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { getRegionCollections } from '@/services/collectionNames';
import { getActiveRegion, apiRequest } from '@/services/api';
import type { JourneyEvent, JourneyDailyStat, FlowNodeStats, FlowEdgeStats, FlowPathEntry } from '@/types/journeyEvent';
import type { Lead } from '@/types/lead';
import { getPipelineForSource } from '@/types/lead';
import { classifyEventToStage } from '@/services/journeyClassifier';

// Region-aware collections getter (admin-only service)
const COLLECTIONS = () => getRegionCollections(getActiveRegion());

// ---------------------------------------------------------------------------
// Admin actions
// ---------------------------------------------------------------------------

/**
 * Trigger the daily journey aggregation on-demand (admin only).
 */
export async function runJourneyAggregation(): Promise<void> {
  await apiRequest('/journey/run-aggregation', { method: 'POST', requireAuth: true });
}

// ---------------------------------------------------------------------------
// Exported helper types
// ---------------------------------------------------------------------------

export interface ConversionFunnelData {
  stages: Array<{
    stage: string;
    label: string;
    count: number;
    rate: number;
  }>;
}

export interface ChannelData {
  channel: string;
  sessions: number;
  pageViews: number;
  conversions: number;
}

export interface CampaignData {
  campaign: string;
  sessions: number;
  conversions: number;
  revenue: number;
  conversionRate: number;
}

export interface HotLead {
  id: string;
  name: string;
  email: string;
  score: number;
  temperature: string;
  stage: string;
  source: string;
  userId?: string;
  lastActivity?: {
    eventType: string;
    timestamp: string;
    pageUrl?: string;
  };
}

// ---------------------------------------------------------------------------
// Actionable Leads types
// ---------------------------------------------------------------------------

export type ActionableSignalPriority = 1 | 2 | 3 | 4;

export type ActionableSignalTag =
  | 'abandoned_checkout'
  | 'pending_checkout'
  | 'cart_abandoned'
  | 'repeat_program_view'
  | 'visited_enroll_page'
  | 'repeat_workshop_reg'
  | 'form_enquiry'
  | 'selfcare_assessment'
  | 'email_engaged'
  | 'payment_issue'
  | 'health_page_views'
  | 'email_opens'
  | 'overdue_followup';

export interface ActionableSignal {
  tag: ActionableSignalTag;
  priority: ActionableSignalPriority;
  label: string;
  detail?: string;
  timestamp: string;
  programSlug?: string;
  programTitle?: string;
}

export interface ActionableLead {
  id: string;
  name: string;
  email: string;
  stage: string;
  source: string;
  userId?: string;
  phone?: string;
  whatsappOptIn?: boolean;
  signals: ActionableSignal[];
  topSignal: ActionableSignal;
  mostRecentSignalAt: string;
  programSlug?: string;
  programTitle?: string;
  lastContactedAt?: string;
}

export interface CohortData {
  month: string;
  totalLeads: number;
  conversions: number;
  conversionRate: number;
  revenue: number;
}

export interface EmailPerformanceData {
  sent: number;
  accepted: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  temporaryFailed: number;
  unsubscribed: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
  deliveryRate: number;
  complaintRate: number;
  unsubscribeRate: number;
}

export interface KPIMetrics {
  totalLeads: number;
  newLeads: number;
  conversionRate: number;
  revenue: number;
  programRevenue: number;
  storeRevenue: number;
  otherRevenue: number;
  totalLeadsChange: number;
  newLeadsChange: number;
  conversionRateChange: number;
  revenueChange: number;
  programRevenueChange: number;
  storeRevenueChange: number;
  counterRevenue?: number;
  // New KPI fields — enrolled, win rate, previous-period values, coverage
  prevRevenue: number;
  prevNewLeads: number;
  enrolled: number;
  prevEnrolled: number;
  totalEnrolled: number;
  winRate: number;
  prevWinRate: number;
  winRateEnrolled: number;
  winRateLost: number;
  winRateTotal: number;
  revenueCoveragePercent: number;
}

export interface DailyBriefingAlert {
  type: 'info' | 'warning' | 'success';
  message: string;
}

export interface DailyBriefingData {
  yesterday: {
    newLeads: number;
    enquiries: number;
    enrolled: number;
    enrolledNames: string[];
    revenue: number;
    counterRevenue: number;
    vsLastWeek: { newLeads: number; enrolled: number; revenue: number };
  };
  today: {
    followUpsDue: number;
    overdueFollowUps: number;
    abandonedCheckouts: number;
  };
  alerts: DailyBriefingAlert[];
  allClear: boolean;
}

export interface SimpleFunnelData {
  stages: Array<{
    label: string;
    count: number;
    conversionFromPrev: number;
  }>;
  biggestDropoff: { from: string; to: string; dropPercent: number } | null;
  topLostReason: { reason: string; count: number } | null;
  directEnrollments: number;
}

export interface PipelineForecastData {
  totalForecast: number;
  stageBreakdown: Array<{
    stage: string;
    label: string;
    leadCount: number;
    historicalConvRate: number;
    avgValue: number;
    expectedRevenue: number;
  }>;
  highestROIAction: { stage: string; label: string; valuePerConversion: number } | null;
  hasEnoughData: boolean;
}

export interface RevenueBySourceData {
  sources: Array<{
    label: string;
    key: string;
    amount: number;
    count: number;
  }>;
  totalAttributed: number;
  totalStripe: number;
  coveragePercent: number;
  sourceBreakdown: AttributionBreakdownRow[];
  utmSourceBreakdown: AttributionBreakdownRow[];
  utmCampaignBreakdown: AttributionBreakdownRow[];
  workshopBreakdown: AttributionBreakdownRow[];
}

export interface AttributionBreakdownRow {
  key: string;
  label: string;
  leads: number;
  programEnrollments: number;
  revenue: number;
  enrollmentRate: number;
}

export interface WorkshopPerformanceData {
  workshops: Array<{
    id: string;
    title: string;
    date: string;
    registrations: number;
    attended: number;
    leadsCreated: number;
    enrolled: number;
    revenue: number;
    convPercent: number;
    sourceBreakdown: Array<{ source: string; count: number; percent: number }>;
  }>;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

const getCollectionRef = (name: string) => {
  if (!db) {
    console.warn('Firestore not initialized - analytics data will not be available');
    return null;
  }
  return collection(db, name);
};

/** Safely divide two numbers, returning 0 when the divisor is 0. */
const safeDivide = (numerator: number, denominator: number): number =>
  denominator === 0 ? 0 : numerator / denominator;

/** Format a Date as YYYY-MM-DD using IST timezone for consistent daily boundaries. */
const formatDateKey = (date: Date): string => {
  // Use IST timezone for consistent daily boundaries
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
  return formatter.format(date); // Returns YYYY-MM-DD
};

/** Generate an array of YYYY-MM-DD strings between start and end (inclusive). */
const generateDateRange = (start: string, end: string): string[] => {
  const dates: string[] = [];
  const current = new Date(start + 'T00:00:00');
  const endDate = new Date(end + 'T00:00:00');
  while (current <= endDate) {
    dates.push(formatDateKey(current));
    current.setDate(current.getDate() + 1);
  }
  return dates;
};

/** Extract YYYY-MM-DD from a Firestore Timestamp or ISO string (IST-aware). */
const toDateKey = (timestamp: unknown): string => {
  if (!timestamp) return '';
  if (typeof timestamp === 'object' && timestamp !== null && 'toDate' in timestamp) {
    return formatDateKey((timestamp as { toDate: () => Date }).toDate());
  }
  if (typeof timestamp === 'string') {
    return formatDateKey(new Date(timestamp));
  }
  return '';
};

/** Percentage change: ((current - prev) / prev) * 100. */
const pctChange = (current: number, prev: number): number => {
  if (prev === 0) return current > 0 ? 100 : 0;
  return ((current - prev) / prev) * 100;
};

/** Convert a Firestore doc snapshot to a JourneyDailyStat. */
const docToDailyStat = (docSnap: { id: string; data: () => Record<string, unknown> }): JourneyDailyStat => {
  const data = docSnap.data() as Record<string, unknown>;
  return {
    id: docSnap.id,
    totalPageViews: (data.totalPageViews as number) || 0,
    uniqueSessions: (data.uniqueSessions as number) || 0,
    uniqueIdentifiedVisitors: (data.uniqueIdentifiedVisitors as number) || 0,
    emailsSent: (data.emailsSent as number) || 0,
    emailsOpened: (data.emailsOpened as number) || 0,
    emailsClicked: (data.emailsClicked as number) || 0,
    emailsBounced: (data.emailsBounced as number) || 0,
    emailsAccepted: (data.emailsAccepted as number) || 0,
    emailsDelivered: (data.emailsDelivered as number) || 0,
    emailsComplained: (data.emailsComplained as number) || 0,
    emailsTemporaryFailed: (data.emailsTemporaryFailed as number) || 0,
    emailsUnsubscribed: (data.emailsUnsubscribed as number) || 0,
    emailOpenRate: (data.emailOpenRate as number) || 0,
    emailClickRate: (data.emailClickRate as number) || 0,
    formsSubmitted: (data.formsSubmitted as number) || 0,
    checkoutsStarted: (data.checkoutsStarted as number) || 0,
    ordersPlaced: (data.ordersPlaced as number) || 0,
    programsEnrolled: (data.programsEnrolled as number) || 0,
    workshopsRegistered: (data.workshopsRegistered as number) || 0,
    topPages: ((data.topPages as Array<Record<string, unknown>>) || []).map(p => ({
      path: (p.path as string) || '',
      views: (p.views as number) ?? (p.count as number) ?? 0,
    })),
    byChannel: (data.byChannel as Record<string, { sessions: number; pageViews: number; conversions: number }>) || {},
    byUtmSource: (data.byUtmSource as Record<string, { sessions: number; conversions: number }>) || {},
    byUtmCampaign: (data.byUtmCampaign as Record<string, { sessions: number; conversions: number; revenue: number }>) || {},
    updatedAt: (data.updatedAt as string) || '',
    flowNodes: (data.flowNodes as FlowNodeStats[]) || undefined,
    flowEdges: (data.flowEdges as FlowEdgeStats[]) || undefined,
    flowPaths: (data.flowPaths as FlowPathEntry[]) || undefined,
  };
};

/** Convert a Firestore doc snapshot to a JourneyEvent. */
const docToJourneyEvent = (docSnap: { id: string; data: () => Record<string, unknown> }): JourneyEvent => {
  const data = docSnap.data() as Record<string, unknown>;
  return {
    id: docSnap.id,
    sessionId: (data.sessionId as string) || '',
    leadId: data.leadId as string | undefined,
    userId: (data.userId as string) || (data.uid as string) || undefined,
    email: data.email as string | undefined,
    eventType: data.eventType as JourneyEvent['eventType'],
    timestamp: (data.timestamp as { toDate?: () => Date })?.toDate?.()?.toISOString() || (data.timestamp as string) || '',
    source: (data.source as JourneyEvent['source']) || 'website',
    channel: data.channel as string | undefined,
    emailMessageId: data.emailMessageId as string | undefined,
    emailCampaignId: data.emailCampaignId as string | undefined,
    emailTemplateId: data.emailTemplateId as string | undefined,
    emailSubject: data.emailSubject as string | undefined,
    pageUrl: data.pageUrl as string | undefined,
    pagePath: data.pagePath as string | undefined,
    pageTitle: data.pageTitle as string | undefined,
    pageReferrer: data.pageReferrer as string | undefined,
    utmSource: data.utmSource as string | undefined,
    utmMedium: data.utmMedium as string | undefined,
    utmCampaign: data.utmCampaign as string | undefined,
    utmContent: data.utmContent as string | undefined,
    utmTerm: data.utmTerm as string | undefined,
    llt: data.llt as string | undefined,
    metadata: data.metadata as Record<string, unknown> | undefined,
    isBot: data.isBot as boolean | undefined,
    botConfidence: data.botConfidence as number | undefined,
    consentAnalytics: data.consentAnalytics as boolean | undefined,
    userAgent: data.userAgent as string | undefined,
    deviceType: data.deviceType as string | undefined,
    createdAt: (data.createdAt as { toDate?: () => Date })?.toDate?.()?.toISOString() || (data.createdAt as string) || '',
  };
};

// ---------------------------------------------------------------------------
// Journey composite resolver helpers
// ---------------------------------------------------------------------------

const normalizeEmail = (email?: string): string | undefined =>
  email?.trim().toLowerCase() || undefined;

const EXCLUDED_PROGRAM_ANALYTICS_SOURCES = new Set(['csv-import', 'manual']);

function isRawReportableProgramLead(data: Record<string, unknown>): boolean {
  const source = String(data.source || 'manual');
  return derivePipeline(data) === 'program' && !EXCLUDED_PROGRAM_ANALYTICS_SOURCES.has(source);
}

function isReportableProgramLead(lead: Lead): boolean {
  return lead.pipeline === 'program' && !EXCLUDED_PROGRAM_ANALYTICS_SOURCES.has(lead.source);
}

function sourceLabel(source: string): string {
  const sourceLabels: Record<string, string> = {
    'program-interest': 'Showed Interest',
    'health-condition': 'Health Inquiry',
    'contact-form': 'Contacted Us',
    'checkout': 'Started Purchase',
    'subscription': 'Subscription',
    'program-enrollment': 'Purchased Online',
    'selfcare-assessment': 'Took Assessment',
    'callback-request': 'Requested Callback',
    'workshop-registration': 'Workshop Sign-up',
    'workshop-subscription': 'Workshop Subscriber',
    'csv-import': 'Imported',
    'manual': 'Added Manually',
    'counter-enrollment': 'Manual Enrollment',
    'cp-booking': 'Booked CP Session',
  };
  return sourceLabels[source] || source
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function parseWorkshopTitle(sourceDetail?: string, workshopId?: string): string {
  if (sourceDetail?.startsWith('Workshop registration: ')) {
    return sourceDetail.replace('Workshop registration: ', '').trim();
  }
  if (sourceDetail?.trim()) return sourceDetail.trim();
  if (workshopId) return `Workshop ${workshopId.slice(0, 8)}`;
  return 'Workshop';
}

function createEmptyRevenueBySourceData(): RevenueBySourceData {
  return {
    sources: [],
    totalAttributed: 0,
    totalStripe: 0,
    coveragePercent: 100,
    sourceBreakdown: [],
    utmSourceBreakdown: [],
    utmCampaignBreakdown: [],
    workshopBreakdown: [],
  };
}

function docToLead(docSnap: { id: string; data: () => Record<string, unknown> }): Lead {
  const data = docSnap.data();
  const src = (data.source as Lead['source']) || 'manual';
  const pipeline = (data.pipeline as Lead['pipeline']) || getPipelineForSource(src);
  let stage = (data.stage as Lead['stage']) || 'new';
  if (pipeline === 'ecommerce' && stage === 'enrolled') stage = 'purchased';
  return {
    id: docSnap.id,
    firstName: (data.firstName as string) || '',
    lastName: (data.lastName as string) || '',
    email: (data.email as string) || '',
    phone: data.phone as string | undefined,
    whatsappOptIn: Boolean(data.whatsappOptIn),
    source: src,
    sourceDetail: data.sourceDetail as string | undefined,
    originalSource: data.originalSource as Lead['originalSource'],
    lastSource: data.lastSource as Lead['lastSource'],
    pageUrl: data.pageUrl as string | undefined,
    utmSource: data.utmSource as string | undefined,
    utmMedium: data.utmMedium as string | undefined,
    utmCampaign: data.utmCampaign as string | undefined,
    workshopId: data.workshopId as string | undefined,
    programInterest: data.programInterest as string | undefined,
    healthCondition: data.healthCondition as string | undefined,
    contactType: data.contactType as Lead['contactType'],
    concern: data.concern as string | undefined,
    message: data.message as string | undefined,
    pipeline,
    stage,
    stageChangedAt: (data.stageChangedAt as { toDate?: () => Date })?.toDate?.()?.toISOString() || (data.stageChangedAt as string) || '',
    lostReason: data.lostReason as string | undefined,
    tags: (data.tags as string[]) || [],
    listId: data.listId as string | undefined,
    assignedTo: data.assignedTo as string | undefined,
    assignedToName: data.assignedToName as string | undefined,
    score: (data.score as number) || 0,
    temperature: (data.temperature as Lead['temperature']) || 'cold',
    lastContactedAt: (data.lastContactedAt as { toDate?: () => Date })?.toDate?.()?.toISOString() || (data.lastContactedAt as string) || undefined,
    nextFollowUpAt: (data.nextFollowUpAt as { toDate?: () => Date })?.toDate?.()?.toISOString() || (data.nextFollowUpAt as string) || undefined,
    followUpCount: (data.followUpCount as number) || 0,
    convertedAt: (data.convertedAt as { toDate?: () => Date })?.toDate?.()?.toISOString() || (data.convertedAt as string) || undefined,
    enrollmentId: data.enrollmentId as string | undefined,
    orderId: data.orderId as string | undefined,
    revenue: data.revenue as number | undefined,
    revenueCurrency: data.revenueCurrency as string | undefined,
    customFields: (data.customFields as Record<string, unknown>) || {},
    createdAt: (data.createdAt as { toDate?: () => Date })?.toDate?.()?.toISOString() || (data.createdAt as string) || '',
    updatedAt: (data.updatedAt as { toDate?: () => Date })?.toDate?.()?.toISOString() || (data.updatedAt as string) || '',
    createdBy: data.createdBy as string | undefined,
  };
}

function addBreakdownRow(
  map: Map<string, { label: string; leads: number; programEnrollments: number; revenue: number }>,
  key: string,
  label: string,
  change: Partial<{ leads: number; programEnrollments: number; revenue: number }>,
) {
  const existing = map.get(key) || { label, leads: 0, programEnrollments: 0, revenue: 0 };
  existing.leads += change.leads || 0;
  existing.programEnrollments += change.programEnrollments || 0;
  existing.revenue += change.revenue || 0;
  map.set(key, existing);
}

function finalizeBreakdown(
  map: Map<string, { label: string; leads: number; programEnrollments: number; revenue: number }>,
): AttributionBreakdownRow[] {
  return [...map.entries()]
    .map(([key, row]) => ({
      key,
      label: row.label,
      leads: row.leads,
      programEnrollments: row.programEnrollments,
      revenue: row.revenue,
      enrollmentRate: safeDivide(row.programEnrollments, row.leads),
    }))
    .filter(row => row.leads > 0 || row.programEnrollments > 0 || row.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue || b.programEnrollments - a.programEnrollments || b.leads - a.leads);
}

function buildLeadLookup(leads: Lead[]): Map<string, Lead[]> {
  const byEmail = new Map<string, Lead[]>();
  for (const lead of leads) {
    const email = normalizeEmail(lead.email);
    if (!email || lead.pipeline !== 'program') continue;
    if (!byEmail.has(email)) byEmail.set(email, []);
    byEmail.get(email)!.push(lead);
  }
  for (const entries of byEmail.values()) {
    entries.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }
  return byEmail;
}

function selectLeadForEnrollment(leads: Lead[] | undefined, enrolledAt: string): Lead | null {
  if (!leads || leads.length === 0) return null;
  const enrolledAtMs = new Date(enrolledAt).getTime();
  const eligible = leads.filter(lead => new Date(lead.createdAt).getTime() <= enrolledAtMs);
  const candidates = eligible.length > 0 ? eligible : leads;

  // Sort: prefer leads with UTM/sourceDetail (meaningful attribution), then most recent
  candidates.sort((a, b) => {
    const aHasAttribution = !!(a.utmSource || a.sourceDetail);
    const bHasAttribution = !!(b.utmSource || b.sourceDetail);
    if (aHasAttribution && !bHasAttribution) return -1;
    if (!aHasAttribution && bHasAttribution) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return candidates[0] || null;
}

function getSourceBreakdownBucket(lead: Lead | null): { key: string; label: string } {
  if (!lead) return { key: 'unattributed', label: 'Unattributed' };
  const source = lead.originalSource || lead.source;
  if (source === 'workshop-subscription' || lead.workshopId) {
    return { key: 'workshops', label: 'Workshops' };
  }
  return { key: source || 'unknown', label: sourceLabel(source || 'unknown') };
}

function getUtmSourceBucket(lead: Lead | null): { key: string; label: string } {
  const utmSource = lead?.utmSource?.trim();
  if (!utmSource) return { key: 'no_utm_source', label: 'No UTM Source' };
  return {
    key: utmSource.toLowerCase(),
    label: utmSource.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
  };
}

function getUtmCampaignBucket(lead: Lead | null): { key: string; label: string } {
  const utmCampaign = lead?.utmCampaign?.trim();
  if (!utmCampaign) return { key: 'no_utm_campaign', label: 'No UTM Campaign' };
  return {
    key: utmCampaign.toLowerCase(),
    label: utmCampaign.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
  };
}

function getWorkshopBreakdownBucket(lead: Lead | null): { key: string; label: string } | null {
  if (!lead) return null;
  if ((lead.originalSource || lead.source) !== 'workshop-subscription' && !lead.workshopId) return null;
  const label = parseWorkshopTitle(lead.sourceDetail, lead.workshopId);
  return { key: lead.workshopId || label.toLowerCase(), label };
}

function getOverviewRevenueBucket(lead: Lead | null): { key: string; label: string } {
  if (!lead) return { key: 'unattributed', label: 'Unattributed' };
  if ((lead.originalSource || lead.source) === 'workshop-subscription' || lead.workshopId) {
    return { key: 'workshops', label: 'Workshops' };
  }
  const utmSrc = (lead.utmSource || '').toLowerCase();
  const utmMed = (lead.utmMedium || '').toLowerCase();
  if (utmMed === 'email') return { key: 'email', label: 'Email Campaigns' };
  if (['facebook', 'instagram', 'google', 'meta', 'fb', 'ig'].some(s => utmSrc.includes(s))) {
    return { key: 'ads', label: 'Ads / Social' };
  }
  return { key: 'organic', label: 'Organic / Direct' };
}

async function safeQuery<T>(label: string, fn: () => Promise<T>, fallback?: T): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    console.error(`[journey:${label}] query failed:`, err);
    return (fallback ?? ([] as unknown as T));
  }
}

function mergeDedupSort(events: JourneyEvent[], max: number): JourneyEvent[] {
  const seen = new Set<string>();
  const deduped: JourneyEvent[] = [];
  for (const ev of events) {
    if (!seen.has(ev.id)) {
      seen.add(ev.id);
      deduped.push(ev);
    }
  }
  deduped.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return deduped.slice(0, max);
}

/** Resolve a Firestore Timestamp or ISO string to ISO. */
const toISOString = (val: unknown): string => {
  if (!val) return '';
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return '';
};

// ---------------------------------------------------------------------------
// Supplemental legacy source fetchers — each returns JourneyEvent[]
// ---------------------------------------------------------------------------

function fetchLeadActivitiesForJourney(leadId: string): Promise<JourneyEvent[]> {
  return safeQuery('leadActivities', async () => {
    const ref = getCollectionRef(COLLECTIONS().leadActivities);
    if (!ref) return [];
    const q = query(ref, where('leadId', '==', leadId), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map(doc => {
      const d = doc.data() as Record<string, unknown>;
      const actType = (d.type as string) || (d.activityType as string) || '';
      let eventType: JourneyEvent['eventType'] = 'form_submitted';
      if (actType === 'note') eventType = 'note_added';
      else if (actType === 'email') eventType = 'email_sent';
      else if (actType === 'call') eventType = 'call_logged';
      else if (actType === 'sms') eventType = 'sms_sent';
      else if (actType === 'whatsapp') eventType = 'whatsapp_sent';
      else if (actType === 'stage-change' || actType === 'stage_change') eventType = 'stage_changed';
      else if (actType === 'assignment') eventType = 'lead_assigned';
      else if (actType.startsWith('tag')) eventType = 'tag_changed';
      return {
        id: `crm-activity-${doc.id}`,
        sessionId: '',
        leadId: (d.leadId as string) || leadId,
        eventType,
        timestamp: toISOString(d.createdAt),
        source: 'crm' as const,
        metadata: {
          title: d.title,
          description: d.description,
          emailSubject: d.emailSubject,
          callDuration: d.callDuration,
          callOutcome: d.callOutcome,
          smsBody: d.smsBody,
          whatsappBody: d.whatsappBody,
          fromStage: d.fromStage,
          toStage: d.toStage,
          activityType: actType,
        },
        createdAt: toISOString(d.createdAt),
      } as JourneyEvent;
    });
  });
}

function fetchOrdersForJourney(email: string): Promise<JourneyEvent[]> {
  return safeQuery('orders', async () => {
    const ref = getCollectionRef(COLLECTIONS().orders);
    if (!ref) return [];
    const q = query(ref, where('customerEmail', '==', email), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map(doc => {
      const d = doc.data() as Record<string, unknown>;
      const items = d.items as unknown[];
      return {
        id: `crm-order-${doc.id}`,
        sessionId: '',
        email,
        eventType: 'order_placed' as const,
        timestamp: toISOString(d.createdAt),
        source: 'crm' as const,
        metadata: {
          total: d.total,
          itemCount: Array.isArray(items) ? items.length : 0,
          paymentStatus: d.paymentStatus,
          orderId: doc.id,
        },
        createdAt: toISOString(d.createdAt),
      } as JourneyEvent;
    });
  });
}

function fetchEnrollmentsForJourney(email: string): Promise<JourneyEvent[]> {
  return safeQuery('enrollments', async () => {
    const ref = getCollectionRef(COLLECTIONS().programEnrollments);
    if (!ref) return [];
    const q = query(ref, where('userEmail', '==', email), orderBy('enrolledAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .filter(doc => (doc.data() as Record<string, unknown>).status !== 'pending')
      .map(doc => {
        const d = doc.data() as Record<string, unknown>;
        return {
          id: `crm-enrollment-${doc.id}`,
          sessionId: '',
          email,
          eventType: 'program_enrolled' as const,
          timestamp: toISOString(d.enrolledAt),
          source: 'crm' as const,
          metadata: {
            programSlug: d.programSlug || d.programId,
            programTitle: d.programTitle,
            amountPaid: d.amountPaid,
            status: d.status,
          },
          createdAt: toISOString(d.enrolledAt),
        } as JourneyEvent;
      });
  });
}

function fetchFormSubmissionsForJourney(leadId: string, email?: string): Promise<JourneyEvent[]> {
  return safeQuery('formSubmissions', async () => {
    const ref = getCollectionRef(COLLECTIONS().formSubmissions);
    if (!ref) return [];
    // Try leadId first
    const leadQ = query(ref, where('leadId', '==', leadId), orderBy('submittedAt', 'desc'), limit(50));
    const leadSnap = await getDocs(leadQ);
    let docs = leadSnap.docs;
    // Fallback to email if no leadId results
    if (docs.length === 0 && email) {
      const emailQ = query(ref, where('submitterEmail', '==', email), orderBy('submittedAt', 'desc'), limit(50));
      const emailSnap = await getDocs(emailQ);
      docs = emailSnap.docs;
    }
    return docs.map(doc => {
      const d = doc.data() as Record<string, unknown>;
      return {
        id: `crm-form-${doc.id}`,
        sessionId: '',
        leadId: (d.leadId as string) || leadId,
        email: (d.submitterEmail as string) || email,
        eventType: 'form_submitted' as const,
        timestamp: toISOString(d.submittedAt),
        source: 'crm' as const,
        metadata: {
          formName: d.formName || d.formType,
          dataKeys: d.data ? Object.keys(d.data as object) : [],
        },
        createdAt: toISOString(d.submittedAt),
      } as JourneyEvent;
    });
  });
}

function fetchEmailLogsForJourney(email: string): Promise<JourneyEvent[]> {
  return safeQuery('emailLogs', async () => {
    if (!db) return [];
    const ref = collection(db, 'lifeline_email_logs');
    const q = query(ref, where('to', '==', email), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map(doc => {
      const d = doc.data() as Record<string, unknown>;
      return {
        id: `crm-email-${doc.id}`,
        sessionId: '',
        email,
        eventType: 'email_sent' as const,
        timestamp: toISOString(d.createdAt),
        source: 'crm' as const,
        emailSubject: (d.subject as string) || undefined,
        metadata: {
          subject: d.subject,
          status: d.status,
          deliveryEvents: d.deliveryEvents,
          templateId: d.templateId,
        },
        createdAt: toISOString(d.createdAt),
      } as JourneyEvent;
    });
  });
}

function fetchWorkshopRegsForJourney(leadId: string, email?: string): Promise<JourneyEvent[]> {
  return safeQuery('workshopRegs', async () => {
    if (!db) return [];
    // Collection group query across workshops/{id}/registrations
    const groupRef = collectionGroup(db, 'registrations');
    // Try leadId first
    const leadQ = query(groupRef, where('leadId', '==', leadId), orderBy('registeredAt', 'desc'), limit(50));
    const leadSnap = await getDocs(leadQ);
    let docs = leadSnap.docs;
    if (docs.length === 0 && email) {
      const emailQ = query(groupRef, where('email', '==', email), orderBy('registeredAt', 'desc'), limit(50));
      const emailSnap = await getDocs(emailQ);
      docs = emailSnap.docs;
    }
    return docs.map(doc => {
      const d = doc.data() as Record<string, unknown>;
      return {
        id: `crm-workshop-${doc.id}`,
        sessionId: '',
        leadId: (d.leadId as string) || leadId,
        email: (d.email as string) || email,
        eventType: 'workshop_registered' as const,
        timestamp: toISOString(d.registeredAt),
        source: 'crm' as const,
        metadata: {
          workshopTitle: d.workshopTitle,
          status: d.status,
          hearAboutUs: d.hearAboutUs,
        },
        createdAt: toISOString(d.registeredAt),
      } as JourneyEvent;
    });
  });
}

// ---------------------------------------------------------------------------
// Journey coverage computation
// ---------------------------------------------------------------------------

export interface JourneyCoverage {
  hasTrackedJourney: boolean;
  hasCRM: boolean;
  hasOrders: boolean;
  hasEnrollments: boolean;
  hasForms: boolean;
  hasEmails: boolean;
  hasWorkshops: boolean;
  sources: string[];
  missingSignals: string[];
}

export function computeJourneyCoverage(events: JourneyEvent[]): JourneyCoverage {
  const sourceSet = new Set<string>();
  let hasTracked = false;
  let hasCRM = false;
  let hasOrders = false;
  let hasEnrollments = false;
  let hasForms = false;
  let hasEmails = false;
  let hasWorkshops = false;

  for (const ev of events) {
    if (ev.source !== 'crm') hasTracked = true;
    if (ev.source === 'crm') hasCRM = true;
    if (ev.id.startsWith('crm-order-') || (ev.eventType === 'order_placed' && ev.source !== 'crm')) hasOrders = true;
    if (ev.id.startsWith('crm-enrollment-') || (ev.eventType === 'program_enrolled' && ev.source !== 'crm')) hasEnrollments = true;
    if (ev.id.startsWith('crm-form-') || (ev.eventType === 'form_submitted' && ev.source !== 'crm')) hasForms = true;
    if (ev.id.startsWith('crm-email-') || (ev.eventType === 'email_sent' && ev.source !== 'crm')) hasEmails = true;
    if (ev.id.startsWith('crm-workshop-') || (ev.eventType === 'workshop_registered' && ev.source !== 'crm')) hasWorkshops = true;
  }

  const sources: string[] = [];
  if (hasTracked) sources.push('Website/App Tracking');
  if (hasCRM) sources.push('CRM');
  if (hasOrders) sources.push('Orders');
  if (hasEnrollments) sources.push('Enrollments');
  if (hasForms) sources.push('Forms');
  if (hasEmails) sources.push('Emails');
  if (hasWorkshops) sources.push('Workshops');

  const missing: string[] = [];
  if (!hasTracked) missing.push('Website/App tracking not yet linked');
  if (!hasCRM) missing.push('No CRM activity');
  if (!hasOrders) missing.push('No orders');
  if (!hasEmails) missing.push('No email logs');

  // Only flag enrollment/workshop as missing if lead is in a relevant stage
  sourceSet.clear(); // not used further

  return {
    hasTrackedJourney: hasTracked,
    hasCRM,
    hasOrders,
    hasEnrollments,
    hasForms,
    hasEmails,
    hasWorkshops,
    sources,
    missingSignals: missing,
  };
}

// ---------------------------------------------------------------------------
// Today's real-time supplement (raw journey_events query)
// ---------------------------------------------------------------------------

/** 30-second date-aware cache — invalidates on UTC date rollover. */
let todayStatsCache: { date: string; data: JourneyDailyStat | null; expiry: number } | null = null;

/**
 * Query today's raw `page_viewed` events from the journeyEvents collection
 * to provide same-day visibility in the analytics dashboard.
 * Returns null when there are no events or on index errors (graceful fallback).
 */
async function fetchTodayPageStats(): Promise<JourneyDailyStat | null> {
  const todayUTC = new Date().toISOString().slice(0, 10);
  if (todayStatsCache && todayStatsCache.date === todayUTC && Date.now() < todayStatsCache.expiry) {
    return todayStatsCache.data;
  }
  try {
    const ref = getCollectionRef(COLLECTIONS().journeyEvents);
    if (!ref) return null;

    const dayStart = `${todayUTC}T00:00:00.000Z`;
    const dayEnd = `${todayUTC}T23:59:59.999Z`;

    const sessions = new Set<string>();
    const pathCounts: Record<string, number> = {};
    let totalPageViews = 0;
    let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
    const PAGE_SIZE = 500;

    // Paginate through all today's page_viewed events
    while (true) {
      let q = query(
        ref,
        where('eventType', '==', 'page_viewed'),
        where('timestamp', '>=', dayStart),
        where('timestamp', '<=', dayEnd),
        orderBy('timestamp', 'asc'),
        limit(PAGE_SIZE),
      );
      if (lastDoc) {
        q = query(
          ref,
          where('eventType', '==', 'page_viewed'),
          where('timestamp', '>=', dayStart),
          where('timestamp', '<=', dayEnd),
          orderBy('timestamp', 'asc'),
          startAfter(lastDoc),
          limit(PAGE_SIZE),
        );
      }

      const snapshot = await getDocs(q);
      if (snapshot.empty) break;

      for (const doc of snapshot.docs) {
        const data = doc.data();
        totalPageViews++;
        if (data.sessionId) sessions.add(data.sessionId as string);
        const pagePath = data.pagePath as string | undefined;
        if (pagePath) {
          pathCounts[pagePath] = (pathCounts[pagePath] || 0) + 1;
        }
      }

      if (snapshot.docs.length < PAGE_SIZE) break;
      lastDoc = snapshot.docs[snapshot.docs.length - 1] as QueryDocumentSnapshot<DocumentData>;
    }

    if (totalPageViews === 0) {
      todayStatsCache = { date: todayUTC, data: null, expiry: Date.now() + 30_000 };
      return null;
    }

    const topPages = Object.entries(pathCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([path, views]) => ({ path, views }));

    const result: JourneyDailyStat = {
      id: todayUTC,
      totalPageViews,
      uniqueSessions: sessions.size,
      uniqueIdentifiedVisitors: 0,
      emailsSent: 0, emailsOpened: 0, emailsClicked: 0, emailsBounced: 0,
      emailsAccepted: 0, emailsDelivered: 0, emailsComplained: 0,
      emailsTemporaryFailed: 0, emailsUnsubscribed: 0,
      emailOpenRate: 0, emailClickRate: 0,
      formsSubmitted: 0, checkoutsStarted: 0, ordersPlaced: 0,
      programsEnrolled: 0, workshopsRegistered: 0,
      topPages,
      byChannel: {}, byUtmSource: {}, byUtmCampaign: {},
      updatedAt: '',
    };
    todayStatsCache = { date: todayUTC, data: result, expiry: Date.now() + 30_000 };
    return result;
  } catch (error: unknown) {
    // Graceful fallback — likely missing composite index
    console.error('Error fetching today page stats (index may be missing):', error);
    todayStatsCache = { date: new Date().toISOString().slice(0, 10), data: null, expiry: Date.now() + 30_000 };
    return null;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * 1. Fetch daily stats for a date range.
 *    Document IDs are YYYY-MM-DD formatted strings so lexicographic
 *    comparison works for range queries.
 */
export async function getDailyStats(startDate: string, endDate: string): Promise<JourneyDailyStat[]> {
  try {
    const ref = getCollectionRef(COLLECTIONS().journeyDailyStats);
    if (!ref) return [];

    const q = query(
      ref,
      where('__name__', '>=', startDate),
      where('__name__', '<=', endDate),
    );

    const snapshot = await getDocs(q);
    const stats = snapshot.docs
      .filter(doc => !doc.id.includes('_shard_'))
      .map(docToDailyStat);

    // Supplement with today's raw events if the range includes today
    const todayUTC = new Date().toISOString().slice(0, 10);
    if (startDate <= todayUTC && endDate >= todayUTC) {
      const hasTodayDoc = stats.some(s => s.id === todayUTC);
      if (!hasTodayDoc) {
        const todayStats = await fetchTodayPageStats();
        if (todayStats) stats.push(todayStats);
      }
    }

    // Sort by date ascending (doc id is the date)
    return stats.sort((a, b) => a.id.localeCompare(b.id));
  } catch (error: unknown) {
    console.error('Error fetching daily stats:', error);
    return [];
  }
}

/**
 * 2. Fetch the journey event timeline for a specific lead.
 *    Queries by leadId first, then also by userId (if provided or
 *    discovered in the initial results) to merge cross-device events
 *    from the mobile app that may not have been backfilled yet.
 */
export async function getLeadJourney(
  leadId: string,
  maxEvents = 100,
  userId?: string,
  email?: string,
): Promise<JourneyEvent[]> {
  const ref = getCollectionRef(COLLECTIONS().journeyEvents);
  const norm = normalizeEmail(email);

  // Phase 1: Journey event queries (isolated, parallel where possible)
  const [leadIdEvents, emailEvents] = await Promise.all([
    ref
      ? safeQuery('leadId', async () => {
          const q = query(ref, where('leadId', '==', leadId), orderBy('timestamp', 'desc'), limit(maxEvents));
          return (await getDocs(q)).docs.map(docToJourneyEvent);
        })
      : Promise.resolve([]),
    ref && norm
      ? safeQuery('email', async () => {
          const q = query(ref, where('email', '==', norm), orderBy('timestamp', 'desc'), limit(maxEvents));
          return (await getDocs(q)).docs.map(docToJourneyEvent);
        })
      : Promise.resolve([]),
  ]);

  // Discover userId from combined journey results
  const resolvedUserId = userId
    || leadIdEvents.find(e => e.userId)?.userId
    || emailEvents.find(e => e.userId)?.userId;

  const userIdEvents = ref && resolvedUserId
    ? await safeQuery('userId', async () => {
        const q = query(ref, where('userId', '==', resolvedUserId), orderBy('timestamp', 'desc'), limit(maxEvents));
        return (await getDocs(q)).docs.map(docToJourneyEvent);
      })
    : [];

  // Phase 2: Supplemental legacy source queries (all parallel, all fault-isolated)
  const supplementalPromises: Promise<JourneyEvent[]>[] = [
    fetchLeadActivitiesForJourney(leadId),
    fetchFormSubmissionsForJourney(leadId, norm),
    fetchWorkshopRegsForJourney(leadId, norm),
  ];
  if (norm) {
    supplementalPromises.push(
      fetchOrdersForJourney(norm),
      fetchEnrollmentsForJourney(norm),
      fetchEmailLogsForJourney(norm),
    );
  }

  const supplementalResults = await Promise.all(supplementalPromises);

  // Phase 3: Merge all sources, deduplicate, sort, trim
  const allEvents = [
    ...leadIdEvents,
    ...emailEvents,
    ...userIdEvents,
    ...supplementalResults.flat(),
  ];

  return mergeDedupSort(allEvents, maxEvents);
}

/**
 * 3. Compute conversion funnel from pre-fetched daily stats.
 */
export function getConversionFunnel(dailyStats: JourneyDailyStat[]): ConversionFunnelData {
  const pageViews = dailyStats.reduce((sum, d) => sum + d.totalPageViews, 0);
  const formsSubmitted = dailyStats.reduce((sum, d) => sum + d.formsSubmitted, 0);
  const checkoutsStarted = dailyStats.reduce((sum, d) => sum + d.checkoutsStarted, 0);
  const ordersPlaced = dailyStats.reduce((sum, d) => sum + d.ordersPlaced, 0);
  const programsEnrolled = dailyStats.reduce((sum, d) => sum + d.programsEnrolled, 0);

  const stages: ConversionFunnelData['stages'] = [
    { stage: 'page_views', label: 'Page Views', count: pageViews, rate: 1 },
    { stage: 'form_submitted', label: 'Form Submissions', count: formsSubmitted, rate: safeDivide(formsSubmitted, pageViews) },
    { stage: 'checkout_started', label: 'Checkouts Started', count: checkoutsStarted, rate: safeDivide(checkoutsStarted, formsSubmitted) },
    { stage: 'order_placed', label: 'Orders Placed', count: ordersPlaced, rate: safeDivide(ordersPlaced, checkoutsStarted) },
    { stage: 'program_enrolled', label: 'Programs Enrolled', count: programsEnrolled, rate: safeDivide(programsEnrolled, ordersPlaced) },
  ];

  return { stages };
}

/**
 * 4. Aggregate channel attribution data from daily stats.
 */
export function getChannelAttribution(dailyStats: JourneyDailyStat[]): ChannelData[] {
  const channelMap: Record<string, { sessions: number; pageViews: number; conversions: number }> = {};

  for (const stat of dailyStats) {
    for (const [channel, data] of Object.entries(stat.byChannel)) {
      if (!channelMap[channel]) {
        channelMap[channel] = { sessions: 0, pageViews: 0, conversions: 0 };
      }
      channelMap[channel].sessions += data.sessions || 0;
      channelMap[channel].pageViews += data.pageViews || 0;
      channelMap[channel].conversions += data.conversions || 0;
    }
  }

  return Object.entries(channelMap)
    .map(([channel, data]) => ({ channel, ...data }))
    .sort((a, b) => b.sessions - a.sessions);
}

/**
 * 5. Aggregate campaign performance from daily stats.
 */
export function getCampaignPerformance(dailyStats: JourneyDailyStat[]): CampaignData[] {
  const campaignMap: Record<string, { sessions: number; conversions: number; revenue: number }> = {};

  for (const stat of dailyStats) {
    for (const [campaign, data] of Object.entries(stat.byUtmCampaign)) {
      if (!campaignMap[campaign]) {
        campaignMap[campaign] = { sessions: 0, conversions: 0, revenue: 0 };
      }
      campaignMap[campaign].sessions += data.sessions || 0;
      campaignMap[campaign].conversions += data.conversions || 0;
      campaignMap[campaign].revenue += data.revenue || 0;
    }
  }

  return Object.entries(campaignMap)
    .map(([campaign, data]) => ({
      campaign,
      ...data,
      conversionRate: safeDivide(data.conversions, data.sessions),
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

/**
 * 6. Fetch hot leads with their most recent journey activity.
 */
export async function getHotLeads(maxLeads = 10): Promise<HotLead[]> {
  try {
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    if (!leadsRef) return [];

    const q = query(
      leadsRef,
      where('temperature', '==', 'hot'),
      where('stage', 'not-in', ['enrolled', 'purchased', 'repeat', 'lost']),
      orderBy('score', 'desc'),
      limit(maxLeads),
    );

    const snapshot = await getDocs(q);
    if (snapshot.empty) return [];

    const eventsRef = getCollectionRef(COLLECTIONS().journeyEvents);
    const activitiesRef = getCollectionRef(COLLECTIONS().leadActivities);
    const ordersRef = getCollectionRef(COLLECTIONS().orders);
    const enrollmentsRef = getCollectionRef(COLLECTIONS().programEnrollments);
    const formsRef = getCollectionRef(COLLECTIONS().formSubmissions);

    const hotLeads: HotLead[] = await Promise.all(
      snapshot.docs.map(async (docSnap) => {
        const data = docSnap.data();
        const leadId = docSnap.id;
        const norm = normalizeEmail(data.email as string);

        const lead: HotLead = {
          id: leadId,
          name: `${data.firstName || ''} ${data.lastName || ''}`.trim() || 'Unknown',
          email: data.email || '',
          score: data.score || 0,
          temperature: data.temperature || 'hot',
          stage: data.stage || 'new',
          source: data.source || 'unknown',
          userId: data.userId || undefined,
        };

        // Fallback chain: pick the most recent activity across sources
        type ActivityCandidate = { eventType: string; timestamp: string; pageUrl?: string };
        const candidates: ActivityCandidate[] = [];

        // 1. Journey events by leadId
        if (eventsRef) {
          const ev = await safeQuery('hotLead-journeyLeadId', async () => {
            const q2 = query(eventsRef, where('leadId', '==', leadId), orderBy('timestamp', 'desc'), limit(1));
            return (await getDocs(q2)).docs;
          });
          if (ev.length > 0) {
            const d = ev[0].data();
            candidates.push({ eventType: d.eventType as string || '', timestamp: toISOString(d.timestamp), pageUrl: d.pageUrl as string });
          }
        }

        // 2. Journey events by email
        if (eventsRef && norm && candidates.length === 0) {
          const ev = await safeQuery('hotLead-journeyEmail', async () => {
            const q2 = query(eventsRef, where('email', '==', norm), orderBy('timestamp', 'desc'), limit(1));
            return (await getDocs(q2)).docs;
          });
          if (ev.length > 0) {
            const d = ev[0].data();
            candidates.push({ eventType: d.eventType as string || '', timestamp: toISOString(d.timestamp), pageUrl: d.pageUrl as string });
          }
        }

        // 3. Lead activities by leadId
        if (activitiesRef && candidates.length === 0) {
          const ev = await safeQuery('hotLead-activities', async () => {
            const q2 = query(activitiesRef, where('leadId', '==', leadId), orderBy('createdAt', 'desc'), limit(1));
            return (await getDocs(q2)).docs;
          });
          if (ev.length > 0) {
            const d = ev[0].data();
            const actType = (d.type as string) || (d.activityType as string) || 'note';
            candidates.push({ eventType: actType, timestamp: toISOString(d.createdAt) });
          }
        }

        // 4. Orders by email
        if (ordersRef && norm && candidates.length === 0) {
          const ev = await safeQuery('hotLead-orders', async () => {
            const q2 = query(ordersRef, where('customerEmail', '==', norm), orderBy('createdAt', 'desc'), limit(1));
            return (await getDocs(q2)).docs;
          });
          if (ev.length > 0) {
            candidates.push({ eventType: 'order_placed', timestamp: toISOString(ev[0].data().createdAt) });
          }
        }

        // 5. Enrollments by email
        if (enrollmentsRef && norm && candidates.length === 0) {
          const ev = await safeQuery('hotLead-enrollments', async () => {
            const q2 = query(enrollmentsRef, where('userEmail', '==', norm), orderBy('enrolledAt', 'desc'), limit(1));
            return (await getDocs(q2)).docs;
          });
          if (ev.length > 0) {
            candidates.push({ eventType: 'program_enrolled', timestamp: toISOString(ev[0].data().enrolledAt) });
          }
        }

        // 6. Form submissions by leadId
        if (formsRef && candidates.length === 0) {
          const ev = await safeQuery('hotLead-forms', async () => {
            const q2 = query(formsRef, where('leadId', '==', leadId), orderBy('submittedAt', 'desc'), limit(1));
            return (await getDocs(q2)).docs;
          });
          if (ev.length > 0) {
            candidates.push({ eventType: 'form_submitted', timestamp: toISOString(ev[0].data().submittedAt) });
          }
        }

        // Pick the most recent candidate
        if (candidates.length > 0) {
          const best = candidates.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];
          lead.lastActivity = best;
        } else if (data.updatedAt) {
          // Final fallback: lead's updatedAt
          lead.lastActivity = {
            eventType: 'lead_updated',
            timestamp: toISOString(data.updatedAt),
          };
        }

        return lead;
      }),
    );

    return hotLeads;
  } catch (error: unknown) {
    console.error('Error fetching hot leads:', error);
    return [];
  }
}

/**
 * 6b. Fetch actionable leads — leads with high-intent behavioral signals
 * (abandoned checkout, repeated program visits, form enquiries, etc.)
 * within the selected date range, sorted by urgency.
 *
 * @deprecated Use this instead of getHotLeads() for behavioral signal-based ranking.
 */
export async function getActionableLeads(
  startDate: string,
  endDate: string,
  maxLeads = 15,
  preloadedLeads?: Lead[],
): Promise<ActionableLead[]> {
  try {
    if (!db) return [];

    const startISO = `${startDate}T00:00:00.000Z`;
    const endISO = `${endDate}T23:59:59.999Z`;
    const startTs = Timestamp.fromDate(new Date(startISO));
    const endTs = Timestamp.fromDate(new Date(endISO));

    const eventsRef = getCollectionRef(COLLECTIONS().journeyEvents);
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    const enrollmentsRef = getCollectionRef(COLLECTIONS().programEnrollments);

    // -------------------------------------------------------------------
    // Phase A — Parallel data fetch
    // -------------------------------------------------------------------

    const [
      enrollmentDocs,       // A1: pending/cancelled enrollments
      abandonedEventDocs,   // A2: program_enrollment_abandoned events
      pageViewDocs,         // A3: page_viewed events
      emailClickDocs,       // A4: email_clicked events
      emailOpenDocs,        // A5: email_opened events
      checkoutLeadDocs,     // A6: checkout leads with payment:pending
      paymentIssueLeadDocs, // A7: payment-issue tagged leads
      selfcareLeadDocs,     // A8: selfcare-assessment leads
      formEnquiryLeadDocs,  // A9: form enquiry leads
      workshopRegDocs,      // A10: workshop registrations
      programDocs,          // A11: all programs (slug→title map)
      activeEnrollmentEmails, // A12: active enrollment emails for exclusion
    ] = await Promise.all([
      // A1
      enrollmentsRef
        ? safeQuery('actionable-enrollments', async () => {
            const q = query(
              enrollmentsRef,
              where('status', 'in', ['pending', 'cancelled']),
              where('createdAt', '>=', startTs),
              where('createdAt', '<=', endTs),
              limit(100),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A2
      eventsRef
        ? safeQuery('actionable-abandoned', async () => {
            const q = query(
              eventsRef,
              where('eventType', '==', 'program_enrollment_abandoned'),
              where('timestamp', '>=', startISO),
              where('timestamp', '<=', endISO),
              limit(200),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A3
      eventsRef
        ? safeQuery('actionable-pageviews', async () => {
            const q = query(
              eventsRef,
              where('eventType', '==', 'page_viewed'),
              where('timestamp', '>=', startISO),
              where('timestamp', '<=', endISO),
              limit(500),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A4
      eventsRef
        ? safeQuery('actionable-emailclicks', async () => {
            const q = query(
              eventsRef,
              where('eventType', '==', 'email_clicked'),
              where('timestamp', '>=', startISO),
              where('timestamp', '<=', endISO),
              limit(300),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A5
      eventsRef
        ? safeQuery('actionable-emailopens', async () => {
            const q = query(
              eventsRef,
              where('eventType', '==', 'email_opened'),
              where('timestamp', '>=', startISO),
              where('timestamp', '<=', endISO),
              limit(500),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A6
      leadsRef
        ? safeQuery('actionable-checkout', async () => {
            const q = query(
              leadsRef,
              where('source', '==', 'checkout'),
              where('tags', 'array-contains', 'payment:pending'),
              limit(50),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A7
      leadsRef
        ? safeQuery('actionable-paymentissue', async () => {
            const q = query(
              leadsRef,
              where('tags', 'array-contains', 'payment-issue'),
              limit(50),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A8
      leadsRef
        ? safeQuery('actionable-selfcare', async () => {
            const q = query(
              leadsRef,
              where('source', '==', 'selfcare-assessment'),
              where('createdAt', '>=', startTs),
              where('createdAt', '<=', endTs),
              limit(50),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A9
      leadsRef
        ? safeQuery('actionable-formenquiry', async () => {
            const q = query(
              leadsRef,
              where('source', 'in', ['contact-form', 'program-interest', 'program-enrollment']),
              where('createdAt', '>=', startTs),
              where('createdAt', '<=', endTs),
              limit(100),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A10
      db
        ? safeQuery('actionable-workshops', async () => {
            const regsRef = collectionGroup(db, 'registrations');
            const q = query(
              regsRef,
              where('registeredAt', '>=', startTs),
              where('registeredAt', '<=', endTs),
              limit(200),
            );
            return (await getDocs(q)).docs;
          })
        : Promise.resolve([]),

      // A11 — programs slug→title map
      (async () => {
        const ref = getCollectionRef('lifeline_programs');
        if (!ref) return new Map<string, string>();
        const snap = await getDocs(ref);
        const map = new Map<string, string>();
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.slug) map.set(data.slug as string, (data.title as string) || (data.name as string) || '');
        });
        return map;
      })(),

      // A12 — active enrollment emails for exclusion
      enrollmentsRef
        ? safeQuery('actionable-active-enrollments', async () => {
            const q = query(
              enrollmentsRef,
              where('status', '==', 'active'),
              where('createdAt', '>=', startTs),
              limit(200),
            );
            const snap = await getDocs(q);
            const emails = new Set<string>();
            for (const docSnap of snap.docs) {
              const email = normalizeEmail(docSnap.data().userEmail as string);
              if (email) emails.add(email);
            }
            return emails;
          }, new Set<string>())
        : Promise.resolve(new Set<string>()),
    ]);

    // -------------------------------------------------------------------
    // Phase B — Signal extraction + admin/bot filtering
    // -------------------------------------------------------------------

    // Map from leadId → signals
    const signalMap = new Map<string, ActionableSignal[]>();

    const addSignal = (leadId: string, signal: ActionableSignal) => {
      if (!leadId) return;
      const arr = signalMap.get(leadId) || [];
      arr.push(signal);
      signalMap.set(leadId, arr);
    };

    // Track leads we discover from enrollment/lead docs (for Phase C enrichment)
    const leadIdsFromDocs = new Set<string>();

    // --- A1: Enrollment signals ---
    for (const docSnap of enrollmentDocs) {
      const d = docSnap.data();
      // Find leadId via email lookup later, store by email for now
      const email = normalizeEmail(d.userEmail as string);
      // We'll need to resolve email→leadId; store enrollment data for cross-ref
      const status = d.status as string;
      const programSlug = (d.programSlug as string) || undefined;
      const programTitle = (d.programTitle as string) || undefined;
      const ts = toISOString(d.createdAt);

      // We'll resolve these after lead enrichment; for now track by a temp key
      const tempKey = `enrollment:${docSnap.id}`;

      if (status === 'pending') {
        addSignal(tempKey, {
          tag: 'pending_checkout',
          priority: 1,
          label: 'Pending Checkout',
          detail: programTitle || programSlug,
          timestamp: ts,
          programSlug,
          programTitle,
        });
      } else if (status === 'cancelled') {
        addSignal(tempKey, {
          tag: 'abandoned_checkout',
          priority: 1,
          label: 'Abandoned Checkout',
          detail: programTitle || programSlug,
          timestamp: ts,
          programSlug,
          programTitle,
        });
      }
    }

    // --- A2: Abandoned event signals ---
    for (const docSnap of abandonedEventDocs) {
      const d = docSnap.data();
      const leadId = d.leadId as string | undefined;
      if (!leadId) continue;
      const metadata = (d.metadata || {}) as Record<string, unknown>;
      const programName = (metadata.programName as string) || undefined;
      const ts = toISOString(d.timestamp);

      addSignal(leadId, {
        tag: 'abandoned_checkout',
        priority: 1,
        label: 'Abandoned Checkout',
        detail: programName,
        timestamp: ts,
        programTitle: programName,
      });
    }

    // --- A3: Page view signals (filter admin, extract program/health/enroll views) ---
    // Group page views by leadId + contentSlug for repeat detection
    const programViewCounts = new Map<string, { count: number; timestamps: string[]; slug: string; title?: string }>();
    const healthViewCounts = new Map<string, { count: number; timestamps: string[] }>();
    const enrollPageViews = new Map<string, { timestamp: string; slug: string }>();
    const scrollDepthMap = new Map<string, number>(); // key: leadId:pagePath → max percent

    for (const docSnap of pageViewDocs) {
      const d = docSnap.data();
      const metadata = (d.metadata || {}) as Record<string, unknown>;

      // Filter admin events
      if (metadata.isAdmin === true) continue;

      const leadId = d.leadId as string | undefined;
      if (!leadId) continue;

      const contentType = metadata.contentType as string | undefined;
      const contentSlug = metadata.contentSlug as string | undefined;
      const pagePath = (d.pagePath as string) || '';
      const ts = toISOString(d.timestamp);

      if (contentType === 'program' && contentSlug) {
        const key = `${leadId}:${contentSlug}`;
        const entry = programViewCounts.get(key) || { count: 0, timestamps: [], slug: contentSlug, title: undefined };
        entry.count++;
        entry.timestamps.push(ts);
        if (!entry.title) entry.title = programDocs.get(contentSlug);
        programViewCounts.set(key, entry);
      }

      if (contentType === 'health') {
        const key = leadId;
        const entry = healthViewCounts.get(key) || { count: 0, timestamps: [] };
        entry.count++;
        entry.timestamps.push(ts);
        healthViewCounts.set(key, entry);
      }

      // Detect enroll page visits: /programs/:slug/enroll*
      if (pagePath.match(/^\/programs\/[^/]+\/enroll/)) {
        const slug = pagePath.split('/')[2];
        if (slug && !enrollPageViews.has(`${leadId}:${slug}`)) {
          enrollPageViews.set(`${leadId}:${slug}`, { timestamp: ts, slug });
        }
      }

      // Track scroll depth
      const scrollPercent = metadata.percent as number | undefined;
      if (scrollPercent) {
        const sKey = `${leadId}:${pagePath}`;
        scrollDepthMap.set(sKey, Math.max(scrollDepthMap.get(sKey) || 0, scrollPercent));
      }
    }

    // Also scan scroll_depth_reached events from page view docs (they have different eventType)
    // Note: scroll events are separate eventType, but we only fetched page_viewed.
    // We'll use pagePath-based scroll data from metadata if available.

    // Generate repeat_program_view signals (2+ views)
    for (const [key, entry] of programViewCounts) {
      if (entry.count < 2) continue;
      const leadId = key.split(':')[0];
      const latestTs = entry.timestamps.sort().pop() || '';
      const scrollPct = scrollDepthMap.get(`${leadId}:/programs/${entry.slug}`);
      const hasDeepScroll = scrollPct !== undefined && scrollPct >= 50;
      addSignal(leadId, {
        tag: 'repeat_program_view',
        priority: 2,
        label: `Repeat Visitor (${entry.count}x)`,
        detail: hasDeepScroll ? `${entry.count} views, deep scroll` : `${entry.count} views`,
        timestamp: latestTs,
        programSlug: entry.slug,
        programTitle: entry.title,
      });
    }

    // Generate visited_enroll_page signals
    // Skip leads whose stage already indicates enrollment (checked in Phase D for full exclusion,
    // but pre-filter here to avoid creating signals for already-enrolled leads)
    for (const [key, entry] of enrollPageViews) {
      const leadId = key.split(':')[0];
      // Check if this lead also has an enrollment/abandoned signal — if so, the enroll page visit is subsumed
      const existing = signalMap.get(leadId);
      const hasCheckoutSignal = existing?.some(s => s.tag === 'abandoned_checkout' || s.tag === 'pending_checkout');
      if (hasCheckoutSignal) continue;
      addSignal(leadId, {
        tag: 'visited_enroll_page',
        priority: 2,
        label: 'Browsed Enrollment',
        detail: programDocs.get(entry.slug) || entry.slug,
        timestamp: entry.timestamp,
        programSlug: entry.slug,
        programTitle: programDocs.get(entry.slug),
      });
    }

    // Generate health_page_views signals (2+ views)
    for (const [leadId, entry] of healthViewCounts) {
      if (entry.count < 2) continue;
      const latestTs = entry.timestamps.sort().pop() || '';
      addSignal(leadId, {
        tag: 'health_page_views',
        priority: 4,
        label: `Health Research (${entry.count} pages)`,
        timestamp: latestTs,
      });
    }

    // --- A4: Email click signals (filter bots, group by leadId) ---
    const emailClickCounts = new Map<string, { count: number; latestTs: string }>();
    for (const docSnap of emailClickDocs) {
      const d = docSnap.data();
      if ((d.isBot as boolean) === true) continue;
      const metadata = (d.metadata || {}) as Record<string, unknown>;
      if (metadata.isAdmin === true) continue;
      const leadId = d.leadId as string | undefined;
      if (!leadId) continue;
      const ts = toISOString(d.timestamp);
      const entry = emailClickCounts.get(leadId) || { count: 0, latestTs: '' };
      entry.count++;
      if (ts > entry.latestTs) entry.latestTs = ts;
      emailClickCounts.set(leadId, entry);
    }
    for (const [leadId, entry] of emailClickCounts) {
      if (entry.count < 2) continue;
      addSignal(leadId, {
        tag: 'email_engaged',
        priority: 3,
        label: `Email Engaged (${entry.count} clicks)`,
        timestamp: entry.latestTs,
      });
    }

    // --- A5: Email open signals (filter bots, group by leadId) ---
    const emailOpenCounts = new Map<string, { count: number; latestTs: string }>();
    for (const docSnap of emailOpenDocs) {
      const d = docSnap.data();
      if ((d.isBot as boolean) === true) continue;
      const metadata = (d.metadata || {}) as Record<string, unknown>;
      if (metadata.isAdmin === true) continue;
      const leadId = d.leadId as string | undefined;
      if (!leadId) continue;
      const ts = toISOString(d.timestamp);
      const entry = emailOpenCounts.get(leadId) || { count: 0, latestTs: '' };
      entry.count++;
      if (ts > entry.latestTs) entry.latestTs = ts;
      emailOpenCounts.set(leadId, entry);
    }
    for (const [leadId, entry] of emailOpenCounts) {
      if (entry.count < 3) continue;
      addSignal(leadId, {
        tag: 'email_opens',
        priority: 4,
        label: `Email Opens (${entry.count}x)`,
        timestamp: entry.latestTs,
      });
    }

    // --- A6: Cart abandoned signals ---
    for (const docSnap of checkoutLeadDocs) {
      const d = docSnap.data();
      const leadId = docSnap.id;
      const tags = (d.tags || []) as string[];
      // If they also have payment:completed tag, they're not abandoned
      if (tags.includes('payment:completed')) continue;
      leadIdsFromDocs.add(leadId);
      const ts = toISOString(d.createdAt) || toISOString(d.updatedAt);
      addSignal(leadId, {
        tag: 'cart_abandoned',
        priority: 1,
        label: 'Cart Abandoned',
        detail: 'Store checkout not completed',
        timestamp: ts,
      });
    }

    // --- A7: Payment issue signals ---
    for (const docSnap of paymentIssueLeadDocs) {
      const d = docSnap.data();
      const leadId = docSnap.id;
      leadIdsFromDocs.add(leadId);
      const ts = toISOString(d.updatedAt) || toISOString(d.createdAt);
      addSignal(leadId, {
        tag: 'payment_issue',
        priority: 3,
        label: 'Payment Issue',
        detail: 'Subscription payment failed',
        timestamp: ts,
      });
    }

    // --- A8: Selfcare assessment signals ---
    for (const docSnap of selfcareLeadDocs) {
      const d = docSnap.data();
      const leadId = docSnap.id;
      leadIdsFromDocs.add(leadId);
      const ts = toISOString(d.createdAt);
      addSignal(leadId, {
        tag: 'selfcare_assessment',
        priority: 3,
        label: 'Self-Care Assessment',
        detail: 'Completed health assessment',
        timestamp: ts,
      });
    }

    // --- A9: Form enquiry signals ---
    for (const docSnap of formEnquiryLeadDocs) {
      const d = docSnap.data();
      const leadId = docSnap.id;
      leadIdsFromDocs.add(leadId);
      const source = (d.source as string) || '';
      const ts = toISOString(d.createdAt);
      addSignal(leadId, {
        tag: 'form_enquiry',
        priority: 3,
        label: 'Form Enquiry',
        detail: source.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        timestamp: ts,
      });
    }

    // --- A10: Workshop registration signals (2+ across different workshops) ---
    const workshopRegsByLead = new Map<string, { workshops: Set<string>; latestTs: string }>();
    for (const docSnap of workshopRegDocs) {
      const d = docSnap.data();
      const leadId = d.leadId as string | undefined;
      if (!leadId) continue;
      const workshopId = docSnap.ref.parent.parent?.id || 'unknown';
      const ts = toISOString(d.registeredAt);
      const entry = workshopRegsByLead.get(leadId) || { workshops: new Set(), latestTs: '' };
      entry.workshops.add(workshopId);
      if (ts > entry.latestTs) entry.latestTs = ts;
      workshopRegsByLead.set(leadId, entry);
    }
    for (const [leadId, entry] of workshopRegsByLead) {
      if (entry.workshops.size < 2) continue;
      addSignal(leadId, {
        tag: 'repeat_workshop_reg',
        priority: 2,
        label: `Repeat Workshop (${entry.workshops.size} events)`,
        timestamp: entry.latestTs,
      });
    }

    // -------------------------------------------------------------------
    // Resolve enrollment signals: map enrollment emails → leadIds
    // -------------------------------------------------------------------
    const enrollmentEmails = new Map<string, ActionableSignal[]>();
    for (const [key, signals] of signalMap) {
      if (key.startsWith('enrollment:')) {
        // Find the email from the enrollment doc
        const enrollDocId = key.replace('enrollment:', '');
        const enrollDoc = enrollmentDocs.find(d => d.id === enrollDocId);
        if (enrollDoc) {
          const email = normalizeEmail(enrollDoc.data().userEmail as string);
          if (email) {
            const existing = enrollmentEmails.get(email) || [];
            existing.push(...signals);
            enrollmentEmails.set(email, existing);
          }
        }
        signalMap.delete(key);
      }
    }

    // -------------------------------------------------------------------
    // Phase C — Lead enrichment (batch fetch lead docs)
    // -------------------------------------------------------------------

    // Collect all leadIds that need enrichment
    const allLeadIds = new Set<string>([...signalMap.keys(), ...leadIdsFromDocs]);

    // Also resolve enrollment emails → leadIds
    if (enrollmentEmails.size > 0 && leadsRef) {
      const emailChunks: string[][] = [];
      const emails = [...enrollmentEmails.keys()];
      for (let i = 0; i < emails.length; i += 30) {
        emailChunks.push(emails.slice(i, i + 30));
      }
      await Promise.all(emailChunks.map(async (chunk) => {
        const q = query(leadsRef, where('email', 'in', chunk), limit(chunk.length));
        const snap = await getDocs(q).catch(() => ({ docs: [] as QueryDocumentSnapshot<DocumentData>[] }));
        for (const docSnap of snap.docs) {
          const email = normalizeEmail(docSnap.data().email as string);
          if (email && enrollmentEmails.has(email)) {
            const signals = enrollmentEmails.get(email)!;
            for (const sig of signals) {
              addSignal(docSnap.id, sig);
            }
            allLeadIds.add(docSnap.id);
            enrollmentEmails.delete(email);
          }
        }
      }));
    }

    // Remove any remaining enrollment-only signals that couldn't be matched to a lead
    // (skip in v1 — only process events with leadId present)

    // Batch fetch lead documents in chunks of 30
    const leadDataMap = new Map<string, Record<string, unknown>>();
    const leadIdArr = [...allLeadIds].filter(id => !id.startsWith('enrollment:'));

    if (leadsRef && leadIdArr.length > 0) {
      const chunks: string[][] = [];
      for (let i = 0; i < leadIdArr.length; i += 30) {
        chunks.push(leadIdArr.slice(i, i + 30));
      }
      await Promise.all(chunks.map(async (chunk) => {
        try {
          const docRefs = chunk.map(id => doc(db, COLLECTIONS().leads, id));
          const snapshots = await Promise.all(docRefs.map(ref => getDoc(ref)));
          for (const snap of snapshots) {
            if (snap.exists()) {
              leadDataMap.set(snap.id, snap.data() as Record<string, unknown>);
            }
          }
        } catch {
          // Non-critical — leads without enrichment just won't appear
        }
      }));
    }

    // -------------------------------------------------------------------
    // Phase D — Temporal exclusion + overdue followup + program identification
    // -------------------------------------------------------------------

    const actionableLeads: ActionableLead[] = [];

    for (const [leadId, signals] of signalMap) {
      if (signals.length === 0) continue;

      const leadData = leadDataMap.get(leadId);
      if (!leadData) continue; // Can't show a lead we can't enrich

      const stage = (leadData.stage as string) || 'new';
      const convertedAt = toISOString(leadData.convertedAt);
      const nextFollowUpAt = toISOString(leadData.nextFollowUpAt);
      const lastContactedAt = toISOString(leadData.lastContactedAt);

      // Exclude lost leads and already-converted leads
      if (stage === 'lost') continue;
      if (['enrolled', 'purchased', 'repeat'].includes(stage)) continue;

      // Exclude leads with active enrollments (stage field may be stale)
      const leadEmail = normalizeEmail(leadData.email as string);
      if (leadEmail && activeEnrollmentEmails.has(leadEmail)) continue;

      // Exclude leads who converted within the selected date range
      if (convertedAt && convertedAt >= startISO && convertedAt <= endISO) continue;

      // Add overdue_followup signal if applicable
      if (nextFollowUpAt && nextFollowUpAt < new Date().toISOString() && !['enrolled', 'purchased', 'repeat', 'lost'].includes(stage)) {
        signals.push({
          tag: 'overdue_followup',
          priority: 4,
          label: 'Overdue Follow-up',
          detail: `Due ${formatRelativeDate(nextFollowUpAt)}`,
          timestamp: nextFollowUpAt,
        });
      }

      // Sort signals by priority asc, then timestamp desc
      signals.sort((a, b) => a.priority - b.priority || new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      const topSignal = signals[0];
      const mostRecentSignalAt = signals.reduce(
        (latest, s) => s.timestamp > latest ? s.timestamp : latest,
        '',
      );

      // Identify program using priority chain
      let programSlug: string | undefined;
      let programTitle: string | undefined;

      // 1. From enrollment signal
      const enrollSignal = signals.find(s => s.tag === 'abandoned_checkout' || s.tag === 'pending_checkout');
      if (enrollSignal) {
        programSlug = enrollSignal.programSlug;
        programTitle = enrollSignal.programTitle;
      }

      // 2. From page view signal
      if (!programTitle) {
        const viewSignal = signals.find(s => s.programSlug);
        if (viewSignal) {
          programSlug = viewSignal.programSlug;
          programTitle = viewSignal.programTitle || programDocs.get(viewSignal.programSlug!);
        }
      }

      // 3. From lead's programInterest field
      if (!programTitle && leadData.programInterest) {
        const interest = leadData.programInterest as string;
        programTitle = programDocs.get(interest) || interest;
        programSlug = interest;
      }

      // 4. From lead's program:* tag
      if (!programTitle) {
        const tags = (leadData.tags || []) as string[];
        const programTag = tags.find(t => t.startsWith('program:'));
        if (programTag) {
          const slug = programTag.replace('program:', '');
          programTitle = programDocs.get(slug) || slug;
          programSlug = slug;
        }
      }

      const name = `${leadData.firstName || ''} ${leadData.lastName || ''}`.trim() || 'Unknown';
      const email = (leadData.email as string) || '';

      actionableLeads.push({
        id: leadId,
        name,
        email,
        stage,
        source: (leadData.source as string) || 'unknown',
        userId: (leadData.userId as string) || undefined,
        phone: (leadData.phone as string) || undefined,
        whatsappOptIn: (leadData.whatsappOptIn as boolean) || undefined,
        signals,
        topSignal,
        mostRecentSignalAt,
        programSlug,
        programTitle,
        lastContactedAt: lastContactedAt || undefined,
      });
    }

    // -------------------------------------------------------------------
    // Phase E — Sort and cap
    // -------------------------------------------------------------------

    actionableLeads.sort((a, b) => {
      // Primary: top signal priority ascending (P1 first)
      if (a.topSignal.priority !== b.topSignal.priority) {
        return a.topSignal.priority - b.topSignal.priority;
      }
      // Secondary: most recent signal descending
      return new Date(b.mostRecentSignalAt).getTime() - new Date(a.mostRecentSignalAt).getTime();
    });

    return actionableLeads.slice(0, maxLeads);
  } catch (error: unknown) {
    console.error('Error fetching actionable leads:', error);
    return [];
  }
}

/** Format a date as relative ("2h ago", "3d ago") for signal detail text. */
function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffHours < 1) return 'just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * 7. Build monthly cohort data from daily stats.
 */
export function getCohortData(dailyStats: JourneyDailyStat[], _months?: number): CohortData[] {
  // Group stats by month (YYYY-MM)
  const monthMap: Record<string, { totalLeads: number; conversions: number }> = {};

  for (const stat of dailyStats) {
    // Doc id is YYYY-MM-DD, extract YYYY-MM
    const month = stat.id.substring(0, 7);
    if (!monthMap[month]) {
      monthMap[month] = { totalLeads: 0, conversions: 0 };
    }
    // Use forms submitted as lead proxy, and program enrollments as conversions.
    monthMap[month].totalLeads += stat.formsSubmitted + stat.uniqueIdentifiedVisitors;
    monthMap[month].conversions += stat.programsEnrolled;
  }

  const cohorts = Object.entries(monthMap)
    .map(([month, data]) => ({
      month,
      totalLeads: data.totalLeads,
      conversions: data.conversions,
      conversionRate: safeDivide(data.conversions, data.totalLeads),
      revenue: 0, // Revenue not available from daily stats — fetchCohortData provides it
    }))
    .sort((a, b) => a.month.localeCompare(b.month));

  return cohorts;
}

/**
 * 8. Aggregate email performance metrics from daily stats.
 */
export function getEmailPerformance(dailyStats: JourneyDailyStat[]): EmailPerformanceData {
  const sent = dailyStats.reduce((sum, d) => sum + d.emailsSent, 0);
  const accepted = dailyStats.reduce((sum, d) => sum + d.emailsAccepted, 0);
  const delivered = dailyStats.reduce((sum, d) => sum + d.emailsDelivered, 0);
  const opened = dailyStats.reduce((sum, d) => sum + d.emailsOpened, 0);
  const clicked = dailyStats.reduce((sum, d) => sum + d.emailsClicked, 0);
  const bounced = dailyStats.reduce((sum, d) => sum + d.emailsBounced, 0);
  const complained = dailyStats.reduce((sum, d) => sum + d.emailsComplained, 0);
  const temporaryFailed = dailyStats.reduce((sum, d) => sum + d.emailsTemporaryFailed, 0);
  const unsubscribed = dailyStats.reduce((sum, d) => sum + d.emailsUnsubscribed, 0);

  return {
    sent,
    accepted,
    delivered,
    opened,
    clicked,
    bounced,
    complained,
    temporaryFailed,
    unsubscribed,
    openRate: safeDivide(opened, delivered),
    clickRate: safeDivide(clicked, delivered),
    bounceRate: safeDivide(bounced, sent),
    deliveryRate: safeDivide(delivered, accepted),
    complaintRate: safeDivide(complained, delivered),
    unsubscribeRate: safeDivide(unsubscribed, delivered),
  };
}

/**
 * 9. Aggregate top pages across all daily stats, merged and sorted.
 */
export function getTopPages(dailyStats: JourneyDailyStat[]): Array<{ path: string; views: number }> {
  const pageMap: Record<string, number> = {};

  for (const stat of dailyStats) {
    for (const page of stat.topPages) {
      pageMap[page.path] = (pageMap[page.path] || 0) + (page.views || 0);
    }
  }

  return Object.entries(pageMap)
    .map(([path, views]) => ({ path, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);
}

/**
 * 10. Compute KPI metrics with period-over-period percentage change.
 *
 *     Pass the current period's daily stats and the previous period's
 *     daily stats (same duration). Change fields are percentage numbers
 *     (positive = up, negative = down).
 */
export function getKPIMetrics(
  dailyStats: JourneyDailyStat[],
  previousPeriodStats: JourneyDailyStat[],
): KPIMetrics {
  // Current period totals
  const totalLeads = dailyStats.reduce((sum, d) => sum + d.uniqueIdentifiedVisitors, 0);
  const newLeads = dailyStats.reduce((sum, d) => sum + d.formsSubmitted, 0);
  const totalConversions = dailyStats.reduce((sum, d) => sum + d.ordersPlaced + d.programsEnrolled, 0);
  const totalSessions = dailyStats.reduce((sum, d) => sum + d.uniqueSessions, 0);
  const conversionRate = safeDivide(totalConversions, totalSessions);
  const revenue = dailyStats.reduce((sum, d) => {
    let dayRevenue = 0;
    for (const campaign of Object.values(d.byUtmCampaign)) {
      dayRevenue += campaign.revenue || 0;
    }
    return sum + dayRevenue;
  }, 0);

  // Previous period totals
  const prevTotalLeads = previousPeriodStats.reduce((sum, d) => sum + d.uniqueIdentifiedVisitors, 0);
  const prevNewLeads = previousPeriodStats.reduce((sum, d) => sum + d.formsSubmitted, 0);
  const prevTotalConversions = previousPeriodStats.reduce((sum, d) => sum + d.ordersPlaced + d.programsEnrolled, 0);
  const prevTotalSessions = previousPeriodStats.reduce((sum, d) => sum + d.uniqueSessions, 0);
  const prevConversionRate = safeDivide(prevTotalConversions, prevTotalSessions);
  const prevRevenue = previousPeriodStats.reduce((sum, d) => {
    let dayRevenue = 0;
    for (const campaign of Object.values(d.byUtmCampaign)) {
      dayRevenue += campaign.revenue || 0;
    }
    return sum + dayRevenue;
  }, 0);

  return {
    totalLeads,
    newLeads,
    conversionRate,
    revenue,
    programRevenue: 0,
    storeRevenue: 0,
    otherRevenue: 0,
    totalLeadsChange: pctChange(totalLeads, prevTotalLeads),
    newLeadsChange: pctChange(newLeads, prevNewLeads),
    conversionRateChange: pctChange(conversionRate, prevConversionRate),
    revenueChange: pctChange(revenue, prevRevenue),
    programRevenueChange: 0,
    storeRevenueChange: 0,
    prevRevenue,
    prevNewLeads,
    enrolled: 0,
    prevEnrolled: 0,
    totalEnrolled: 0,
    winRate: 0,
    prevWinRate: 0,
    winRateEnrolled: 0,
    winRateLost: 0,
    revenueCoveragePercent: 0,
  };
}

// ---------------------------------------------------------------------------
// Real-data fetch functions (query existing collections)
// ---------------------------------------------------------------------------

/** Stage progression map for funnel calculations. */
export const STAGE_PROGRESS: Record<string, number> = {
  'new': 0,
  'cart-abandoned': 1,
  'contacted': 2,
  'qualified': 3,
  'consultation-scheduled': 3,
  'consultation-done': 3,
  'proposal-sent': 4,
  'enrolled': 5,
  'purchased': 5,
  'repeat': 5,
  'lost': -1,
};

function derivePipeline(data: Record<string, unknown>): string {
  if (typeof data.pipeline === 'string' && data.pipeline) return data.pipeline;
  const source = typeof data.source === 'string' ? data.source : 'manual';
  return getPipelineForSource(source as Parameters<typeof getPipelineForSource>[0]);
}

function isRawProgramConversion(data: Record<string, unknown>): boolean {
  return derivePipeline(data) === 'program' && (((data.stage as string) || '') === 'enrolled' || !!data.convertedAt);
}

export function isLeadProgramConversion(lead: Lead): boolean {
  return lead.pipeline === 'program' && (lead.stage === 'enrolled' || !!lead.convertedAt);
}

const emptyKPI: KPIMetrics = {
  totalLeads: 0, newLeads: 0, conversionRate: 0, revenue: 0,
  programRevenue: 0, storeRevenue: 0, otherRevenue: 0,
  totalLeadsChange: 0, newLeadsChange: 0, conversionRateChange: 0, revenueChange: 0,
  programRevenueChange: 0, storeRevenueChange: 0,
  prevRevenue: 0, prevNewLeads: 0, enrolled: 0, prevEnrolled: 0, totalEnrolled: 0,
  winRate: 0, prevWinRate: 0, winRateEnrolled: 0, winRateLost: 0,
  revenueCoveragePercent: 0,
};

/**
 * Fetch KPI metrics from real leads, orders, and enrollments.
 */
export async function fetchKPIMetrics(
  start: string,
  end: string,
  prevStart: string,
  prevEnd: string,
): Promise<KPIMetrics> {
  try {
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    if (!leadsRef) return emptyKPI;

    const leadsSnap = await getDocs(query(leadsRef, orderBy('createdAt', 'desc')));

    const allLeads = leadsSnap.docs
      .map((d) => d.data())
      .filter((d) => d.source !== 'csv-import');

    const inRange = (d: Record<string, unknown>, s: string, e: string) => {
      const dk = toDateKey(d.createdAt);
      return dk >= s && dk <= e;
    };

    // Current period leads (created in range, excludes csv-import)
    const currentLeads = allLeads.filter((d) => inRange(d, start, end));
    const totalLeads = currentLeads.length;
    // newLeads: only organic sources (exclude csv-import already filtered, also exclude manual)
    const newLeads = currentLeads.filter((d) => d.source !== 'manual').length;
    const converted = currentLeads.filter((d) => isRawProgramConversion(d)).length;
    const conversionRate = safeDivide(converted, totalLeads);

    // Enrolled & lost counts — look at stage changes within the date range
    // Use stageChangedAt if available, else fall back to convertedAt for enrolled
    const inRangeByStageChange = (d: Record<string, unknown>, s: string, e: string) => {
      const dk = toDateKey(d.stageChangedAt || d.convertedAt || d.createdAt);
      return dk >= s && dk <= e;
    };

    // Enrolled in current period: stage is enrolled/purchased/repeat AND stage changed in range
    const enrolledLeads = allLeads.filter((d) => {
      const stage = (d.stage as string) || '';
      return isRawReportableProgramLead(d) && stage === 'enrolled' && inRangeByStageChange(d, start, end);
    });
    const enrolled = enrolledLeads.length;

    // Lost in current period
    const lostLeads = allLeads.filter((d) => {
      return (d.stage as string) === 'lost' && inRangeByStageChange(d, start, end);
    });
    const lost = lostLeads.length;

    // Win rate: enrolled / total program leads (not just enrolled + lost)
    const totalProgramLeads = currentLeads.filter((d) => isRawReportableProgramLead(d)).length;
    const winRate = safeDivide(enrolled, totalProgramLeads);

    // Total enrolled all-time
    const totalEnrolled = allLeads.filter((d) => isRawReportableProgramLead(d) && isRawProgramConversion(d)).length;

    // Previous period leads
    const prevLeads = allLeads.filter((d) => inRange(d, prevStart, prevEnd));
    const prevTotalLeads = prevLeads.length;
    const prevNewLeads = prevLeads.filter((d) => d.source !== 'manual').length;
    const prevConverted = prevLeads.filter((d) => isRawProgramConversion(d)).length;
    const prevConversionRate = safeDivide(prevConverted, prevTotalLeads);

    // Previous period enrolled & lost
    const prevEnrolledCount = allLeads.filter((d) => {
      const stage = (d.stage as string) || '';
      return isRawReportableProgramLead(d) && stage === 'enrolled' && inRangeByStageChange(d, prevStart, prevEnd);
    }).length;
    const prevLostCount = allLeads.filter((d) => {
      return (d.stage as string) === 'lost' && inRangeByStageChange(d, prevStart, prevEnd);
    }).length;
    const prevTotalProgramLeads = prevLeads.filter((d) => isRawReportableProgramLead(d)).length;
    const prevWinRate = safeDivide(prevEnrolledCount, prevTotalProgramLeads);

    // Revenue fields are zero placeholders — page overrides with Stripe data
    return {
      totalLeads,
      newLeads,
      conversionRate,
      revenue: 0,
      programRevenue: 0,
      storeRevenue: 0,
      otherRevenue: 0,
      totalLeadsChange: pctChange(totalLeads, prevTotalLeads),
      newLeadsChange: pctChange(newLeads, prevNewLeads),
      conversionRateChange: pctChange(conversionRate, prevConversionRate),
      revenueChange: 0,
      programRevenueChange: 0,
      storeRevenueChange: 0,
      prevRevenue: 0,
      prevNewLeads: prevNewLeads,
      enrolled,
      prevEnrolled: prevEnrolledCount,
      totalEnrolled,
      winRate,
      prevWinRate,
      winRateEnrolled: enrolled,
      winRateLost: lost,
      revenueCoveragePercent: 0,
    };
  } catch (error: unknown) {
    console.error('Error fetching KPI metrics:', error);
    return emptyKPI;
  }
}

/**
 * Fetch program lead trend data: daily new leads and program enrollments.
 * Page views and sitewide form submissions are intentionally excluded here.
 */
export async function fetchLeadTrendData(
  start: string,
  end: string,
): Promise<Array<{ date: string; pageViews: number; formSubmissions: number; conversions: number }>> {
  try {
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    if (!leadsRef) return [];

    const [leadsSnap] = await Promise.all([
      getDocs(query(leadsRef, orderBy('createdAt', 'desc'))),
    ]);

    // Count leads by createdAt date
    const leadsByDate: Record<string, number> = {};
    const conversionsByDate: Record<string, number> = {};
    for (const docSnap of leadsSnap.docs) {
      const data = docSnap.data();
      const dk = toDateKey(data.createdAt);
      if (dk >= start && dk <= end && isRawReportableProgramLead(data)) {
        leadsByDate[dk] = (leadsByDate[dk] || 0) + 1;
      }
      // Count conversions by convertedAt date
      if (isRawReportableProgramLead(data) && isRawProgramConversion(data)) {
        const ck = toDateKey(data.convertedAt);
        if (ck >= start && ck <= end) {
          conversionsByDate[ck] = (conversionsByDate[ck] || 0) + 1;
        }
      }
    }

    // Generate data point for every date in range.
    return generateDateRange(start, end).map((date) => ({
      date,
      pageViews: 0,
      formSubmissions: leadsByDate[date] || 0,
      conversions: conversionsByDate[date] || 0,
    }));
  } catch (error: unknown) {
    console.error('Error fetching lead trend data:', error);
    return [];
  }
}

/**
 * @deprecated Revenue trend now comes from Stripe API via buildRevenueTrendFromStripe.
 */
export async function fetchRevenueTrendData(
  _start: string,
  _end: string,
): Promise<Array<{ date: string; revenue: number }>> {
  return [];
}

/**
 * Build revenue trend data from Stripe stats dailyRevenue maps.
 */
export function buildRevenueTrendFromStripe(
  dailyRevenue: Record<string, number>,
  dailyStoreRevenue: Record<string, number>,
  dailyProgramRevenue: Record<string, number>,
  dailyOtherRevenue: Record<string, number>,
  start: string,
  end: string,
  dailyCounterRevenue?: Record<string, number>,
): Array<{ date: string; revenue: number; storeRevenue: number; programRevenue: number; otherRevenue: number; counterRevenue: number }> {
  return generateDateRange(start, end).map((date) => ({
    date,
    revenue: dailyRevenue[date] || 0,
    storeRevenue: dailyStoreRevenue[date] || 0,
    programRevenue: dailyProgramRevenue[date] || 0,
    otherRevenue: dailyOtherRevenue[date] || 0,
    counterRevenue: dailyCounterRevenue?.[date] || 0,
  }));
}

/**
 * Fetch conversion funnel from lead stage distribution.
 */
export async function fetchConversionFunnel(
  start: string,
  end: string,
): Promise<ConversionFunnelData> {
  const emptyFunnel: ConversionFunnelData = { stages: [] };
  try {
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    if (!leadsRef) return emptyFunnel;

    const leadsSnap = await getDocs(query(leadsRef, orderBy('createdAt', 'desc')));

    const leads = leadsSnap.docs
      .map((d) => d.data())
      .filter((d) => {
        const dk = toDateKey(d.createdAt);
        return dk >= start && dk <= end;
      })
      .filter((d) => isRawReportableProgramLead(d));

    const total = leads.filter((l) => (STAGE_PROGRESS[l.stage as string] ?? 0) >= 0).length;
    const contacted = leads.filter((l) => (STAGE_PROGRESS[l.stage as string] ?? 0) >= 2).length;
    const qualified = leads.filter((l) => (STAGE_PROGRESS[l.stage as string] ?? 0) >= 3).length;
    const proposal = leads.filter((l) => (STAGE_PROGRESS[l.stage as string] ?? 0) >= 4).length;
    const converted = leads.filter(
      (l) => (l.stage as string) === 'enrolled' || !!l.convertedAt,
    ).length;

    return {
      stages: [
        { stage: 'total', label: 'Total Leads', count: total, rate: 1 },
        { stage: 'contacted', label: 'Contacted', count: contacted, rate: safeDivide(contacted, total) },
        { stage: 'qualified', label: 'Qualified', count: qualified, rate: safeDivide(qualified, contacted) },
        { stage: 'proposal', label: 'Proposal / Checkout', count: proposal, rate: safeDivide(proposal, qualified) },
        { stage: 'converted', label: 'Program Enrolled', count: converted, rate: safeDivide(converted, proposal) },
      ],
    };
  } catch (error: unknown) {
    console.error('Error fetching conversion funnel:', error);
    return emptyFunnel;
  }
}

/**
 * Fetch channel attribution from lead source distribution.
 */
export async function fetchChannelAttribution(
  start: string,
  end: string,
): Promise<ChannelData[]> {
  try {
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    if (!leadsRef) return [];

    const leadsSnap = await getDocs(query(leadsRef, orderBy('createdAt', 'desc')));

    const channelMap: Record<string, { sessions: number; pageViews: number; conversions: number }> = {};

    for (const docSnap of leadsSnap.docs) {
      const data = docSnap.data();
      const dk = toDateKey(data.createdAt);
      if (dk < start || dk > end) continue;
      if (!isRawReportableProgramLead(data)) continue;

      const channel = (data.source as string) || 'unknown';
      if (!channelMap[channel]) {
        channelMap[channel] = { sessions: 0, pageViews: 0, conversions: 0 };
      }
      channelMap[channel].sessions += 1;
      channelMap[channel].pageViews += 1;
      if (isRawProgramConversion(data)) {
        channelMap[channel].conversions += 1;
      }
    }

    return Object.entries(channelMap)
      .map(([channel, data]) => ({ channel, ...data }))
      .sort((a, b) => b.sessions - a.sessions);
  } catch (error: unknown) {
    console.error('Error fetching channel attribution:', error);
    return [];
  }
}

/**
 * Fetch campaign performance from leads grouped by utmCampaign.
 */
export async function fetchCampaignPerformance(
  start: string,
  end: string,
): Promise<CampaignData[]> {
  try {
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    const enrollmentsRef = getCollectionRef(COLLECTIONS().programEnrollments);
    if (!leadsRef || !enrollmentsRef) return [];

    const [leadsSnap, enrollmentsSnap] = await Promise.all([
      getDocs(query(leadsRef, orderBy('createdAt', 'desc'))),
      getDocs(query(enrollmentsRef, orderBy('enrolledAt', 'desc'))),
    ]);

    // Build revenue map by lead email for active program enrollment attribution.
    const revenueByEmail: Record<string, number> = {};
    for (const docSnap of enrollmentsSnap.docs) {
      const data = docSnap.data();
      if (data.status !== 'active' || data.enrolledByAdmin) continue;
      const dk = toDateKey(data.enrolledAt);
      const email = normalizeEmail(data.userEmail as string | undefined);
      if (dk >= start && dk <= end && email) {
        revenueByEmail[email] = (revenueByEmail[email] || 0) + (((data.amountPaid as number) || 0) / 100);
      }
    }

    const campaignMap: Record<string, { sessions: number; conversions: number; revenue: number }> = {};
    const attributedEmails = new Set<string>();

    for (const docSnap of leadsSnap.docs) {
      const data = docSnap.data();
      const dk = toDateKey(data.createdAt);
      if (dk < start || dk > end) continue;
      if (!isRawReportableProgramLead(data)) continue;

      const campaign = (data.utmCampaign as string) || '';
      if (!campaign) continue;

      if (!campaignMap[campaign]) {
        campaignMap[campaign] = { sessions: 0, conversions: 0, revenue: 0 };
      }
      campaignMap[campaign].sessions += 1;
      if (isRawProgramConversion(data)) {
        campaignMap[campaign].conversions += 1;
      }
      // Attribute program revenue back to campaign via email (first-touch attribution).
      const email = normalizeEmail(data.email as string | undefined);
      if (email && revenueByEmail[email] && !attributedEmails.has(email)) {
        campaignMap[campaign].revenue += revenueByEmail[email];
        attributedEmails.add(email);
      }
    }

    return Object.entries(campaignMap)
      .map(([campaign, data]) => ({
        campaign,
        ...data,
        conversionRate: safeDivide(data.conversions, data.sessions),
      }))
      .sort((a, b) => b.revenue - a.revenue);
  } catch (error: unknown) {
    console.error('Error fetching campaign performance:', error);
    return [];
  }
}

/**
 * Fetch cohort data: leads grouped by creation month with conversion rates.
 */
export async function fetchCohortData(
  start: string,
  end: string,
): Promise<CohortData[]> {
  try {
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    if (!leadsRef) return [];

    const leadsSnap = await getDocs(query(leadsRef, orderBy('createdAt', 'desc')));

    const monthMap: Record<string, { totalLeads: number; conversions: number; revenue: number }> = {};

    for (const docSnap of leadsSnap.docs) {
      const data = docSnap.data();
      const dk = toDateKey(data.createdAt);
      if (dk < start || dk > end) continue;
      if (!isRawReportableProgramLead(data)) continue;

      const month = dk.substring(0, 7); // YYYY-MM
      if (!monthMap[month]) {
        monthMap[month] = { totalLeads: 0, conversions: 0, revenue: 0 };
      }
      monthMap[month].totalLeads += 1;
      // Track "enrolled ever" — count leads that converted at ANY later date,
      // not just within the same month. This gives the true long-term conversion
      // rate for each monthly cohort.
      if (isRawProgramConversion(data)) {
        monthMap[month].conversions += 1;
        monthMap[month].revenue += (data.revenue || 0);
      }
    }

    // Second pass: also check enrollment records for leads that might have
    // convertedAt or stage='enrolled' set after the cohort month
    const enrollmentsRef = getCollectionRef(COLLECTIONS().programEnrollments);
    if (enrollmentsRef) {
      const enrollSnap = await getDocs(query(enrollmentsRef, where('status', '==', 'active')));
      const enrolledEmails = new Set<string>();
      const enrollmentRevenueByEmail = new Map<string, number>();
      for (const eDoc of enrollSnap.docs) {
        const eData = eDoc.data();
        const email = normalizeEmail(eData.userEmail as string | undefined);
        if (email) {
          enrolledEmails.add(email);
          const prev = enrollmentRevenueByEmail.get(email) || 0;
          enrollmentRevenueByEmail.set(email, prev + ((eData.amountPaid as number) || 0) / 100);
        }
      }

      // Re-scan leads: for those NOT already counted as conversions,
      // check if they have a matching enrollment record
      for (const docSnap of leadsSnap.docs) {
        const data = docSnap.data();
        const dk = toDateKey(data.createdAt);
        if (dk < start || dk > end) continue;
        if (!isRawReportableProgramLead(data)) continue;
        // Skip if already counted via stage/convertedAt
        if (isRawProgramConversion(data)) continue;

        const email = normalizeEmail(data.email as string | undefined);
        if (email && enrolledEmails.has(email)) {
          const month = dk.substring(0, 7);
          if (monthMap[month]) {
            monthMap[month].conversions += 1;
            monthMap[month].revenue += enrollmentRevenueByEmail.get(email) || 0;
          }
        }
      }
    }

    return Object.entries(monthMap)
      .map(([month, data]) => ({
        month,
        totalLeads: data.totalLeads,
        conversions: data.conversions,
        conversionRate: safeDivide(data.conversions, data.totalLeads),
        revenue: data.revenue,
      }))
      .sort((a, b) => a.month.localeCompare(b.month));
  } catch (error: unknown) {
    console.error('Error fetching cohort data:', error);
    return [];
  }
}

// ---------------------------------------------------------------------------
// Flow visualization data
// ---------------------------------------------------------------------------

export interface FlowInsights {
  biggestDropOff: { from: string; to: string; lostCount: number; lostRate: number } | null;
  topConvertingPath: string[] | null;
  overallConversionRate: number;
  avgPagesBeforeConversion: number;
}

/** 30-second cache for today's flow data. */
let todayFlowCache: { data: { nodes: FlowNodeStats[]; edges: FlowEdgeStats[]; paths: FlowPathEntry[] } | null; expiry: number } | null = null;

/**
 * Query today's raw events and compute flow data client-side.
 * Cached for 30 seconds to avoid excessive reads.
 */
export async function fetchTodayFlowData(): Promise<{ nodes: FlowNodeStats[]; edges: FlowEdgeStats[]; paths: FlowPathEntry[] } | null> {
  if (todayFlowCache && Date.now() < todayFlowCache.expiry) {
    return todayFlowCache.data;
  }

  try {
    const ref = getCollectionRef(COLLECTIONS().journeyEvents);
    if (!ref) return null;

    const todayUTC = new Date().toISOString().slice(0, 10);
    const dayStart = `${todayUTC}T00:00:00.000Z`;
    const dayEnd = `${todayUTC}T23:59:59.999Z`;

    const q = query(
      ref,
      where('timestamp', '>=', dayStart),
      where('timestamp', '<=', dayEnd),
      orderBy('timestamp', 'asc'),
      limit(2000),
    );

    const snapshot = await getDocs(q);
    if (snapshot.empty) {
      todayFlowCache = { data: null, expiry: Date.now() + 30_000 };
      return null;
    }

    // Group events by sessionId
    const sessionEvents: Record<string, Array<{ eventType: string; pagePath?: string; leadId?: string }>> = {};
    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const sid = data.sessionId as string;
      if (!sid) continue;
      // Skip admin sessions
      if (data.metadata && (data.metadata as Record<string, unknown>).isAdmin) continue;
      if (!sessionEvents[sid]) sessionEvents[sid] = [];
      sessionEvents[sid].push({
        eventType: data.eventType as string,
        pagePath: data.pagePath as string | undefined,
        leadId: data.leadId as string | undefined,
      });
    }

    // Check session docs for identity on sessions missing event-level leadId
    const sids = Object.keys(sessionEvents);
    const sessionIdentityMap: Record<string, boolean> = {};
    const sessionsRef = getCollectionRef(COLLECTIONS().journeySessions);
    if (sessionsRef && sids.length > 0) {
      const unchecked = sids.filter(sid => !sessionEvents[sid].some(e => !!e.leadId));
      for (let i = 0; i < unchecked.length; i += 30) {
        const chunk = unchecked.slice(i, i + 30);
        const sessionSnap = await getDocs(query(sessionsRef, where(documentId(), 'in', chunk)));
        for (const d of sessionSnap.docs) {
          if (d.data().isIdentified === true) sessionIdentityMap[d.id] = true;
        }
      }
    }

    // Classify into stages per session
    const nodeMap: Record<string, { sessionCount: number; identifiedCount: number; anonymousCount: number }> = {};
    const edgeMap: Record<string, number> = {};
    const pathCounts: Record<string, number> = {};

    for (const [sid, events] of Object.entries(sessionEvents)) {
      const stages: string[] = [];
      const isIdentified = events.some(e => !!e.leadId) || sessionIdentityMap[sid] === true;

      for (const event of events) {
        const stage = classifyEventToStage(event);
        if (stage && (stages.length === 0 || stages[stages.length - 1] !== stage)) {
          stages.push(stage);
        }
      }

      // Count nodes
      const seenNodes = new Set<string>();
      for (const stage of stages) {
        if (!seenNodes.has(stage)) {
          seenNodes.add(stage);
          if (!nodeMap[stage]) nodeMap[stage] = { sessionCount: 0, identifiedCount: 0, anonymousCount: 0 };
          nodeMap[stage].sessionCount++;
          if (isIdentified) nodeMap[stage].identifiedCount++;
          else nodeMap[stage].anonymousCount++;
        }
      }

      // Count edges
      for (let i = 0; i < stages.length - 1; i++) {
        const key = `${stages[i]}→${stages[i + 1]}`;
        edgeMap[key] = (edgeMap[key] || 0) + 1;
      }

      // Count paths (limit to first 5 stages for grouping)
      const pathKey = stages.slice(0, 5).join('→');
      if (pathKey) pathCounts[pathKey] = (pathCounts[pathKey] || 0) + 1;
    }

    const nodes: FlowNodeStats[] = Object.entries(nodeMap).map(([node, stats]) => ({ node, ...stats }));
    const edges: FlowEdgeStats[] = Object.entries(edgeMap).map(([key, count]) => {
      const [from, to] = key.split('→');
      return { from, to, count };
    });
    const paths: FlowPathEntry[] = Object.entries(pathCounts)
      .map(([key, count]) => ({ path: key.split('→'), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    const result = { nodes, edges, paths };
    todayFlowCache = { data: result, expiry: Date.now() + 30_000 };
    return result;
  } catch (error: unknown) {
    console.error('Error fetching today flow data:', error);
    todayFlowCache = { data: null, expiry: Date.now() + 30_000 };
    return null;
  }
}

/**
 * Count unique paid enrollments in a date range (lightweight — no session enrichment).
 * Used to enrich the Converted flow node with backtraced CRM conversions.
 */
export async function getPaidEnrollmentCount(startDate: string, endDate: string): Promise<number> {
  try {
    const enrollmentsRef = getCollectionRef(COLLECTIONS().programEnrollments);
    if (!enrollmentsRef) return 0;

    const rangeStart = Timestamp.fromDate(new Date(`${startDate}T00:00:00.000Z`));
    const rangeEnd = Timestamp.fromDate(new Date(`${endDate}T23:59:59.999Z`));

    const q = query(
      enrollmentsRef,
      where('enrolledAt', '>=', rangeStart),
      where('enrolledAt', '<=', rangeEnd),
      orderBy('enrolledAt', 'desc'),
      limit(500),
    );

    const snapshot = await getDocs(q);
    if (snapshot.empty) return 0;

    const seenUsers = new Set<string>();
    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const amountPaid = Number(data.amountPaid || 0);
      if (!(amountPaid > 0)) continue;

      const leadId = data.leadId as string | undefined;
      const email = normalizeEmail(data.userEmail as string | undefined);
      const userKey = leadId ? `lead:${leadId}` : email ? `email:${email}` : `enrollment:${docSnap.id}`;
      seenUsers.add(userKey);
    }

    return seenUsers.size;
  } catch (error: unknown) {
    console.error('Error fetching paid enrollment count:', error);
    return 0;
  }
}

/**
 * Get merged flow data from daily stats plus today's real-time data.
 */
export async function getFlowData(
  startDate: string,
  endDate: string,
): Promise<{ nodes: FlowNodeStats[]; edges: FlowEdgeStats[]; paths: FlowPathEntry[] }> {
  const empty = { nodes: [] as FlowNodeStats[], edges: [] as FlowEdgeStats[], paths: [] as FlowPathEntry[] };

  try {
    const stats = await getDailyStats(startDate, endDate);

    // Merge flow data from daily stats
    const nodeMap: Record<string, FlowNodeStats> = {};
    const edgeMap: Record<string, number> = {};
    const pathMap: Record<string, number> = {};

    for (const stat of stats) {
      if (stat.flowNodes) {
        for (const n of stat.flowNodes) {
          if (!nodeMap[n.node]) nodeMap[n.node] = { node: n.node, sessionCount: 0, identifiedCount: 0, anonymousCount: 0 };
          nodeMap[n.node].sessionCount += n.sessionCount;
          nodeMap[n.node].identifiedCount += n.identifiedCount;
          nodeMap[n.node].anonymousCount += n.anonymousCount;
        }
      }
      if (stat.flowEdges) {
        for (const e of stat.flowEdges) {
          const key = `${e.from}→${e.to}`;
          edgeMap[key] = (edgeMap[key] || 0) + e.count;
        }
      }
      if (stat.flowPaths) {
        for (const p of stat.flowPaths) {
          const key = p.path.join('→');
          pathMap[key] = (pathMap[key] || 0) + p.count;
        }
      }
    }

    // Supplement with today's real-time data
    const todayUTC = new Date().toISOString().slice(0, 10);
    if (startDate <= todayUTC && endDate >= todayUTC) {
      const todayFlow = await fetchTodayFlowData();
      if (todayFlow) {
        for (const n of todayFlow.nodes) {
          if (!nodeMap[n.node]) nodeMap[n.node] = { node: n.node, sessionCount: 0, identifiedCount: 0, anonymousCount: 0 };
          nodeMap[n.node].sessionCount += n.sessionCount;
          nodeMap[n.node].identifiedCount += n.identifiedCount;
          nodeMap[n.node].anonymousCount += n.anonymousCount;
        }
        for (const e of todayFlow.edges) {
          const key = `${e.from}→${e.to}`;
          edgeMap[key] = (edgeMap[key] || 0) + e.count;
        }
        for (const p of todayFlow.paths) {
          const key = p.path.join('→');
          pathMap[key] = (pathMap[key] || 0) + p.count;
        }
      }
    }

    const nodes = Object.values(nodeMap);
    const edges = Object.entries(edgeMap).map(([key, count]) => {
      const [from, to] = key.split('→');
      return { from, to, count };
    });
    const paths = Object.entries(pathMap)
      .map(([key, count]) => ({ path: key.split('→'), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    return { nodes, edges, paths };
  } catch (error: unknown) {
    console.error('Error fetching flow data:', error);
    return empty;
  }
}

/**
 * Get sessions that visited a specific flow node.
 * Returns unique sessions with lead info where available.
 */
interface SessionAtNodeContext {
  hadWorkshop: boolean;
  workshopTitle?: string;
  hearAboutUs?: string;
  hadStorePurchase: boolean;
  hadAbandonBeforeConversion: boolean;
  returnedAfterAbandon: boolean;
}

interface SessionAtNodeRow {
  sessionId: string;
  leadId?: string;
  leadName?: string;
  email?: string;
  isIdentified: boolean;
  deviceType?: string;
  landingPage?: string;
  utmSource?: string;
  lastActivity?: string;
  eventCount?: number;
  timestamp: string;
  pagePath?: string;
  dataQuality?: 'full_journey' | 'partial_crm';
  context?: SessionAtNodeContext;
}

interface SessionsAtNodeSummary {
  fullJourneyCount: number;
  crmOnlyPaidCount: number;
  totalPaidProgramCount: number;
}

interface SessionsAtNodePage {
  sessions: SessionAtNodeRow[];
  hasMore: boolean;
  nextCursor?: string;
  summary?: SessionsAtNodeSummary;
}

interface ConvertedEnrollmentCandidate {
  cursorDocId: string;
  conversionAt: string;
  amountPaid: number;
  leadId?: string;
  leadName?: string;
  email?: string;
  userName?: string;
}

interface ConvertedEnrichedCandidate extends ConvertedEnrollmentCandidate {
  sessionId?: string;
  pagePath?: string;
  dataQuality: 'full_journey' | 'partial_crm';
  context: SessionAtNodeContext;
}

async function getConvertedSessionsAtNode(
  startDate: string,
  endDate: string,
  cursor?: string,
  pageSize = 20,
): Promise<SessionsAtNodePage> {
  try {
    const enrollmentsRef = getCollectionRef(COLLECTIONS().programEnrollments);
    const eventsRef = getCollectionRef(COLLECTIONS().journeyEvents);
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    const journeySessionsRef = getCollectionRef(COLLECTIONS().journeySessions);
    if (!enrollmentsRef) {
      return {
        sessions: [],
        hasMore: false,
        summary: { fullJourneyCount: 0, crmOnlyPaidCount: 0, totalPaidProgramCount: 0 },
      };
    }

    const rangeStart = Timestamp.fromDate(new Date(`${startDate}T00:00:00.000Z`));
    const rangeEnd = Timestamp.fromDate(new Date(`${endDate}T23:59:59.999Z`));
    const fetchLimit = pageSize * 5;
    let cursorDoc: QueryDocumentSnapshot<DocumentData> | null = null;

    if (cursor) {
      const cursorRef = doc(enrollmentsRef, cursor);
      const cursorSnap = await getDoc(cursorRef);
      if (!cursorSnap.exists()) {
        return {
          sessions: [],
          hasMore: false,
          summary: { fullJourneyCount: 0, crmOnlyPaidCount: 0, totalPaidProgramCount: 0 },
        };
      }
      cursorDoc = cursorSnap as QueryDocumentSnapshot<DocumentData>;
    }

    const q = cursorDoc
      ? query(
        enrollmentsRef,
        where('enrolledAt', '>=', rangeStart),
        where('enrolledAt', '<=', rangeEnd),
        orderBy('enrolledAt', 'desc'),
        startAfter(cursorDoc),
        limit(fetchLimit),
      )
      : query(
        enrollmentsRef,
        where('enrolledAt', '>=', rangeStart),
        where('enrolledAt', '<=', rangeEnd),
        orderBy('enrolledAt', 'desc'),
        limit(fetchLimit),
      );

    const snapshot = await getDocs(q);
    if (snapshot.empty) {
      return {
        sessions: [],
        hasMore: false,
        summary: { fullJourneyCount: 0, crmOnlyPaidCount: 0, totalPaidProgramCount: 0 },
      };
    }

    const seenUsers = new Set<string>();
    const convertedCandidates: ConvertedEnrollmentCandidate[] = [];

    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const amountPaid = Number(data.amountPaid || 0);
      if (!(amountPaid > 0)) continue;

      const leadId = (data.leadId as string | undefined) || undefined;
      const email = normalizeEmail(data.userEmail as string | undefined);
      const userKey = leadId ? `lead:${leadId}` : email ? `email:${email}` : `enrollment:${docSnap.id}`;
      if (seenUsers.has(userKey)) continue;

      seenUsers.add(userKey);
      convertedCandidates.push({
        cursorDocId: docSnap.id,
        conversionAt: toISOString(data.enrolledAt),
        amountPaid,
        leadId,
        email,
        userName: (data.userName as string | undefined) || undefined,
      });

      if (convertedCandidates.length >= pageSize + 1) break;
    }

    if (convertedCandidates.length === 0) {
      return {
        sessions: [],
        hasMore: false,
        summary: { fullJourneyCount: 0, crmOnlyPaidCount: 0, totalPaidProgramCount: 0 },
      };
    }

    const hasMore = convertedCandidates.length > pageSize;
    const pageCandidates = hasMore ? convertedCandidates.slice(0, pageSize) : convertedCandidates;

    const leadInfoById: Record<string, { name: string; email?: string }> = {};
    const emailToLeadId: Record<string, string> = {};

    if (leadsRef) {
      const directLeadIds = [...new Set(pageCandidates.map(c => c.leadId).filter(Boolean) as string[])];
      if (directLeadIds.length > 0) {
        const chunks: string[][] = [];
        for (let i = 0; i < directLeadIds.length; i += 30) {
          chunks.push(directLeadIds.slice(i, i + 30));
        }
        for (const chunk of chunks) {
          const leadSnap = await getDocs(query(leadsRef, where('__name__', 'in', chunk)));
          for (const ld of leadSnap.docs) {
            const data = ld.data();
            leadInfoById[ld.id] = {
              name: `${data.firstName || ''} ${data.lastName || ''}`.trim() || (data.email as string) || 'Unknown',
              email: normalizeEmail(data.email as string | undefined),
            };
          }
        }
      }

      const missingEmails = [...new Set(
        pageCandidates
          .filter(c => !c.leadId && c.email)
          .map(c => c.email!)
      )];

      await Promise.all(missingEmails.map(async (email) => {
        try {
          const leadSnap = await getDocs(query(leadsRef, where('email', '==', email), limit(1)));
          if (leadSnap.empty) return;
          const leadDoc = leadSnap.docs[0];
          const data = leadDoc.data();
          emailToLeadId[email] = leadDoc.id;
          leadInfoById[leadDoc.id] = {
            name: `${data.firstName || ''} ${data.lastName || ''}`.trim() || (data.email as string) || 'Unknown',
            email: normalizeEmail(data.email as string | undefined),
          };
        } catch {
          // Non-critical
        }
      }));
    }

    for (const candidate of pageCandidates) {
      if (!candidate.leadId && candidate.email && emailToLeadId[candidate.email]) {
        candidate.leadId = emailToLeadId[candidate.email];
      }
      const leadInfo = candidate.leadId ? leadInfoById[candidate.leadId] : undefined;
      if (!candidate.email && leadInfo?.email) {
        candidate.email = leadInfo.email;
      }
      candidate.leadName = leadInfo?.name || candidate.userName || candidate.email || 'Unknown';
    }

    const identityEventsCache = new Map<string, Promise<JourneyEvent[]>>();
    const loadIdentityEvents = async (leadId?: string, email?: string): Promise<JourneyEvent[]> => {
      const key = leadId ? `lead:${leadId}` : email ? `email:${email}` : '';
      if (!key || !eventsRef) return [];
      const existing = identityEventsCache.get(key);
      if (existing) return existing;

      const promise = (async () => {
        try {
          if (leadId) {
            const leadSnap = await getDocs(query(eventsRef, where('leadId', '==', leadId), orderBy('timestamp', 'desc'), limit(120)));
            if (!leadSnap.empty) return leadSnap.docs.map(docToJourneyEvent);
          }
          if (email) {
            const emailSnap = await getDocs(query(eventsRef, where('email', '==', email), orderBy('timestamp', 'desc'), limit(120)));
            return emailSnap.docs.map(docToJourneyEvent);
          }
          return [];
        } catch (error: unknown) {
          console.error('Error loading identity events for converted node:', error);
          return [];
        }
      })();

      identityEventsCache.set(key, promise);
      return promise;
    };

    const fallbackSessionCache = new Map<string, Promise<string | undefined>>();
    const resolveFallbackSessionId = async (leadId?: string, email?: string): Promise<string | undefined> => {
      const key = leadId ? `lead:${leadId}` : email ? `email:${email}` : '';
      if (!key || !journeySessionsRef) return undefined;
      const existing = fallbackSessionCache.get(key);
      if (existing) return existing;

      const promise = (async () => {
        try {
          const sessionSnap = leadId
            ? await getDocs(query(journeySessionsRef, where('leadId', '==', leadId), limit(20)))
            : await getDocs(query(journeySessionsRef, where('email', '==', email), limit(20)));
          if (sessionSnap.empty) return undefined;

          const sorted = sessionSnap.docs
            .filter(d => !(d.data().isAdmin as boolean | undefined))
            .sort((a, b) => {
              const aTime = toISOString(a.data().lastEventAt) || toISOString(a.data().lastActivityAt) || toISOString(a.data().updatedAt);
              const bTime = toISOString(b.data().lastEventAt) || toISOString(b.data().lastActivityAt) || toISOString(b.data().updatedAt);
              return new Date(bTime).getTime() - new Date(aTime).getTime();
            });

          return sorted[0]?.id;
        } catch {
          return undefined;
        }
      })();

      fallbackSessionCache.set(key, promise);
      return promise;
    };

    const enrichedCandidates: ConvertedEnrichedCandidate[] = await Promise.all(
      pageCandidates.map(async (candidate) => {
        const conversionMs = new Date(candidate.conversionAt).getTime();
        const hasValidConversionTs = Number.isFinite(conversionMs);
        const identityEvents = await loadIdentityEvents(candidate.leadId, candidate.email);
        const enrolledEvents = identityEvents.filter(e => e.eventType === 'program_enrolled');

        const nearestEnrollEvent = enrolledEvents
          .map(e => ({ event: e, diff: Math.abs(new Date(e.timestamp).getTime() - conversionMs) }))
          .sort((a, b) => a.diff - b.diff)[0]?.event;

        const lastTouchPage = identityEvents
          .filter(e => e.eventType === 'page_viewed' && !!e.pagePath)
          .filter(e => !hasValidConversionTs || new Date(e.timestamp).getTime() <= conversionMs)
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0]?.pagePath;

        let sessionId = nearestEnrollEvent?.sessionId || undefined;
        if (!sessionId) {
          sessionId = await resolveFallbackSessionId(candidate.leadId, candidate.email);
        }

        const workshopEvents = (candidate.leadId || candidate.email)
          ? await fetchWorkshopRegsForJourney(candidate.leadId || '', candidate.email)
          : [];
        const workshopEvent = workshopEvents
          .filter(e => !hasValidConversionTs || new Date(e.timestamp).getTime() <= conversionMs)
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0]
          || workshopEvents[0];
        const workshopMeta = workshopEvent?.metadata as Record<string, unknown> | undefined;

        const orderEvents = candidate.email ? await fetchOrdersForJourney(candidate.email) : [];
        const hadStorePurchase = orderEvents.some(e => {
          const status = (e.metadata as Record<string, unknown> | undefined)?.paymentStatus;
          if (!status) return true;
          const normalized = String(status).toLowerCase();
          return normalized === 'paid' || normalized === 'succeeded' || normalized === 'complete';
        });

        const hadAbandonBeforeConversion = identityEvents.some(e => (
          e.eventType === 'program_enrollment_abandoned'
          && (!hasValidConversionTs || new Date(e.timestamp).getTime() < conversionMs)
        ));

        return {
          ...candidate,
          sessionId,
          pagePath: lastTouchPage || nearestEnrollEvent?.pagePath,
          dataQuality: sessionId ? 'full_journey' : 'partial_crm',
          context: {
            hadWorkshop: workshopEvents.length > 0,
            workshopTitle: (workshopMeta?.workshopTitle as string | undefined) || undefined,
            hearAboutUs: (workshopMeta?.hearAboutUs as string | undefined) || undefined,
            hadStorePurchase,
            hadAbandonBeforeConversion,
            returnedAfterAbandon: hadAbandonBeforeConversion && hasValidConversionTs,
          },
        };
      }),
    );

    const sessionIds = [...new Set(enrichedCandidates.map(c => c.sessionId).filter(Boolean) as string[])];
    const sessionMetaMap: Record<string, {
      isIdentified?: boolean;
      email?: string;
      deviceType?: string;
      landingPage?: string;
      utmSource?: string;
      lastActivity?: string;
      eventCount?: number;
    }> = {};

    if (journeySessionsRef && sessionIds.length > 0) {
      const chunks: string[][] = [];
      for (let i = 0; i < sessionIds.length; i += 30) {
        chunks.push(sessionIds.slice(i, i + 30));
      }
      for (const chunk of chunks) {
        try {
          const sessionSnap = await getDocs(query(journeySessionsRef, where('__name__', 'in', chunk)));
          for (const sessionDoc of sessionSnap.docs) {
            const data = sessionDoc.data();
            sessionMetaMap[sessionDoc.id] = {
              isIdentified: data.isIdentified as boolean | undefined,
              email: normalizeEmail(data.email as string | undefined),
              deviceType: data.deviceType as string | undefined,
              landingPage: data.firstPageUrl as string | undefined,
              utmSource: data.utmSource as string | undefined,
              lastActivity: toISOString(data.lastEventAt) || toISOString(data.lastActivityAt),
              eventCount: data.eventCount as number | undefined,
            };
          }
        } catch {
          // Non-critical
        }
      }
    }

    const sessions: SessionAtNodeRow[] = enrichedCandidates.map(candidate => {
      const sid = candidate.sessionId;
      const meta = sid ? sessionMetaMap[sid] : undefined;
      const sessionId = sid || `converted:${candidate.cursorDocId}`;
      return {
        sessionId,
        leadId: candidate.leadId,
        leadName: candidate.leadName,
        email: meta?.email || candidate.email,
        isIdentified: meta?.isIdentified ?? !!candidate.leadId,
        deviceType: meta?.deviceType,
        landingPage: meta?.landingPage || candidate.pagePath,
        utmSource: meta?.utmSource,
        lastActivity: meta?.lastActivity || candidate.conversionAt,
        eventCount: meta?.eventCount,
        timestamp: candidate.conversionAt,
        pagePath: candidate.pagePath,
        dataQuality: candidate.dataQuality,
        context: candidate.context,
      };
    });

    const fullJourneyCount = sessions.filter(s => s.dataQuality === 'full_journey').length;
    const crmOnlyPaidCount = sessions.length - fullJourneyCount;
    const nextCursor = hasMore ? pageCandidates[pageCandidates.length - 1]?.cursorDocId : undefined;

    return {
      sessions,
      hasMore,
      nextCursor,
      summary: {
        fullJourneyCount,
        crmOnlyPaidCount,
        totalPaidProgramCount: sessions.length,
      },
    };
  } catch (error: unknown) {
    console.error('Error fetching converted sessions:', error);
    return {
      sessions: [],
      hasMore: false,
      summary: { fullJourneyCount: 0, crmOnlyPaidCount: 0, totalPaidProgramCount: 0 },
    };
  }
}

export async function getSessionsAtNode(
  node: string,
  startDate: string,
  endDate: string,
  cursor?: string,
  pageSize = 20,
): Promise<SessionsAtNodePage> {
  try {
    if (node === 'converted') {
      return getConvertedSessionsAtNode(startDate, endDate, cursor, pageSize);
    }

    const ref = getCollectionRef(COLLECTIONS().journeyEvents);
    if (!ref) return { sessions: [], hasMore: false };

    // Determine query parameters based on node type
    let eventTypes: string[];
    let pathPrefix: string | null = null;
    let pathPostFilter: RegExp | null = null;

    switch (node) {
      case 'landing': eventTypes = ['session_started']; break;
      case 'content_program': eventTypes = ['page_viewed']; pathPrefix = '/programs/'; break;
      case 'content_store': eventTypes = ['page_viewed']; pathPrefix = '/store'; break;
      case 'content_health': eventTypes = ['page_viewed']; pathPrefix = '/health/'; break;
      case 'content_workshop': eventTypes = ['page_viewed']; pathPrefix = '/workshops/'; break;
      case 'intent_enroll': eventTypes = ['page_viewed']; pathPrefix = '/programs/'; pathPostFilter = /\/enroll/; break;
      case 'intent_cart': eventTypes = ['cart_added']; break;
      case 'intent_workshop_reg': eventTypes = ['page_viewed']; pathPrefix = '/workshops/'; pathPostFilter = /\/register/; break;
      case 'checkout': eventTypes = ['checkout_started']; break;
      case 'converted': eventTypes = ['program_enrolled']; break;
      case 'abandoned': eventTypes = ['program_enrollment_abandoned']; break;
      default: eventTypes = ['page_viewed']; break;
    }

    const dayStart = `${startDate}T00:00:00.000Z`;
    const dayEnd = `${endDate}T23:59:59.999Z`;
    const fetchLimit = pageSize * 3;
    let cursorDoc: QueryDocumentSnapshot<DocumentData> | null = null;

    if (cursor) {
      const cursorRef = doc(ref, cursor);
      const cursorSnap = await getDoc(cursorRef);
      if (!cursorSnap.exists()) {
        return { sessions: [], hasMore: false };
      }
      cursorDoc = cursorSnap as QueryDocumentSnapshot<DocumentData>;
    }

    const eventTypeWhere = eventTypes.length === 1
      ? where('eventType', '==', eventTypes[0])
      : where('eventType', 'in', eventTypes);
    const q = cursorDoc
      ? query(
        ref,
        eventTypeWhere,
        where('timestamp', '>=', dayStart),
        where('timestamp', '<=', dayEnd),
        orderBy('timestamp', 'desc'),
        startAfter(cursorDoc),
        limit(fetchLimit),
      )
      : query(
        ref,
        eventTypeWhere,
        where('timestamp', '>=', dayStart),
        where('timestamp', '<=', dayEnd),
        orderBy('timestamp', 'desc'),
        limit(fetchLimit),
      );

    const snapshot = await getDocs(q);
    if (snapshot.empty) return { sessions: [], hasMore: false };

    const seen = new Set<string>();
    const rawSessions: Array<{
      sessionId: string;
      leadId?: string;
      timestamp: string;
      pagePath?: string;
      cursorDocId: string;
    }> = [];

    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const sid = data.sessionId as string;
      if (!sid || seen.has(sid)) continue;

      // Skip admin sessions
      if (data.metadata && (data.metadata as Record<string, unknown>).isAdmin) continue;

      // Apply path prefix filter
      const pagePath = data.pagePath as string | undefined;
      if (pathPrefix && (!pagePath || !pagePath.startsWith(pathPrefix))) continue;
      if (pathPostFilter && (!pagePath || !pathPostFilter.test(pagePath))) continue;

      seen.add(sid);
      rawSessions.push({
        sessionId: sid,
        leadId: data.leadId as string | undefined,
        timestamp: (data.timestamp as { toDate?: () => Date })?.toDate?.()?.toISOString() || (data.timestamp as string) || '',
        pagePath,
        cursorDocId: docSnap.id,
      });

      if (rawSessions.length >= pageSize + 1) break;
    }

    const hasMore = rawSessions.length > pageSize;
    const pageSessions = hasMore ? rawSessions.slice(0, pageSize) : rawSessions;

    const sessionIds = pageSessions.map(s => s.sessionId);
    const sessionMetaMap: Record<string, {
      isIdentified?: boolean;
      email?: string;
      deviceType?: string;
      landingPage?: string;
      utmSource?: string;
      lastActivity?: string;
      eventCount?: number;
    }> = {};

    if (sessionIds.length > 0) {
      const journeySessionsRef = getCollectionRef(COLLECTIONS().journeySessions);
      if (journeySessionsRef) {
        try {
          const chunks: string[][] = [];
          for (let i = 0; i < sessionIds.length; i += 30) {
            chunks.push(sessionIds.slice(i, i + 30));
          }

          for (const chunk of chunks) {
            const sessionSnap = await getDocs(query(journeySessionsRef, where('__name__', 'in', chunk)));
            for (const sessionDoc of sessionSnap.docs) {
              const d = sessionDoc.data();
              sessionMetaMap[sessionDoc.id] = {
                isIdentified: d.isIdentified as boolean | undefined,
                email: d.email as string | undefined,
                deviceType: d.deviceType as string | undefined,
                landingPage: d.firstPageUrl as string | undefined,
                utmSource: d.utmSource as string | undefined,
                lastActivity: (d.lastEventAt as { toDate?: () => Date })?.toDate?.()?.toISOString()
                  || (d.lastEventAt as string | undefined),
                eventCount: d.eventCount as number | undefined,
              };
            }
          }
        } catch {
          // Non-critical
        }
      }
    }

    const sessions: SessionAtNodeRow[] = pageSessions.map(session => {
      const meta = sessionMetaMap[session.sessionId];
      return {
        sessionId: session.sessionId,
        leadId: session.leadId,
        email: meta?.email,
        isIdentified: meta?.isIdentified ?? !!session.leadId,
        deviceType: meta?.deviceType,
        landingPage: meta?.landingPage || session.pagePath,
        utmSource: meta?.utmSource,
        lastActivity: meta?.lastActivity || session.timestamp,
        eventCount: meta?.eventCount,
        timestamp: session.timestamp,
        pagePath: session.pagePath,
        dataQuality: 'full_journey',
      };
    });

    // Batch-fetch lead names for identified sessions
    const leadIds = [...new Set(sessions.filter(s => s.leadId).map(s => s.leadId!))];
    if (leadIds.length > 0) {
      const leadsRef = getCollectionRef(COLLECTIONS().leads);
      if (leadsRef) {
        try {
          // Firestore 'in' limit is 30
          const chunks: string[][] = [];
          for (let i = 0; i < leadIds.length; i += 30) {
            chunks.push(leadIds.slice(i, i + 30));
          }
          const nameMap: Record<string, string> = {};
          for (const chunk of chunks) {
            const leadSnap = await getDocs(query(leadsRef, where('__name__', 'in', chunk)));
            for (const ld of leadSnap.docs) {
              const d = ld.data();
              nameMap[ld.id] = `${d.firstName || ''} ${d.lastName || ''}`.trim() || (d.email as string) || 'Unknown';
            }
          }
          for (const session of sessions) {
            if (session.leadId && nameMap[session.leadId]) {
              session.leadName = nameMap[session.leadId];
            }
          }
        } catch {
          // Non-critical
        }
      }
    }

    const nextCursor = hasMore ? pageSessions[pageSessions.length - 1]?.cursorDocId : undefined;
    return { sessions, hasMore, nextCursor };
  } catch (error: unknown) {
    console.error('Error fetching sessions at node:', error);
    return { sessions: [], hasMore: false };
  }
}

/**
 * Get the full journey event timeline for a single session.
 */
export async function getSessionJourney(sessionId: string, maxEvents = 100): Promise<JourneyEvent[]> {
  try {
    const ref = getCollectionRef(COLLECTIONS().journeyEvents);
    if (!ref) return [];

    const q = query(
      ref,
      where('sessionId', '==', sessionId),
      orderBy('timestamp', 'asc'),
      limit(maxEvents),
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(docToJourneyEvent);
  } catch (error: unknown) {
    console.error('Error fetching session journey:', error);
    return [];
  }
}

/**
 * Search leads by email, phone, or name prefix for journey drilldown.
 */
export async function searchLeadsForJourney(
  searchTerm: string,
  maxResults = 10,
): Promise<Array<{ id: string; name: string; email: string }>> {
  try {
    const leadsRef = getCollectionRef(COLLECTIONS().leads);
    if (!leadsRef) return [];

    const term = searchTerm.toLowerCase().trim();
    if (!term) return [];

    // Try email match first (most specific)
    if (term.includes('@')) {
      const emailSnap = await getDocs(query(leadsRef, where('email', '==', term), limit(maxResults)));
      if (!emailSnap.empty) {
        return emailSnap.docs.map(d => {
          const data = d.data();
          return {
            id: d.id,
            name: `${data.firstName || ''} ${data.lastName || ''}`.trim() || 'Unknown',
            email: (data.email as string) || '',
          };
        });
      }
    }

    // Fall back to fetching recent leads and client-side filtering
    const allSnap = await getDocs(query(leadsRef, orderBy('createdAt', 'desc'), limit(200)));
    const results: Array<{ id: string; name: string; email: string }> = [];

    for (const d of allSnap.docs) {
      const data = d.data();
      const name = `${data.firstName || ''} ${data.lastName || ''}`.trim().toLowerCase();
      const email = ((data.email as string) || '').toLowerCase();
      const phone = ((data.phone as string) || '').toLowerCase();

      if (name.includes(term) || email.includes(term) || phone.includes(term)) {
        results.push({
          id: d.id,
          name: `${data.firstName || ''} ${data.lastName || ''}`.trim() || 'Unknown',
          email: (data.email as string) || '',
        });
        if (results.length >= maxResults) break;
      }
    }

    return results;
  } catch (error: unknown) {
    console.error('Error searching leads:', error);
    return [];
  }
}

/**
 * Pure function: compute insights from flow data.
 */
export function computeFlowInsights(
  nodes: FlowNodeStats[],
  edges: FlowEdgeStats[],
  paths: FlowPathEntry[],
): FlowInsights {
  // Biggest drop-off: find the edge pair where the most sessions are lost
  let biggestDropOff: FlowInsights['biggestDropOff'] = null;

  const nodeSessionMap: Record<string, number> = {};
  for (const n of nodes) nodeSessionMap[n.node] = n.sessionCount;

  // For each node, compute outgoing traffic vs node sessions
  const outgoing: Record<string, number> = {};
  for (const e of edges) {
    outgoing[e.from] = (outgoing[e.from] || 0) + e.count;
  }

  for (const n of nodes) {
    const out = outgoing[n.node] || 0;
    const lost = n.sessionCount - out;
    if (lost > 0 && n.node !== 'converted') {
      const lostRate = safeDivide(lost, n.sessionCount);
      if (!biggestDropOff || lost > biggestDropOff.lostCount) {
        biggestDropOff = { from: n.node, to: 'exit', lostCount: lost, lostRate };
      }
    }
  }

  // Top converting path: path that ends with 'converted' with highest count
  const convertingPaths = paths.filter(p => p.path.includes('converted'));
  const topConvertingPath = convertingPaths.length > 0 ? convertingPaths[0].path : null;

  // Overall conversion rate
  const landingNode = nodes.find(n => n.node === 'landing');
  const convertedNode = nodes.find(n => n.node === 'converted');
  const overallConversionRate = safeDivide(convertedNode?.sessionCount || 0, landingNode?.sessionCount || 0);

  // Average pages before conversion
  const convertingPathLengths = convertingPaths.map(p => p.path.length * p.count);
  const totalConvertingSessions = convertingPaths.reduce((sum, p) => sum + p.count, 0);
  const avgPagesBeforeConversion = safeDivide(
    convertingPathLengths.reduce((sum, l) => sum + l, 0),
    totalConvertingSessions,
  );

  return {
    biggestDropOff,
    topConvertingPath,
    overallConversionRate,
    avgPagesBeforeConversion,
  };
}

// ---------------------------------------------------------------------------
// Consolidated data layer — Phase 0A
// ---------------------------------------------------------------------------

/**
 * Fetch all leads created within a date range (single Firestore query).
 * All compute functions should use this instead of independently fetching.
 */
export async function fetchAllLeadsInRange(
  startDate: string,
  endDate: string,
): Promise<Lead[]> {
  if (!db) return [];

  const region = getActiveRegion();
  const fetchFromColl = async (collName: string): Promise<Lead[]> => {
    const ref = collection(db!, collName);
    const start = Timestamp.fromDate(new Date(startDate));
    const end = Timestamp.fromDate(new Date(endDate + 'T23:59:59.999Z'));
    const q = query(ref, where('createdAt', '>=', start), where('createdAt', '<=', end), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => {
      const data = d.data();
      const src = data.source || 'manual';
      const pl = data.pipeline || 'program';
      let st = data.stage || 'new';
      if (pl === 'ecommerce' && st === 'enrolled') st = 'purchased';
      return {
        id: d.id, firstName: data.firstName || '', lastName: data.lastName || '',
        email: data.email || '', phone: data.phone, whatsappOptIn: data.whatsappOptIn || false,
        source: src, sourceDetail: data.sourceDetail, originalSource: data.originalSource,
        lastSource: data.lastSource, pageUrl: data.pageUrl,
        utmSource: data.utmSource, utmMedium: data.utmMedium, utmCampaign: data.utmCampaign,
        workshopId: data.workshopId,
        programInterest: data.programInterest, healthCondition: data.healthCondition,
        contactType: data.contactType, concern: data.concern, message: data.message,
        pipeline: pl, stage: st,
        stageChangedAt: data.stageChangedAt?.toDate?.()?.toISOString() || data.stageChangedAt,
        lostReason: data.lostReason, tags: data.tags || [], listId: data.listId,
        assignedTo: data.assignedTo, assignedToName: data.assignedToName,
        score: data.score || 0, temperature: data.temperature || 'cold',
        lastContactedAt: data.lastContactedAt?.toDate?.()?.toISOString() || data.lastContactedAt,
        nextFollowUpAt: data.nextFollowUpAt?.toDate?.()?.toISOString() || data.nextFollowUpAt,
        followUpCount: data.followUpCount || 0,
        convertedAt: data.convertedAt?.toDate?.()?.toISOString() || data.convertedAt,
        enrollmentId: data.enrollmentId, orderId: data.orderId,
        revenue: data.revenue, revenueCurrency: data.revenueCurrency,
        customFields: data.customFields || {},
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
        updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
        createdBy: data.createdBy,
      } as Lead;
    });
  };

  if (region === 'all') {
    const [g, i] = await Promise.all([
      fetchFromColl(getRegionCollections('global').leads),
      fetchFromColl(getRegionCollections('india').leads),
    ]);
    return [...g, ...i].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  return fetchFromColl(getRegionCollections(region).leads);
}

// ---------------------------------------------------------------------------
// Pure compute functions
// ---------------------------------------------------------------------------

const dateIST = (dateStr: string): string => {
  if (!dateStr) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(dateStr));
};

const todayIST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

export function computeDailyBriefing(
  allLeads: Lead[],
  enrollments: Array<{ enrolledAt: string; amountPaid: number; enrolledByAdmin?: boolean; status?: string }>,
): DailyBriefingData {
  const today = todayIST();
  const yesterdayDate = new Date(Date.now() - 86400000);
  const yesterday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(yesterdayDate);
  const lastWeekDate = new Date(Date.now() - 7 * 86400000);
  const lastWeek = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(lastWeekDate);

  const yLeads = allLeads.filter(l => dateIST(l.createdAt) === yesterday);
  const lwLeads = allLeads.filter(l => dateIST(l.createdAt) === lastWeek);
  const yEnquiries = yLeads.filter(l => !EXCLUDED_PROGRAM_ANALYTICS_SOURCES.has(l.source)).length;
  const yEnrolled = allLeads.filter(l => isLeadProgramConversion(l) && dateIST(l.stageChangedAt || l.convertedAt || '') === yesterday).length;

  const activeEnrollments = enrollments.filter(e => e.status === 'active');
  const yEnrollments = activeEnrollments.filter(e => dateIST(e.enrolledAt) === yesterday);
  const yRevenue = yEnrollments.filter(e => !e.enrolledByAdmin).reduce((s, e) => s + (e.amountPaid || 0) / 100, 0);
  const yCounterRev = yEnrollments.filter(e => e.enrolledByAdmin).reduce((s, e) => s + (e.amountPaid || 0) / 100, 0);
  const lwEnrolled = allLeads.filter(l => isLeadProgramConversion(l) && dateIST(l.stageChangedAt || l.convertedAt || '') === lastWeek).length;
  const lwEnrollments = activeEnrollments.filter(e => dateIST(e.enrolledAt) === lastWeek);
  const lwRevenue = lwEnrollments.reduce((s, e) => s + (e.amountPaid || 0) / 100, 0);

  const followUpsDue = allLeads.filter(l => l.nextFollowUpAt && dateIST(l.nextFollowUpAt) === today && !l.convertedAt && l.stage !== 'lost').length;
  const overdueFollowUps = allLeads.filter(l => l.nextFollowUpAt && dateIST(l.nextFollowUpAt) < today && !l.convertedAt && l.stage !== 'lost').length;
  const abandonedCheckouts = allLeads.filter(l => l.tags?.includes('payment:pending') && !l.convertedAt && l.stage !== 'lost').length;

  // Build structured alerts
  const alerts: DailyBriefingAlert[] = [];

  // 1. No new leads yesterday
  if (yLeads.length === 0) {
    alerts.push({ type: 'warning', message: 'No new leads yesterday' });
  }

  // 2. No enrollments this week
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Sunday
  const weekStartIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(weekStart);
  const weekEnrollments = activeEnrollments.filter(e => dateIST(e.enrolledAt) >= weekStartIST);
  if (weekEnrollments.length === 0) {
    alerts.push({ type: 'warning', message: 'No enrollments this week yet' });
  }

  // 3. Stale leads: non-terminal leads with stageChangedAt > 7 days ago
  const fourteenDaysAgo = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() - 7 * 86400000));
  const briefingTerminalStages = new Set(['enrolled', 'purchased', 'repeat', 'lost']);
  const staleLeads = allLeads.filter(l =>
    l.stageChangedAt &&
    !briefingTerminalStages.has(l.stage) &&
    !l.convertedAt &&
    dateIST(l.stageChangedAt) < fourteenDaysAgo
  ).length;
  if (staleLeads > 0) {
    alerts.push({ type: 'warning', message: `${staleLeads} lead${staleLeads === 1 ? '' : 's'} haven't progressed in 7+ days` });
  }

  // 4. Overdue follow-ups
  if (overdueFollowUps > 0) {
    alerts.push({ type: 'warning', message: `${overdueFollowUps} overdue follow-up${overdueFollowUps === 1 ? '' : 's'}` });
  }

  // 5. Enrollments yesterday (success)
  if (yEnrollments.length > 0) {
    alerts.push({ type: 'success', message: `${yEnrollments.length} enrollment${yEnrollments.length === 1 ? '' : 's'} yesterday!` });
  }

  // allClear: no alerts at all, or only success alerts
  const allClear = alerts.length === 0 || alerts.every(a => a.type === 'success');

  return {
    yesterday: {
      newLeads: yLeads.length, enquiries: yEnquiries, enrolled: yEnrolled,
      enrolledNames: yEnrollments.map(e => {
        const lead = allLeads.find(l => l.email === e.userEmail);
        return lead ? `${lead.firstName || ''} ${lead.lastName || ''}`.trim() || e.userEmail : e.userEmail;
      }),
      revenue: yRevenue, counterRevenue: yCounterRev,
      vsLastWeek: { newLeads: lwLeads.length, enrolled: lwEnrolled, revenue: lwRevenue },
    },
    today: { followUpsDue, overdueFollowUps, abandonedCheckouts },
    alerts,
    allClear,
  };
}

export function computeSimpleFunnel(leads: Lead[]): SimpleFunnelData {
  const funnelLeads = leads.filter(l =>
    l.pipeline === 'program' && !EXCLUDED_PROGRAM_ANALYTICS_SOURCES.has(l.source)
  );
  const directEnrollments = leads.filter(l => l.source === 'counter-enrollment').length;

  const newLeads = funnelLeads.length;
  const contacted = funnelLeads.filter(l => (STAGE_PROGRESS[l.stage] ?? 0) >= 2 || l.convertedAt).length;
  const qualified = funnelLeads.filter(l => (STAGE_PROGRESS[l.stage] ?? 0) >= 3 || l.convertedAt).length;
  const consultation = funnelLeads.filter(l => (STAGE_PROGRESS[l.stage] ?? 0) >= 4 || l.convertedAt).length;
  const enrolled = funnelLeads.filter(l => (STAGE_PROGRESS[l.stage] ?? 0) >= 5 || l.convertedAt).length;

  const stages = [
    { label: 'New', count: newLeads, conversionFromPrev: 100 },
    { label: 'Contacted', count: contacted, conversionFromPrev: newLeads > 0 ? Math.round(contacted / newLeads * 100) : 0 },
    { label: 'Qualified', count: qualified, conversionFromPrev: contacted > 0 ? Math.round(qualified / contacted * 100) : 0 },
    { label: 'Consultation', count: consultation, conversionFromPrev: qualified > 0 ? Math.round(consultation / qualified * 100) : 0 },
    { label: 'Enrolled', count: enrolled, conversionFromPrev: consultation > 0 ? Math.round(enrolled / consultation * 100) : 0 },
  ];

  let biggestDropoff: SimpleFunnelData['biggestDropoff'] = null;
  let maxDrop = 0;
  for (let i = 1; i < stages.length; i++) {
    const drop = stages[i - 1].count > 0 ? Math.round((1 - stages[i].count / stages[i - 1].count) * 100) : 0;
    if (drop > maxDrop) { maxDrop = drop; biggestDropoff = { from: stages[i - 1].label, to: stages[i].label, dropPercent: drop }; }
  }

  const lostLeads = funnelLeads.filter(l => l.stage === 'lost' && l.lostReason);
  const rc: Record<string, number> = {};
  lostLeads.forEach(l => { rc[l.lostReason!] = (rc[l.lostReason!] || 0) + 1; });
  const top = Object.entries(rc).sort((a, b) => b[1] - a[1])[0];

  return { stages, biggestDropoff, topLostReason: top ? { reason: top[0], count: top[1] } : null, directEnrollments };
}

export function computeWinRate(leads: Lead[]): { rate: number; enrolled: number; lost: number; total: number } {
  const pl = leads.filter(l => l.pipeline === 'program' && !EXCLUDED_PROGRAM_ANALYTICS_SOURCES.has(l.source));
  const enrolled = pl.filter(l => (STAGE_PROGRESS[l.stage] ?? 0) >= 5 || l.convertedAt).length;
  const lost = pl.filter(l => l.stage === 'lost').length;
  const total = pl.length;
  return { rate: total > 0 ? enrolled / total : 0, enrolled, lost, total };
}

export function computeRevenueBySource(
  leads: Lead[],
  enrollments: Array<{ userEmail: string; amountPaid: number; enrolledByAdmin?: boolean; status?: string; enrolledAt?: string }>,
  stripeTotal: number,
): RevenueBySourceData {
  const reportableLeads = leads.filter(isReportableProgramLead);
  const leadsByEmail = buildLeadLookup(reportableLeads);

  const sourceBreakdown = new Map<string, { label: string; leads: number; programEnrollments: number; revenue: number }>();
  const utmSourceBreakdown = new Map<string, { label: string; leads: number; programEnrollments: number; revenue: number }>();
  const utmCampaignBreakdown = new Map<string, { label: string; leads: number; programEnrollments: number; revenue: number }>();
  const workshopBreakdown = new Map<string, { label: string; leads: number; programEnrollments: number; revenue: number }>();

  for (const lead of reportableLeads) {
    const sourceBucket = getSourceBreakdownBucket(lead);
    const utmSourceBucket = getUtmSourceBucket(lead);
    const utmCampaignBucket = getUtmCampaignBucket(lead);
    const workshopBucket = getWorkshopBreakdownBucket(lead);

    addBreakdownRow(sourceBreakdown, sourceBucket.key, sourceBucket.label, { leads: 1 });
    addBreakdownRow(utmSourceBreakdown, utmSourceBucket.key, utmSourceBucket.label, { leads: 1 });
    addBreakdownRow(utmCampaignBreakdown, utmCampaignBucket.key, utmCampaignBucket.label, { leads: 1 });
    if (workshopBucket) {
      addBreakdownRow(workshopBreakdown, workshopBucket.key, workshopBucket.label, { leads: 1 });
    }
  }

  const buckets: Record<string, { amount: number; count: number }> = {
    workshops: { amount: 0, count: 0 }, organic: { amount: 0, count: 0 },
    ads: { amount: 0, count: 0 }, email: { amount: 0, count: 0 },
    counter: { amount: 0, count: 0 }, unattributed: { amount: 0, count: 0 },
  };

  for (const e of enrollments.filter(e => e.status === 'active')) {
    const amt = (e.amountPaid || 0) / 100;
    if (amt <= 0) continue;
    if (e.enrolledByAdmin) {
      buckets.counter.amount += amt;
      buckets.counter.count++;
      addBreakdownRow(sourceBreakdown, 'counter-enrollment', 'Manual Enrollment', { programEnrollments: 1, revenue: amt });
      continue;
    }

    const email = normalizeEmail(e.userEmail);
    const lead = selectLeadForEnrollment(email ? leadsByEmail.get(email) : undefined, e.enrolledAt || '');

    const overviewBucket = getOverviewRevenueBucket(lead);
    buckets[overviewBucket.key].amount += amt;
    buckets[overviewBucket.key].count++;

    const sourceBucket = getSourceBreakdownBucket(lead);
    const utmSourceBucket = getUtmSourceBucket(lead);
    const utmCampaignBucket = getUtmCampaignBucket(lead);
    const workshopBucket = getWorkshopBreakdownBucket(lead);

    addBreakdownRow(sourceBreakdown, sourceBucket.key, sourceBucket.label, { programEnrollments: 1, revenue: amt });
    addBreakdownRow(utmSourceBreakdown, utmSourceBucket.key, utmSourceBucket.label, { programEnrollments: 1, revenue: amt });
    addBreakdownRow(utmCampaignBreakdown, utmCampaignBucket.key, utmCampaignBucket.label, { programEnrollments: 1, revenue: amt });
    if (workshopBucket) {
      addBreakdownRow(workshopBreakdown, workshopBucket.key, workshopBucket.label, { programEnrollments: 1, revenue: amt });
    }
  }

  const totalAttributed = Object.values(buckets).reduce((s, b) => s + b.amount, 0);
  const sources = [
    { label: 'Workshops', key: 'workshops', ...buckets.workshops },
    { label: 'Organic / Direct', key: 'organic', ...buckets.organic },
    { label: 'Ads / Social', key: 'ads', ...buckets.ads },
    { label: 'Email Campaigns', key: 'email', ...buckets.email },
    { label: 'Counter (In-person)', key: 'counter', ...buckets.counter },
    { label: 'Unattributed', key: 'unattributed', ...buckets.unattributed },
  ].filter(s => s.amount > 0 || s.count > 0);

  return {
    sources,
    totalAttributed,
    totalStripe: stripeTotal,
    coveragePercent: stripeTotal > 0 ? Math.round(totalAttributed / stripeTotal * 100) : 100,
    sourceBreakdown: finalizeBreakdown(sourceBreakdown),
    utmSourceBreakdown: finalizeBreakdown(utmSourceBreakdown),
    utmCampaignBreakdown: finalizeBreakdown(utmCampaignBreakdown),
    workshopBreakdown: finalizeBreakdown(workshopBreakdown),
  };
}

export function computePipelineForecast(
  allLeads: Lead[],
  enrollments: Array<{ userEmail: string; amountPaid: number; enrolledByAdmin?: boolean; status?: string; enrolledAt: string }>,
): PipelineForecastData {
  const hl = allLeads.filter(l => l.pipeline === 'program' && !EXCLUDED_PROGRAM_ANALYTICS_SOURCES.has(l.source));
  const historicalConverted = hl.filter(l => l.convertedAt);
  const activeLeads = hl.filter(l => l.stage !== 'enrolled' && l.stage !== 'lost' && !l.convertedAt);

  const paidEnrollments = enrollments.filter(e => !e.enrolledByAdmin && e.status === 'active' && e.amountPaid > 0);
  const avgValue = paidEnrollments.length > 0
    ? paidEnrollments.reduce((s, e) => s + (e.amountPaid || 0) / 100, 0) / paidEnrollments.length : 0;

  if (historicalConverted.length < 10) {
    return { totalForecast: 0, stageBreakdown: [], highestROIAction: null, hasEnoughData: false };
  }

  const forecastStages = [
    { stage: 'consulted', label: 'Consulted', stages: ['consultation-done', 'proposal-sent'], minProgress: 3 },
    { stage: 'engaged', label: 'Engaged', stages: ['contacted', 'qualified', 'consultation-scheduled'], minProgress: 2 },
    { stage: 'new', label: 'New', stages: ['new'], minProgress: 0 },
  ];

  const stageBreakdown = forecastStages.map(fs => {
    const count = activeLeads.filter(l => fs.stages.includes(l.stage)).length;
    const reached = hl.filter(l => (STAGE_PROGRESS[l.stage] ?? 0) >= fs.minProgress || l.convertedAt).length;
    const conv = reached > 0 ? Math.min(historicalConverted.length / reached, 0.8) : 0;
    return { stage: fs.stage, label: fs.label, leadCount: count, historicalConvRate: conv, avgValue, expectedRevenue: Math.round(count * conv * avgValue) };
  }).filter(s => s.leadCount > 0);

  const total = stageBreakdown.reduce((s, sb) => s + sb.expectedRevenue, 0);
  const roi = [...stageBreakdown].sort((a, b) => b.historicalConvRate - a.historicalConvRate)[0];

  return {
    totalForecast: total, stageBreakdown,
    highestROIAction: roi ? { stage: roi.stage, label: roi.label, valuePerConversion: Math.round(avgValue) } : null,
    hasEnoughData: true,
  };
}

export async function fetchWorkshopPerformance(
  leads: Lead[],
  startDate: string,
  endDate: string,
): Promise<WorkshopPerformanceData> {
  if (!db) return { workshops: [] };

  const workshopsRef = collection(db, 'workshops');
  const start = Timestamp.fromDate(new Date(startDate));
  const end = Timestamp.fromDate(new Date(endDate + 'T23:59:59.999Z'));
  const wQuery = query(workshopsRef, where('scheduledDate', '>=', start), where('scheduledDate', '<=', end));
  const wSnapshot = await getDocs(wQuery);
  if (wSnapshot.empty) return { workshops: [] };

  const regRef = collectionGroup(db, 'registrations');
  const enrollmentsRef = getCollectionRef(COLLECTIONS().programEnrollments);
  const [regSnap, enrollmentSnap] = await Promise.all([
    getDocs(regRef),
    enrollmentsRef
      ? getDocs(query(enrollmentsRef, orderBy('enrolledAt', 'desc')))
      : Promise.resolve(null),
  ]);

  const workshopDates = new Map<string, number>();
  wSnapshot.docs.forEach(wDoc => {
    const scheduled = wDoc.data().scheduledDate?.toDate?.();
    workshopDates.set(wDoc.id, scheduled ? scheduled.getTime() : 0);
  });

  const regsByWs = new Map<string, Array<{ leadId?: string; email: string; hearAboutUs?: string; workshopTime: number; status?: string }>>();
  const regsByEmail = new Map<string, Array<{ workshopId: string; workshopTime: number }>>();
  regSnap.docs.forEach(d => {
    const pid = d.ref.parent.parent?.id;
    if (!pid) return;
    if (!workshopDates.has(pid)) return;
    const data = d.data();
    if (!regsByWs.has(pid)) regsByWs.set(pid, []);
    const email = normalizeEmail(data.email as string | undefined) || '';
    const workshopTime = workshopDates.get(pid) || 0;
    regsByWs.get(pid)!.push({ leadId: data.leadId, email, hearAboutUs: data.hearAboutUs, workshopTime, status: data.status as string | undefined });
    if (email) {
      if (!regsByEmail.has(email)) regsByEmail.set(email, []);
      regsByEmail.get(email)!.push({ workshopId: pid, workshopTime });
    }
  });

  const emailToLead = new Map<string, Lead>();
  leads.forEach(l => { if (l.email) emailToLead.set(l.email.toLowerCase(), l); });

  const enrollmentsByEmail = new Map<string, Array<{ id: string; enrolledAtMs: number; amountPaid: number }>>();
  enrollmentSnap?.docs.forEach(d => {
    const data = d.data();
    if (data.status !== 'active') return;
    const email = normalizeEmail(data.userEmail as string | undefined);
    if (!email) return;
    if (!enrollmentsByEmail.has(email)) enrollmentsByEmail.set(email, []);
    enrollmentsByEmail.get(email)!.push({
      id: d.id,
      enrolledAtMs: new Date(toISOString(data.enrolledAt)).getTime(),
      amountPaid: ((data.amountPaid as number) || 0) / 100,
    });
  });
  enrollmentsByEmail.forEach(entries => entries.sort((a, b) => a.enrolledAtMs - b.enrolledAtMs));

  const attributedEnrollmentsByWorkshop = new Map<string, { enrolled: number; revenue: number }>();
  const attributedRegistrantEmails = new Map<string, Set<string>>();

  regsByEmail.forEach((registrations, email) => {
    const enrollments = enrollmentsByEmail.get(email) || [];
    if (enrollments.length === 0) return;

    const sortedRegistrations = [...registrations].sort((a, b) => a.workshopTime - b.workshopTime);
    const matchedWorkshopIds = new Set<string>();

    for (const enrollment of enrollments) {
      const candidates = sortedRegistrations.filter(reg =>
        reg.workshopTime > 0 &&
        reg.workshopTime <= enrollment.enrolledAtMs &&
        !matchedWorkshopIds.has(reg.workshopId),
      );
      if (candidates.length === 0) continue;

      const chosen = candidates[candidates.length - 1];
      matchedWorkshopIds.add(chosen.workshopId);
      const current = attributedEnrollmentsByWorkshop.get(chosen.workshopId) || { enrolled: 0, revenue: 0 };
      current.enrolled += 1;
      current.revenue += enrollment.amountPaid;
      attributedEnrollmentsByWorkshop.set(chosen.workshopId, current);
      if (!attributedRegistrantEmails.has(chosen.workshopId)) attributedRegistrantEmails.set(chosen.workshopId, new Set());
      attributedRegistrantEmails.get(chosen.workshopId)!.add(email);
    }
  });

  const results = wSnapshot.docs.map(wDoc => {
    const wd = wDoc.data();
    const regs = regsByWs.get(wDoc.id) || [];
    const wDate = wd.scheduledDate?.toDate?.()?.toISOString()?.split('T')[0] || '';
    const matchedRegistrantSet = new Set<string>();
    for (const r of regs) {
      const lead = r.leadId ? leads.find(l => l.id === r.leadId) : emailToLead.get(r.email);
      if (lead && r.email) matchedRegistrantSet.add(r.email);
    }

    const attributed = attributedEnrollmentsByWorkshop.get(wDoc.id) || { enrolled: 0, revenue: 0 };
    let enrolled = attributed.enrolled;
    let revenue = attributed.revenue;

    for (const r of regs) {
      if (!r.email) continue;
      if (attributedRegistrantEmails.get(wDoc.id)?.has(r.email)) continue;
      const lead = r.leadId ? leads.find(l => l.id === r.leadId) : emailToLead.get(r.email);
      if (!lead || !isLeadProgramConversion(lead) || !lead.convertedAt) continue;
      if (new Date(lead.convertedAt).getTime() >= r.workshopTime) {
        enrolled += 1;
      }
    }
    const sc: Record<string, number> = {};
    regs.forEach(r => { const s = r.hearAboutUs || 'App / Not specified'; sc[s] = (sc[s] || 0) + 1; });
    const sourceBreakdown = Object.entries(sc).sort((a, b) => b[1] - a[1]).map(([source, count]) => ({
      source, count, percent: regs.length > 0 ? Math.round(count / regs.length * 100) : 0,
    }));
    const attended = regs.filter(r => r.status === 'attended').length;
    return {
      id: wDoc.id, title: wd.title || 'Untitled', date: wDate,
      registrations: regs.length, attended, leadsCreated: matchedRegistrantSet.size, enrolled, revenue,
      convPercent: regs.length > 0 ? Math.round(enrolled / regs.length * 100) : 0, sourceBreakdown,
    };
  });

  return { workshops: results.sort((a, b) => b.date.localeCompare(a.date)) };
}

export interface WinRateBySourceData {
  sources: Array<{
    label: string;
    key: string;
    enrolled: number;
    lost: number;
    total: number;
    winRate: number;
  }>;
}

export function computeWinRateBySource(leads: Lead[]): WinRateBySourceData {
  const programLeads = leads.filter(l => l.pipeline === 'program' && l.source !== 'csv-import' && l.source !== 'manual');

  const buckets: Record<string, { label: string; enrolled: number; lost: number }> = {
    'workshop-subscription': { label: 'Workshop Subscriber', enrolled: 0, lost: 0 },
    'program-interest': { label: 'Showed Interest', enrolled: 0, lost: 0 },
    'health-condition': { label: 'Health Inquiry', enrolled: 0, lost: 0 },
    'contact-form': { label: 'Contacted Us', enrolled: 0, lost: 0 },
    'selfcare-assessment': { label: 'Took Assessment', enrolled: 0, lost: 0 },
    'counter-enrollment': { label: 'Manual Enrollment', enrolled: 0, lost: 0 },
    'other': { label: 'Other', enrolled: 0, lost: 0 },
  };

  for (const lead of programLeads) {
    const isEnrolled = (STAGE_PROGRESS[lead.stage] ?? 0) >= 5 || !!lead.convertedAt;
    const isLost = lead.stage === 'lost';
    if (!isEnrolled && !isLost) continue;

    const key = buckets[lead.source] ? lead.source : 'other';
    if (isEnrolled) buckets[key].enrolled++;
    else buckets[key].lost++;
  }

  const sources = Object.entries(buckets)
    .map(([key, b]) => {
      const total = b.enrolled + b.lost;
      return { label: b.label, key, enrolled: b.enrolled, lost: b.lost, total, winRate: total > 0 ? b.enrolled / total : 0 };
    })
    .filter(s => s.total > 0)
    .sort((a, b) => b.winRate - a.winRate);

  return { sources };
}

// ---------------------------------------------------------------------------
// Journey Tab — Summary, Source breakdown, Lead snapshot
// ---------------------------------------------------------------------------

export interface JourneySummaryData {
  leadsGenerated: number;
  prevLeadsGenerated: number;
  conversions: number;
  prevConversions: number;
  pipelineValue: number;
  medianDaysToConvert: number | null;
  visitors: number;
  visitorsEstimated: boolean;
}

export function computeJourneySummary(
  allLeads: Lead[],
  prevLeads: Lead[],
  enrollments: Array<{ amountPaid: number; enrolledByAdmin?: boolean; status?: string; enrolledAt: string }>,
  dailyStats: JourneyDailyStat[],
): JourneySummaryData {
  // Exclude csv-import and manual leads
  const organicFilter = (l: Lead) =>
    !EXCLUDED_PROGRAM_ANALYTICS_SOURCES.has(l.source);
  const leadsGenerated = allLeads.filter(organicFilter).length;
  const prevLeadsGenerated = prevLeads.filter(organicFilter).length;

  // Conversions
  const conversions = allLeads.filter(isLeadProgramConversion).length;
  const prevConversions = prevLeads.filter(isLeadProgramConversion).length;

  // Pipeline value — reuse forecast logic inline
  const pipelineLeads = allLeads.filter(l =>
    l.pipeline === 'program' && organicFilter(l) && l.stage !== 'enrolled' && l.stage !== 'lost' && !l.convertedAt
  );
  const paidEnrollments = enrollments.filter(e => !e.enrolledByAdmin && e.status === 'active' && e.amountPaid > 0);
  const avgValue = paidEnrollments.length > 0
    ? paidEnrollments.reduce((s, e) => s + (e.amountPaid || 0) / 100, 0) / paidEnrollments.length
    : 0;
  const pipelineValue = Math.round(pipelineLeads.length * avgValue * 0.3); // 30% weighted

  // Median days to convert
  const convertedLeads = allLeads.filter(l => l.pipeline === 'program' && !!l.convertedAt);
  let medianDaysToConvert: number | null = null;
  if (convertedLeads.length > 0) {
    const daysList = convertedLeads
      .map(l => {
        const created = new Date(l.createdAt).getTime();
        const converted = new Date(l.convertedAt!).getTime();
        return Math.max(0, Math.round((converted - created) / (1000 * 60 * 60 * 24)));
      })
      .sort((a, b) => a - b);
    const mid = Math.floor(daysList.length / 2);
    medianDaysToConvert = daysList.length % 2 === 0
      ? Math.round((daysList[mid - 1] + daysList[mid]) / 2)
      : daysList[mid];
  }

  // Visitors from dailyStats
  const visitors = dailyStats.reduce((s, d) => s + (d.uniqueSessions || 0), 0);
  const visitorsEstimated = visitors > 0;

  return {
    leadsGenerated, prevLeadsGenerated,
    conversions, prevConversions,
    pipelineValue,
    medianDaysToConvert,
    visitors, visitorsEstimated,
  };
}

export interface LeadsBySourceData {
  sources: Array<{ label: string; key: string; count: number; percent: number }>;
}

export function computeLeadsBySource(allLeads: Lead[]): LeadsBySourceData {
  const organicLeads = allLeads.filter(l =>
    !EXCLUDED_PROGRAM_ANALYTICS_SOURCES.has(l.source)
  );
  const total = organicLeads.length;

  const buckets: Record<string, { label: string; count: number }> = {};

  for (const lead of organicLeads) {
    const utmSrc = (lead.utmSource || '').toLowerCase();
    const utmMed = (lead.utmMedium || '').toLowerCase();
    let key: string;
    let label: string;

    if (lead.source === 'workshop-subscription') {
      key = 'workshops'; label = 'Workshops';
    } else if (utmMed === 'email') {
      key = 'email'; label = 'Email Campaigns';
    } else if (['facebook', 'instagram', 'google', 'meta', 'fb', 'ig'].some(s => utmSrc.includes(s))) {
      key = 'ads'; label = 'Ads / Social';
    } else if (lead.source === 'selfcare-assessment') {
      key = 'assessment'; label = 'Took Assessment';
    } else if (lead.source === 'callback-request') {
      key = 'callback'; label = 'Requested Callback';
    } else if (lead.source === 'contact-form') {
      key = 'contact'; label = 'Contacted Us';
    } else if (lead.source === 'health-condition') {
      key = 'health'; label = 'Health Inquiry';
    } else if (lead.source === 'program-interest') {
      key = 'program'; label = 'Showed Interest';
    } else {
      key = 'organic'; label = 'Organic / Direct';
    }

    if (!buckets[key]) buckets[key] = { label, count: 0 };
    buckets[key].count++;
  }

  const sources = Object.entries(buckets)
    .map(([key, b]) => ({
      label: b.label,
      key,
      count: b.count,
      percent: total > 0 ? Math.round((b.count / total) * 100) : 0,
    }))
    .filter(s => s.count > 0)
    .sort((a, b) => b.count - a.count);

  return { sources };
}

// ---------------------------------------------------------------------------
// Stage Duration Metrics
// ---------------------------------------------------------------------------

export interface StageDuration {
  stage: string;
  avgDays: number;
  currentCount: number;      // leads currently at this stage
  staleCount: number;        // leads at this stage > 7 days
  staleLeads: Array<{ id: string; firstName: string; lastName: string; email: string; daysInStage: number }>;
}

const STAGE_DURATION_ORDER: string[] = [
  'new', 'contacted', 'qualified', 'consultation-scheduled', 'consultation-done', 'proposal-sent',
];
const TERMINAL_STAGES = new Set(['enrolled', 'purchased', 'repeat', 'lost']);
const STALE_THRESHOLD_DAYS = 7;

export function computeStageDurations(leads: Lead[]): StageDuration[] {
  // Filter to program pipeline leads only (exclude csv-import, manual)
  const programLeads = leads.filter(l =>
    l.pipeline === 'program' && !EXCLUDED_PROGRAM_ANALYTICS_SOURCES.has(l.source),
  );

  const now = Date.now();
  const msPerDay = 86400000;

  const stageMap = new Map<string, { totalDays: number; count: number; staleLeads: StageDuration['staleLeads'] }>();

  for (const stage of STAGE_DURATION_ORDER) {
    stageMap.set(stage, { totalDays: 0, count: 0, staleLeads: [] });
  }

  for (const lead of programLeads) {
    const stage = lead.stage as string;
    if (TERMINAL_STAGES.has(stage)) continue;
    const bucket = stageMap.get(stage);
    if (!bucket) continue;

    const enteredAt = lead.stageChangedAt || lead.updatedAt || lead.createdAt;
    const enteredMs = new Date(enteredAt).getTime();
    if (isNaN(enteredMs)) continue;

    const days = Math.max(0, (now - enteredMs) / msPerDay);
    bucket.count++;
    bucket.totalDays += days;

    if (days > STALE_THRESHOLD_DAYS) {
      bucket.staleLeads.push({
        id: lead.id,
        firstName: lead.firstName,
        lastName: lead.lastName,
        email: lead.email,
        daysInStage: Math.round(days),
      });
    }
  }

  return STAGE_DURATION_ORDER
    .map(stage => {
      const bucket = stageMap.get(stage)!;
      return {
        stage,
        avgDays: bucket.count > 0 ? Math.round((bucket.totalDays / bucket.count) * 10) / 10 : 0,
        currentCount: bucket.count,
        staleCount: bucket.staleLeads.length,
        staleLeads: bucket.staleLeads.sort((a, b) => b.daysInStage - a.daysInStage),
      };
    });
}

export interface LeadSnapshotSignal {
  icon: string;
  text: string;
  severity: 'red' | 'amber' | 'blue';
}

export interface LeadSnapshot {
  stage: string;
  source: string;
  lastActive: string;
  interest: string | null;
  score: number;
  signals: LeadSnapshotSignal[];
  suggestedAction: { text: string; type: 'info' | 'warning' | 'success' } | null;
}

export function generateLeadSnapshot(lead: Lead, events: JourneyEvent[]): LeadSnapshot {
  // Stage label
  const stageLabels: Record<string, string> = {
    'new': 'New', 'contacted': 'Contacted', 'qualified': 'Qualified',
    'consultation-scheduled': 'Consultation Scheduled', 'consultation-done': 'Consultation Done',
    'proposal-sent': 'Proposal Sent', 'enrolled': 'Enrolled', 'lost': 'Lost',
    'cart-abandoned': 'Cart Abandoned', 'purchased': 'Purchased', 'repeat': 'Repeat',
  };
  const stage = stageLabels[lead.stage] || lead.stage;

  // Source label
  const sourceLabels: Record<string, string> = {
    'program-interest': 'Showed Interest', 'health-condition': 'Health Inquiry',
    'contact-form': 'Contacted Us', 'checkout': 'Started Purchase', 'subscription': 'Subscription',
    'program-enrollment': 'Purchased Online', 'selfcare-assessment': 'Took Assessment',
    'callback-request': 'Requested Callback', 'workshop-registration': 'Workshop Sign-up',
    'workshop-subscription': 'Workshop Subscriber',
    'csv-import': 'Imported', 'manual': 'Added Manually', 'counter-enrollment': 'Manual Enrollment',
    'cp-booking': 'Booked CP Session',
  };
  const source = sourceLabels[lead.source] || lead.source;

  // Last active
  const timestamps = [lead.updatedAt, lead.lastContactedAt, lead.stageChangedAt].filter(Boolean) as string[];
  if (events.length > 0) timestamps.push(events[events.length - 1].timestamp);
  const latestTs = timestamps.sort().reverse()[0] || lead.createdAt;
  const lastActive = relativeTimeHelper(latestTs);

  // Interest
  const interest = lead.programInterest || lead.healthCondition || null;

  // Behavioral signals from events
  const signals: LeadSnapshotSignal[] = [];

  // 1. Abandoned checkout
  const checkoutEvents = events.filter(e => e.eventType === 'checkout_started');
  const enrolledEvents = events.filter(e => e.eventType === 'program_enrolled');
  if (checkoutEvents.length > 0 && enrolledEvents.length === 0) {
    const meta = checkoutEvents[checkoutEvents.length - 1].metadata as Record<string, unknown> | undefined;
    const total = (meta?.total ?? meta?.amount) as number | undefined;
    const amountStr = total ? ` ($${(total / 100).toFixed(0)})` : '';
    signals.push({ icon: 'alert-circle', text: `Abandoned checkout${amountStr}`, severity: 'red' });
  }

  // 2. Viewed pricing/enroll page multiple times
  const enrollPageViews = events.filter(e =>
    e.eventType === 'page_viewed' && e.pagePath && /\/programs\/[^/]+\/enroll/.test(e.pagePath)
  );
  if (enrollPageViews.length >= 3) {
    signals.push({ icon: 'bar-chart', text: `Viewed pricing ${enrollPageViews.length}x without enrolling`, severity: 'amber' });
  }

  // 3. Multiple workshop registrations without conversion
  const workshopRegs = events.filter(e => e.eventType === 'workshop_registered');
  if (workshopRegs.length >= 2 && !lead.convertedAt) {
    signals.push({ icon: 'graduation-cap', text: `Attended ${workshopRegs.length} workshops`, severity: 'blue' });
  }

  // 4. No activity for 7+ days after first engagement
  if (events.length > 0 && !lead.convertedAt && lead.stage !== 'lost') {
    const lastEventTime = new Date(events[events.length - 1].timestamp).getTime();
    const daysSinceLastEvent = Math.floor((Date.now() - lastEventTime) / (1000 * 60 * 60 * 24));
    if (daysSinceLastEvent >= 7) {
      signals.push({ icon: 'clock', text: `No activity for ${daysSinceLastEvent} days`, severity: 'amber' });
    }
  }

  // 5. Multiple program pages viewed
  const programPageViews = events.filter(e =>
    e.eventType === 'page_viewed' && e.pagePath && /\/programs\/[^/]+$/.test(e.pagePath)
  );
  const uniquePrograms = new Set(programPageViews.map(e => e.pagePath));
  if (uniquePrograms.size >= 3) {
    signals.push({ icon: 'layers', text: `Exploring ${uniquePrograms.size} programs`, severity: 'blue' });
  }

  // Suggested action
  let suggestedAction: LeadSnapshot['suggestedAction'] = null;
  if (signals.some(s => s.text.includes('Abandoned checkout'))) {
    suggestedAction = { text: 'Call to recover abandoned checkout', type: 'warning' };
  } else if (signals.some(s => s.text.includes('No activity'))) {
    suggestedAction = { text: 'Re-engage with personalized follow-up', type: 'info' };
  } else if (signals.some(s => s.text.includes('Viewed pricing'))) {
    suggestedAction = { text: 'Address pricing concerns — offer consultation', type: 'info' };
  } else if (signals.some(s => s.text.includes('workshops'))) {
    suggestedAction = { text: 'Follow up on workshop interest — schedule consultation', type: 'success' };
  } else if (lead.stage === 'new' && !lead.lastContactedAt) {
    suggestedAction = { text: 'Schedule first contact', type: 'info' };
  } else if (lead.stage === 'consultation-done') {
    suggestedAction = { text: 'Send proposal to close the deal', type: 'success' };
  }

  return { stage, source, lastActive, interest, score: lead.score, signals, suggestedAction };
}

function relativeTimeHelper(d: string): string {
  if (!d) return 'Unknown';
  const time = new Date(d).getTime();
  if (isNaN(time)) return 'Unknown';
  const diff = Date.now() - time;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day === 1) return '1 day ago';
  if (day < 30) return `${day} days ago`;
  return `${Math.floor(day / 30)}mo ago`;
}

// ---------------------------------------------------------------------------
// Post-Enrollment Engagement Metrics (Cross-Repo Read)
// ---------------------------------------------------------------------------

export interface ProgramEngagement {
  programSlug: string;
  programName: string;
  totalEnrolled: number;
  activeCount: number;        // active in last 3 days
  completedCount: number;     // all program days completed
  avgDaysCompleted: number;
  avgStreak: number;
  avgWellnessPoints: number;
  retentionByWeek: number[];  // % still active in week 1, 2, 3... (up to 12)
  lastLoginDate: string;      // most recent lastActiveDate among enrolled users
}

export interface UserEngagement {
  odspId: string;              // the enrollment doc ID
  userId: string;
  name: string;
  email: string;
  programSlug: string;
  enrolledAt: string;
  daysCompleted: number;
  totalDays: number;           // e.g., 84 for 12-week program
  currentStreak: number;
  totalWellnessPoints: number;
  lastActiveDate: string;
  isActive: boolean;           // last activity within 3 days
}

/** Normalize phone number by stripping spaces, dashes, parentheses. */
function normalizePhone(phone?: string): string | undefined {
  if (!phone) return undefined;
  return phone.replace(/[\s\-\(\)]/g, '');
}

/** Three-day threshold in milliseconds. */
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

/** Default total program days (12 weeks * 7 days). */
const DEFAULT_TOTAL_DAYS = 84;

interface EngagementRaw {
  enrollmentId: string;
  userId: string;
  name: string;
  email: string;
  programSlug: string;
  enrolledAt: string;
  daysCompleted: number;
  totalDays: number;
  currentStreak: number;
  totalWellnessPoints: number;
  lastActiveDate: string;
  isActive: boolean;
  activityDates: string[];
}

/**
 * Attempt to find app user data for an enrollment and build raw engagement.
 * Queries `users` collection by phone or email, then reads engagement
 * sub-documents from `story_progress` and `leaderboard_story`.
 */
async function resolveEnrollmentEngagement(
  enrollment: { id: string; userEmail: string; programId: string; enrolledAt: string; userPhone?: string },
): Promise<EngagementRaw | null> {
  const normEmail = normalizeEmail(enrollment.userEmail);
  const normPhone = normalizePhone(enrollment.userPhone);

  // Try to find the app user by phone first (more unique), then email
  let userDocSnap: QueryDocumentSnapshot<DocumentData> | null = null;
  let userId = '';

  try {
    if (normPhone) {
      const phoneQuery = query(
        collection(db, 'users'),
        where('phone', '==', normPhone),
        limit(1),
      );
      const phoneSnap = await getDocs(phoneQuery);
      if (!phoneSnap.empty) {
        userDocSnap = phoneSnap.docs[0];
        userId = userDocSnap.id;
      }
    }

    if (!userDocSnap && normEmail) {
      const emailQuery = query(
        collection(db, 'users'),
        where('email', '==', normEmail),
        limit(1),
      );
      const emailSnap = await getDocs(emailQuery);
      if (!emailSnap.empty) {
        userDocSnap = emailSnap.docs[0];
        userId = userDocSnap.id;
      }
    }
  } catch {
    // User lookup failed — return null gracefully
    return null;
  }

  if (!userDocSnap) return null;

  const userData = userDocSnap.data();
  const userName = userData.name || userData.displayName || '';

  // Read engagement data with fallback chain
  let completedDays: number[] = [];
  let streakDays = 0;
  let totalWellnessPoints = 0;
  let lastActiveDate = '';
  let activityDates: string[] = [];

  try {
    // Primary: story_progress subcollection
    const progressRef = doc(db, 'users', userId, 'story_progress', 'progress');
    const progressSnap = await getDoc(progressRef);
    if (progressSnap.exists()) {
      const pd = progressSnap.data();
      completedDays = Array.isArray(pd.completedDays) ? pd.completedDays : [];
      streakDays = pd.streakDays || 0;
      totalWellnessPoints = pd.totalWellnessPoints || 0;
      lastActiveDate = pd.lastActiveDate?.toDate?.()?.toISOString() || pd.lastActiveDate || '';
      activityDates = Array.isArray(pd.activityDates)
        ? pd.activityDates.map((d: unknown) => {
            if (typeof d === 'string') return d;
            if (d && typeof d === 'object' && 'toDate' in d && typeof (d as { toDate: () => Date }).toDate === 'function') {
              return (d as { toDate: () => Date }).toDate().toISOString();
            }
            return '';
          }).filter(Boolean)
        : [];
    } else {
      // Fallback: leaderboard_story collection
      const lbRef = doc(db, 'leaderboard_story', userId);
      const lbSnap = await getDoc(lbRef);
      if (lbSnap.exists()) {
        const lb = lbSnap.data();
        const dayCount = lb.daysCompleted || 0;
        completedDays = Array.from({ length: dayCount }, (_, i) => i + 1);
        streakDays = lb.streakDays || 0;
        totalWellnessPoints = lb.totalPoints || 0;
      }
    }

    // Fallback for lastActiveDate if still empty
    if (!lastActiveDate) {
      const lastLogin = userData.lastAppLogin?.toDate?.()?.toISOString() || userData.lastAppLogin || '';
      lastActiveDate = lastLogin;
    }
  } catch {
    // Engagement data read failed — return partial data
  }

  const isActive = lastActiveDate
    ? (Date.now() - new Date(lastActiveDate).getTime()) <= THREE_DAYS_MS
    : false;

  return {
    enrollmentId: enrollment.id,
    userId,
    name: userName,
    email: enrollment.userEmail,
    programSlug: enrollment.programId,
    enrolledAt: enrollment.enrolledAt,
    daysCompleted: completedDays.length,
    totalDays: DEFAULT_TOTAL_DAYS,
    currentStreak: streakDays,
    totalWellnessPoints,
    lastActiveDate,
    isActive,
    activityDates,
  };
}

/**
 * Compute per-program engagement metrics by reading app user data from
 * shared Firestore collections (`users`, `story_progress`, `leaderboard_story`).
 */
export async function computeProgramEngagement(
  enrollments: Array<{ id: string; userEmail: string; programId: string; amountPaid: number; status?: string; enrolledAt: string; userPhone?: string }>,
): Promise<ProgramEngagement[]> {
  // Filter to active enrollments only
  const active = enrollments.filter(e => e.status === 'active');
  if (active.length === 0) return [];

  // Resolve engagement data for each enrollment in parallel (batched to avoid overwhelming Firestore)
  const BATCH_SIZE = 20;
  const allEngagement: EngagementRaw[] = [];
  for (let i = 0; i < active.length; i += BATCH_SIZE) {
    const batch = active.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(batch.map(e => resolveEnrollmentEngagement(e)));
    for (const r of results) {
      if (r) allEngagement.push(r);
    }
  }

  if (allEngagement.length === 0) return [];

  // Group by program
  const byProgram = new Map<string, EngagementRaw[]>();
  for (const eng of allEngagement) {
    const existing = byProgram.get(eng.programSlug) || [];
    existing.push(eng);
    byProgram.set(eng.programSlug, existing);
  }

  const programEngagements: ProgramEngagement[] = [];

  for (const [slug, users] of byProgram) {
    const totalEnrolled = users.length;
    const activeCount = users.filter(u => u.isActive).length;
    const completedCount = users.filter(u => u.daysCompleted >= u.totalDays).length;
    const avgDaysCompleted = totalEnrolled > 0 ? Math.round(users.reduce((s, u) => s + u.daysCompleted, 0) / totalEnrolled) : 0;
    const avgStreak = totalEnrolled > 0 ? Math.round(users.reduce((s, u) => s + u.currentStreak, 0) / totalEnrolled * 10) / 10 : 0;
    const avgWellnessPoints = totalEnrolled > 0 ? Math.round(users.reduce((s, u) => s + u.totalWellnessPoints, 0) / totalEnrolled) : 0;

    // Retention by week: for each week (1..12), what % of users had activity during that week
    const retentionByWeek: number[] = [];
    for (let week = 0; week < 12; week++) {
      let activeInWeek = 0;
      for (const u of users) {
        const enrollDate = new Date(u.enrolledAt).getTime();
        const weekStart = enrollDate + week * 7 * 86400000;
        const weekEnd = weekStart + 7 * 86400000;

        // Check if the user was even enrolled long enough for this week
        if (Date.now() < weekStart) continue;

        const hadActivity = u.activityDates.some(d => {
          const t = new Date(d).getTime();
          return t >= weekStart && t < weekEnd;
        });

        // Also count daysCompleted as a proxy if activityDates is empty
        if (hadActivity || (u.activityDates.length === 0 && u.daysCompleted > week * 7)) {
          activeInWeek++;
        }
      }

      // Only include week if at least one user was enrolled long enough
      const eligibleUsers = users.filter(u => {
        const enrollDate = new Date(u.enrolledAt).getTime();
        return Date.now() >= enrollDate + week * 7 * 86400000;
      }).length;

      retentionByWeek.push(eligibleUsers > 0 ? Math.round(activeInWeek / eligibleUsers * 100) : 0);
    }

    // Most recent lastActiveDate across all users in this program
    const lastLoginDate = users.reduce((latest, u) => {
      if (!u.lastActiveDate) return latest;
      return !latest || u.lastActiveDate > latest ? u.lastActiveDate : latest;
    }, '' as string);

    // Try to derive a human-readable program name from the slug
    const programName = slug
      .replace(/-/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());

    programEngagements.push({
      programSlug: slug,
      programName,
      totalEnrolled,
      activeCount,
      completedCount,
      avgDaysCompleted,
      avgStreak,
      avgWellnessPoints,
      retentionByWeek,
      lastLoginDate,
    });
  }

  return programEngagements.sort((a, b) => b.totalEnrolled - a.totalEnrolled);
}

/**
 * Compute individual user engagement details, optionally filtered by program.
 */
export async function computeUserEngagement(
  enrollments: Array<{ id: string; userEmail: string; programId: string; status?: string; enrolledAt: string; userPhone?: string }>,
  programSlug?: string,
): Promise<UserEngagement[]> {
  let active = enrollments.filter(e => e.status === 'active');
  if (programSlug) {
    active = active.filter(e => e.programId === programSlug);
  }
  if (active.length === 0) return [];

  // Resolve engagement data in batches
  const BATCH_SIZE = 20;
  const results: UserEngagement[] = [];
  for (let i = 0; i < active.length; i += BATCH_SIZE) {
    const batch = active.slice(i, i + BATCH_SIZE);
    const resolved = await Promise.all(batch.map(e => resolveEnrollmentEngagement(e)));
    for (const r of resolved) {
      if (r) {
        results.push({
          odspId: r.enrollmentId,
          userId: r.userId,
          name: r.name,
          email: r.email,
          programSlug: r.programSlug,
          enrolledAt: r.enrolledAt,
          daysCompleted: r.daysCompleted,
          totalDays: r.totalDays,
          currentStreak: r.currentStreak,
          totalWellnessPoints: r.totalWellnessPoints,
          lastActiveDate: r.lastActiveDate,
          isActive: r.isActive,
        });
      }
    }
  }

  // Sort by most recently active first, then by enrollment date
  return results.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    const aDate = a.lastActiveDate ? new Date(a.lastActiveDate).getTime() : 0;
    const bDate = b.lastActiveDate ? new Date(b.lastActiveDate).getTime() : 0;
    return bDate - aDate;
  });
}

// ---------------------------------------------------------------------------
// Per-Program Page Analytics (Task 3.5)
// ---------------------------------------------------------------------------

export interface ProgramPageFunnel {
  programSlug: string;
  programName: string;
  pageViews: number;
  ctaClicks: number;
  checkoutStarts: number;
  enrollments: number;
  revenue: number;
}

/**
 * Build per-program page funnels by combining journey events with enrollment records.
 * Returns one ProgramPageFunnel per program found, sorted by pageViews descending.
 */
export async function computeProgramPageFunnels(
  startDate: Date,
  endDate: Date,
): Promise<ProgramPageFunnel[]> {
  const eventsRef = getCollectionRef(COLLECTIONS().journeyEvents);
  if (!eventsRef) return [];

  const startTs = Timestamp.fromDate(startDate);
  const endTs = Timestamp.fromDate(endDate);

  // Query journey events of relevant types within the date range
  const eventsSnap = await getDocs(
    query(
      eventsRef,
      where('eventType', 'in', ['page_viewed', 'cta_clicked', 'checkout_started']),
      where('timestamp', '>=', startTs),
      where('timestamp', '<=', endTs),
    ),
  );

  // Slug regex: extract slug from /programs/{slug}
  const programUrlRegex = /\/programs\/([^/?#]+)/;

  // Accumulate counts per slug
  const slugMap = new Map<string, { pageViews: number; ctaClicks: number; checkoutStarts: number }>();

  const ensureSlug = (slug: string) => {
    if (!slugMap.has(slug)) slugMap.set(slug, { pageViews: 0, ctaClicks: 0, checkoutStarts: 0 });
    return slugMap.get(slug)!;
  };

  for (const docSnap of eventsSnap.docs) {
    const data = docSnap.data();
    const eventType = data.eventType as string;
    const meta = data.metadata as Record<string, unknown> | undefined;

    if (eventType === 'page_viewed') {
      const pageUrl = (data.pageUrl as string) || (data.pagePath as string) || '';
      const match = programUrlRegex.exec(pageUrl);
      if (match) {
        ensureSlug(match[1]).pageViews += 1;
      }
    } else if (eventType === 'cta_clicked') {
      const slug = (meta?.programSlug as string) || '';
      if (slug) {
        ensureSlug(slug).ctaClicks += 1;
      }
    } else if (eventType === 'checkout_started') {
      const slug = (meta?.programSlug as string) || '';
      if (slug) {
        ensureSlug(slug).checkoutStarts += 1;
      }
    }
  }

  // If no events matched any programs, return early
  if (slugMap.size === 0) return [];

  // Query enrollments in the date range
  const enrollmentsRef = getCollectionRef(COLLECTIONS().programEnrollments);
  const enrollmentsByProgram = new Map<string, { count: number; revenue: number }>();

  if (enrollmentsRef) {
    const enrollSnap = await getDocs(
      query(
        enrollmentsRef,
        where('status', '==', 'active'),
        where('enrolledAt', '>=', startTs),
        where('enrolledAt', '<=', endTs),
      ),
    );

    for (const eDoc of enrollSnap.docs) {
      const eData = eDoc.data();
      const programId = (eData.programId as string) || (eData.programSlug as string) || '';
      if (!programId) continue;
      const current = enrollmentsByProgram.get(programId) || { count: 0, revenue: 0 };
      current.count += 1;
      current.revenue += ((eData.amountPaid as number) || 0) / 100;
      enrollmentsByProgram.set(programId, current);
    }
  }

  // Look up program names from the programs collection
  const programsRef = getCollectionRef(COLLECTIONS().programs);
  const slugToName = new Map<string, string>();
  if (programsRef) {
    const progSnap = await getDocs(programsRef);
    for (const pDoc of progSnap.docs) {
      const pData = pDoc.data();
      const slug = (pData.slug as string) || '';
      const name = (pData.title as string) || (pData.name as string) || '';
      if (slug) slugToName.set(slug, name);
      // Also map by doc ID in case enrollments reference programId = doc ID
      if (name) slugToName.set(pDoc.id, name);
    }
  }

  // Build funnels
  const results: ProgramPageFunnel[] = [];
  for (const [slug, counts] of slugMap) {
    const enrollmentData = enrollmentsByProgram.get(slug) || { count: 0, revenue: 0 };
    results.push({
      programSlug: slug,
      programName: slugToName.get(slug) || slug,
      pageViews: counts.pageViews,
      ctaClicks: counts.ctaClicks,
      checkoutStarts: counts.checkoutStarts,
      enrollments: enrollmentData.count,
      revenue: enrollmentData.revenue,
    });
  }

  // Also add programs that have enrollments but no page events
  for (const [programId, enrollData] of enrollmentsByProgram) {
    if (!slugMap.has(programId)) {
      results.push({
        programSlug: programId,
        programName: slugToName.get(programId) || programId,
        pageViews: 0,
        ctaClicks: 0,
        checkoutStarts: 0,
        enrollments: enrollData.count,
        revenue: enrollData.revenue,
      });
    }
  }

  return results.sort((a, b) => b.pageViews - a.pageViews);
}

// ---------------------------------------------------------------------------
// CP Revenue Attribution (Task 3.6)
// ---------------------------------------------------------------------------

export interface CPRevenueRow {
  cpName: string;
  cpAssociateId: string | null;
  clientCount: number;
  enrollmentCount: number;
  revenue: number;
}

/**
 * Compute revenue attribution by Care Partner (cpAssociateId).
 * Groups enrollments by CP, counts unique clients, enrollment count, and total revenue.
 * Enrollments without a cpAssociateId are grouped under "Direct".
 */
export function computeCPRevenue(
  enrollments: Array<{ userEmail: string; amountPaid: number; status?: string; cpAssociateId?: string; enrolledByAdmin?: boolean }>,
): CPRevenueRow[] {
  // Filter to active enrollments only
  const active = enrollments.filter(e => e.status === 'active');

  // Group by cpAssociateId (null/undefined = "Direct")
  const groups = new Map<string | null, { emails: Set<string>; enrollmentCount: number; revenue: number }>();

  for (const e of active) {
    const cpId = e.cpAssociateId || null;
    if (!groups.has(cpId)) {
      groups.set(cpId, { emails: new Set(), enrollmentCount: 0, revenue: 0 });
    }
    const group = groups.get(cpId)!;
    const email = e.userEmail?.toLowerCase()?.trim();
    if (email) group.emails.add(email);
    group.enrollmentCount += 1;
    group.revenue += (e.amountPaid || 0) / 100;
  }

  // Build result rows
  const rows: CPRevenueRow[] = [];
  for (const [cpId, group] of groups) {
    rows.push({
      cpName: cpId || 'Direct',
      cpAssociateId: cpId,
      clientCount: group.emails.size,
      enrollmentCount: group.enrollmentCount,
      revenue: group.revenue,
    });
  }

  return rows.sort((a, b) => b.revenue - a.revenue);
}
