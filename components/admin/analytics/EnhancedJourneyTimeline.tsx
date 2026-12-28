/**
 * Enhanced Journey Timeline — full-height slide-over showing detailed
 * event timeline for a session or lead. Adds content context,
 * time-on-page, scroll depth, and conversion highlights over the
 * base LeadJourneyTimeline patterns.
 */
import { useState, useEffect } from 'react';
import type { ElementType } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Globe, Monitor, Smartphone, Tablet, ArrowRightLeft,
  Mail, MailOpen, MailX, MousePointerClick, Eye, FileText,
  ShoppingCart, CreditCard, Package, GraduationCap, Calendar,
  LogIn, Link as LinkIcon, Activity, ScrollText, ExternalLink,
  Loader2, Clock, ChevronDown,
  Phone, MessageSquare, MessageCircle, ArrowRight, UserCheck, Tag, CalendarCheck, Info,
} from 'lucide-react';
import type { JourneyEvent } from '@/types/journeyEvent';
import { computeJourneyCoverage } from '@/services/firestoreJourneyAnalytics';
import type { LeadSnapshot } from '@/services/firestoreJourneyAnalytics';
import { hearAboutUsLabel } from '@/constants/hearAboutUs';

interface SessionContext {
  hadWorkshop: boolean;
  workshopTitle?: string;
  hearAboutUs?: string;
  hadStorePurchase: boolean;
  hadAbandonBeforeConversion: boolean;
  returnedAfterAbandon: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  // Session info
  sessionId: string;
  leadId?: string;
  leadName?: string;
  email?: string;
  deviceType?: string;
  utmSource?: string;
  landingPage?: string;
  dataQuality?: 'full_journey' | 'partial_crm';
  conversionContext?: SessionContext;
  // Data fetchers
  fetchLeadJourney: (leadId: string, maxEvents?: number) => Promise<JourneyEvent[]>;
  fetchSessionJourney: (sessionId: string, maxEvents?: number) => Promise<JourneyEvent[]>;
  leadSnapshot?: LeadSnapshot | null;
}

// --- Event styling ---

const EVENT_STYLES: Record<string, { icon: ElementType; colorClass: string; borderColor: string }> = {
  email_sent:              { icon: Mail,              colorClass: 'text-blue-500',   borderColor: 'border-blue-500' },
  email_opened:            { icon: MailOpen,          colorClass: 'text-green-500',  borderColor: 'border-green-500' },
  email_clicked:           { icon: MousePointerClick, colorClass: 'text-green-600',  borderColor: 'border-green-600' },
  email_bounced:           { icon: MailX,             colorClass: 'text-red-500',    borderColor: 'border-red-500' },
  email_unsubscribed:      { icon: MailX,             colorClass: 'text-red-400',    borderColor: 'border-red-400' },
  page_viewed:             { icon: Eye,               colorClass: 'text-slate-500',  borderColor: 'border-slate-500' },
  form_submitted:          { icon: FileText,          colorClass: 'text-purple-500', borderColor: 'border-purple-500' },
  cart_added:              { icon: ShoppingCart,       colorClass: 'text-amber-500',  borderColor: 'border-amber-500' },
  cart_removed:            { icon: ShoppingCart,       colorClass: 'text-amber-400',  borderColor: 'border-amber-400' },
  checkout_started:        { icon: CreditCard,        colorClass: 'text-blue-500',   borderColor: 'border-blue-500' },
  order_placed:            { icon: Package,           colorClass: 'text-green-600',  borderColor: 'border-green-600' },
  program_enrolled:        { icon: GraduationCap,     colorClass: 'text-green-500',  borderColor: 'border-green-500' },
  workshop_registered:     { icon: Calendar,          colorClass: 'text-purple-500', borderColor: 'border-purple-500' },
  user_signed_up:          { icon: LogIn,             colorClass: 'text-blue-500',   borderColor: 'border-blue-500' },
  user_logged_in:          { icon: LogIn,             colorClass: 'text-slate-500',  borderColor: 'border-slate-500' },
  session_started:         { icon: Globe,             colorClass: 'text-slate-500',  borderColor: 'border-slate-500' },
  identity_linked:         { icon: LinkIcon,          colorClass: 'text-blue-500',   borderColor: 'border-blue-500' },
  scroll_depth_reached:    { icon: ScrollText,        colorClass: 'text-slate-400',  borderColor: 'border-slate-400' },
  admin_session_flagged:   { icon: Activity,          colorClass: 'text-gray-400',   borderColor: 'border-gray-400' },
  app_login:               { icon: LogIn,             colorClass: 'text-slate-500',  borderColor: 'border-slate-500' },
  app_session_start:       { icon: Globe,             colorClass: 'text-slate-400',  borderColor: 'border-slate-400' },
  app_feature_used:        { icon: Activity,          colorClass: 'text-slate-500',  borderColor: 'border-slate-500' },
  program_enrollment_abandoned: { icon: Activity,     colorClass: 'text-red-400',    borderColor: 'border-red-400' },
  note_added:              { icon: FileText,          colorClass: 'text-amber-500',  borderColor: 'border-amber-500' },
  call_logged:             { icon: Phone,             colorClass: 'text-blue-500',   borderColor: 'border-blue-500' },
  sms_sent:                { icon: MessageSquare,     colorClass: 'text-green-500',  borderColor: 'border-green-500' },
  whatsapp_sent:           { icon: MessageCircle,     colorClass: 'text-green-600',  borderColor: 'border-green-600' },
  stage_changed:           { icon: ArrowRight,        colorClass: 'text-purple-500', borderColor: 'border-purple-500' },
  lead_assigned:           { icon: UserCheck,         colorClass: 'text-blue-400',   borderColor: 'border-blue-400' },
  tag_changed:             { icon: Tag,               colorClass: 'text-slate-500',  borderColor: 'border-slate-500' },
  booking_scheduled:       { icon: CalendarCheck,     colorClass: 'text-blue-500',   borderColor: 'border-blue-500' },
};

const DEFAULT_STYLE = { icon: Activity, colorClass: 'text-gray-400', borderColor: 'border-gray-400' };

const CONVERSION_EVENTS = new Set(['order_placed', 'program_enrolled', 'workshop_registered']);

function formatEventType(t: string): string {
  return t.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function relativeTime(d: string): string {
  if (!d) return '';
  const time = new Date(d).getTime();
  if (isNaN(time)) return '';
  const diff = Date.now() - time;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day === 1) return 'yesterday';
  if (day < 30) return `${day}d ago`;
  return `${Math.floor(day / 30)}mo ago`;
}

function absoluteTime(d: string): string {
  return new Date(d).toLocaleString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
    year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
  });
}

function timeOnPage(current: string, next?: string): string | null {
  if (!next) return null;
  const diffMs = new Date(next).getTime() - new Date(current).getTime();
  if (diffMs < 0 || diffMs > 30 * 60 * 1000) return null; // cap at 30min
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ${sec % 60}s`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

function DeviceIcon({ type }: { type?: string }) {
  switch (type) {
    case 'mobile': return <Smartphone className="w-3 h-3" />;
    case 'tablet': return <Tablet className="w-3 h-3" />;
    default: return <Monitor className="w-3 h-3" />;
  }
}

function getEventDetail(event: JourneyEvent): string | null {
  const meta = event.metadata as Record<string, unknown> | undefined;
  switch (event.eventType) {
    case 'page_viewed': {
      const contentTitle = meta?.contentTitle as string;
      if (contentTitle) return contentTitle;
      return event.pagePath || event.pageUrl || null;
    }
    case 'email_sent':
    case 'email_opened':
    case 'email_clicked':
    case 'email_bounced':
      return event.emailSubject ? `Subject: ${event.emailSubject}` : null;
    case 'order_placed': {
      const total = (meta?.orderTotal ?? meta?.total) as number | undefined;
      return total != null ? `Order total: $${Number(total).toFixed(2)}` : null;
    }
    case 'program_enrolled':
      return (meta?.programTitle as string) || null;
    case 'workshop_registered': {
      const title = meta?.workshopTitle as string;
      const via = meta?.hearAboutUs as string;
      if (title && via) return `${title} (via ${hearAboutUsLabel(via)})`;
      return title || null;
    }
    case 'cart_added':
    case 'cart_removed':
      return (meta?.productName as string) || null;
    case 'checkout_started': {
      const total = meta?.total as number | undefined;
      return total != null ? `Total: $${Number(total).toFixed(2)}` : null;
    }
    case 'scroll_depth_reached': {
      const page = event.pagePath || event.pageUrl;
      return page ? `${page} — Scrolled ${meta?.percent}%` : `Scrolled ${meta?.percent}%`;
    }
    case 'form_submitted': {
      const formName = meta?.formName as string;
      if (formName) return `Form: ${formName}`;
      const formId = meta?.formId as string;
      if (formId) return `Form: ${formId.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}`;
      return null;
    }
    case 'note_added':
      return (meta?.title as string) || null;
    case 'call_logged': {
      const dur = meta?.callDuration as string | number | undefined;
      const outcome = meta?.callOutcome as string | undefined;
      if (dur && outcome) return `${dur}min — ${outcome}`;
      if (outcome) return outcome;
      if (dur) return `${dur}min call`;
      return null;
    }
    case 'stage_changed': {
      const from = meta?.fromStage as string | undefined;
      const to = meta?.toStage as string | undefined;
      if (from && to) return `${from} → ${to}`;
      return null;
    }
    case 'sms_sent': {
      const body = meta?.smsBody as string | undefined;
      return body ? (body.length > 80 ? body.slice(0, 80) + '...' : body) : null;
    }
    case 'whatsapp_sent': {
      const body = meta?.whatsappBody as string | undefined;
      return body ? (body.length > 80 ? body.slice(0, 80) + '...' : body) : null;
    }
    case 'lead_assigned':
      return (meta?.title as string) || null;
    case 'tag_changed':
      return (meta?.title as string) || null;
    case 'booking_scheduled':
      return (meta?.timeSlot as string) || (meta?.title as string) || null;
    default:
      return null;
  }
}

function sourceBadgeClass(source: string): string {
  switch (source) {
    case 'website': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
    case 'email':   return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
    case 'app':     return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300';
    case 'crm':     return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
    default:        return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
  }
}

export default function EnhancedJourneyTimeline({
  isOpen, onClose,
  sessionId, leadId, leadName, email, deviceType, utmSource, landingPage,
  dataQuality, conversionContext,
  fetchLeadJourney, fetchSessionJourney, leadSnapshot,
}: Props) {
  const [events, setEvents] = useState<JourneyEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      setEvents([]);
      try {
        let result: JourneyEvent[];
        if (leadId) {
          result = await fetchLeadJourney(leadId, 100);
        } else {
          result = await fetchSessionJourney(sessionId, 100);
        }
        if (!cancelled) setEvents(result);
      } catch (err) {
        console.error('Error loading journey timeline:', err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [isOpen, sessionId, leadId]);

  // Sort events chronologically (oldest first for timeline)
  const sortedEvents = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  // Suppress noise events
  const SUPPRESSED_EVENTS = new Set(['scroll_depth_reached', 'admin_session_flagged', 'identity_linked']);
  const filteredEvents = sortedEvents.filter(e => !SUPPRESSED_EVENTS.has(e.eventType));

  // Group consecutive page_viewed events
  const groupedEvents: Array<{ type: 'single'; event: JourneyEvent } | { type: 'group'; events: JourneyEvent[]; label: string }> = [];
  let pageViewBuffer: JourneyEvent[] = [];

  const flushPageViews = () => {
    if (pageViewBuffer.length === 0) return;
    if (pageViewBuffer.length <= 2) {
      pageViewBuffer.forEach(e => groupedEvents.push({ type: 'single', event: e }));
    } else {
      groupedEvents.push({ type: 'group', events: [...pageViewBuffer], label: `Browsed ${pageViewBuffer.length} pages` });
    }
    pageViewBuffer = [];
  };

  for (const event of filteredEvents) {
    if (event.eventType === 'page_viewed') {
      pageViewBuffer.push(event);
    } else {
      flushPageViews();
      groupedEvents.push({ type: 'single', event });
    }
  }
  flushPageViews();

  // Compute coverage for banner
  const coverage = events.length > 0 ? computeJourneyCoverage(events) : null;

  // Index of first page_viewed event (landing page indicator)
  const firstPageViewIdx = filteredEvents.findIndex(e => e.eventType === 'page_viewed');

  // Find matching scroll depth events for page_viewed events
  const scrollMap = new Map<string, number>();
  for (const ev of sortedEvents) {
    if (ev.eventType === 'scroll_depth_reached' && ev.pagePath) {
      const pct = (ev.metadata as Record<string, unknown>)?.percent as number;
      const existing = scrollMap.get(ev.pagePath) || 0;
      if (pct > existing) scrollMap.set(ev.pagePath, pct);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-black/20 dark:bg-black/40 z-40"
            onClick={onClose}
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.25, 1, 0.5, 1] }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-[640px] z-50
              bg-white dark:bg-dark-bg border-l border-gray-200 dark:border-dark-border
              flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-dark-border">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                  {leadName || email || `Session ${sessionId.substring(0, 8)}`}
                </h3>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {deviceType && (
                    <span className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-gray-500">
                      <DeviceIcon type={deviceType} /> {deviceType}
                    </span>
                  )}
                  {utmSource && (
                    <span className="px-1.5 py-0.5 text-[9px] font-medium rounded
                      bg-gray-100 text-gray-500 dark:bg-dark-border dark:text-gray-400">
                      {utmSource}
                    </span>
                  )}
                  {landingPage && (
                    <span className="text-[10px] text-gray-400 dark:text-gray-500 break-all">
                      {landingPage.replace(/^https?:\/\/(www\.)?/, '')}
                    </span>
                  )}
                  {dataQuality === 'partial_crm' && (
                    <span className="px-1.5 py-0.5 text-[9px] font-medium rounded
                      bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                      Partial History
                    </span>
                  )}
                  {conversionContext?.hadWorkshop && (
                    <span className="px-1.5 py-0.5 text-[9px] font-medium rounded
                      bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                      {conversionContext.workshopTitle ? `Workshop: ${conversionContext.workshopTitle}` : 'Workshop User'}
                    </span>
                  )}
                  {conversionContext?.hearAboutUs && (
                    <span className="px-1.5 py-0.5 text-[9px] font-medium rounded
                      bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-300">
                      Heard via {hearAboutUsLabel(conversionContext.hearAboutUs)}
                    </span>
                  )}
                  {conversionContext?.hadStorePurchase && (
                    <span className="px-1.5 py-0.5 text-[9px] font-medium rounded
                      bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                      Store Buyer
                    </span>
                  )}
                  {conversionContext?.returnedAfterAbandon && (
                    <span className="px-1.5 py-0.5 text-[9px] font-medium rounded
                      bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
                      Abandoned → Returned
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-dark-border transition-colors flex-shrink-0"
              >
                <X className="w-4 h-4 text-gray-500 dark:text-gray-400" />
              </button>
            </div>

            {/* Timeline */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
                </div>
              ) : sortedEvents.length === 0 ? (
                <div className="text-center py-16 text-gray-400 dark:text-gray-500">
                  <Activity className="w-6 h-6 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No activity data available</p>
                  <p className="text-xs mt-1">No CRM activity, orders, emails, or tracked events found for this lead.</p>
                </div>
              ) : (
                <>
                {/* Data coverage banner */}
                {coverage && (
                  <div className="mb-4 px-3 py-2.5 rounded-lg bg-gray-50 dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border">
                    <div className="flex items-start gap-2">
                      <Info className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                      <div className="text-[11px] leading-relaxed">
                        <span className="text-gray-500 dark:text-gray-400">
                          Showing activity from:{' '}
                        </span>
                        <span className="text-gray-700 dark:text-gray-300 font-medium">
                          {coverage.sources.join(' · ')}
                        </span>
                        {!coverage.hasTrackedJourney && (
                          <p className="text-amber-600 dark:text-amber-400 mt-1">
                            Website/app tracking not yet linked for this lead
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                {/* Lead Snapshot Card */}
                {leadSnapshot && (
                  <div className="mb-5 p-4 rounded-xl bg-gray-50 dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border">
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm mb-3">
                      <div>
                        <span className="text-gray-400 dark:text-gray-500 text-xs">Stage</span>
                        <p className="font-medium text-gray-900 dark:text-white">{leadSnapshot.stage}</p>
                      </div>
                      <div>
                        <span className="text-gray-400 dark:text-gray-500 text-xs">Source</span>
                        <p className="font-medium text-gray-900 dark:text-white">{leadSnapshot.source}</p>
                      </div>
                      <div>
                        <span className="text-gray-400 dark:text-gray-500 text-xs">Last Active</span>
                        <p className="font-medium text-gray-900 dark:text-white">{leadSnapshot.lastActive}</p>
                      </div>
                      <div>
                        <span className="text-gray-400 dark:text-gray-500 text-xs">Score</span>
                        <p className="font-medium text-gray-900 dark:text-white">{leadSnapshot.score}</p>
                      </div>
                      {leadSnapshot.interest && (
                        <div className="col-span-2">
                          <span className="text-gray-400 dark:text-gray-500 text-xs">Interest</span>
                          <p className="font-medium text-gray-900 dark:text-white">{leadSnapshot.interest}</p>
                        </div>
                      )}
                    </div>

                    {/* Behavioral signals */}
                    {leadSnapshot.signals.length > 0 && (
                      <div className="space-y-1.5 mb-3">
                        {leadSnapshot.signals.map((sig, i) => (
                          <div key={i} className={`flex items-center gap-2 text-xs px-2 py-1 rounded ${
                            sig.severity === 'red' ? 'bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400' :
                            sig.severity === 'amber' ? 'bg-amber-50 dark:bg-amber-900/10 text-amber-600 dark:text-amber-400' :
                            'bg-blue-50 dark:bg-blue-900/10 text-blue-600 dark:text-blue-400'
                          }`}>
                            <span>{sig.severity === 'red' ? '\u{1F534}' : sig.severity === 'amber' ? '\u{1F4CA}' : '\u{1F393}'}</span>
                            <span>{sig.text}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Suggested action */}
                    {leadSnapshot.suggestedAction && (
                      <div className={`text-xs px-2.5 py-1.5 rounded-md mb-3 font-medium ${
                        leadSnapshot.suggestedAction.type === 'warning' ? 'bg-amber-100 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300' :
                        leadSnapshot.suggestedAction.type === 'success' ? 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300' :
                        'bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                      }`}>
                        Suggested: {leadSnapshot.suggestedAction.text}
                      </div>
                    )}

                    {/* Quick action buttons */}
                    {(email || leadId) && (
                      <div className="flex items-center gap-2">
                        {leadId && (
                          <a
                            href={`tel:${leadId}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md
                              bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border
                              text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
                          >
                            <Phone className="w-3 h-3" /> Call
                          </a>
                        )}
                        {email && (
                          <a
                            href={`mailto:${email}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md
                              bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border
                              text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
                          >
                            <Mail className="w-3 h-3" /> Email
                          </a>
                        )}
                        {email && (
                          <a
                            href={`https://wa.me/?text=Hi`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md
                              bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border
                              text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
                          >
                            <MessageCircle className="w-3 h-3" /> WhatsApp
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="relative pl-8">
                  {/* Vertical line */}
                  <div className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-gray-200 dark:bg-dark-border" />

                  {groupedEvents.map((item, gIdx) => {
                    if (item.type === 'group') {
                      const isExpanded = expandedGroups.has(gIdx);
                      const firstEvent = item.events[0];
                      return (
                        <div key={`group-${gIdx}`} className="relative mb-5">
                          <div className="absolute left-0 w-8 h-8 rounded-full flex items-center justify-center
                            bg-white dark:bg-dark-bgSecondary border-2 border-slate-400 z-10">
                            <Eye className="w-4 h-4 text-slate-400" />
                          </div>
                          <div className="ml-11">
                            <button
                              onClick={() => setExpandedGroups(prev => {
                                const next = new Set(prev);
                                if (next.has(gIdx)) next.delete(gIdx); else next.add(gIdx);
                                return next;
                              })}
                              className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
                            >
                              <span>{item.label}</span>
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                              <span className="text-xs text-gray-400 dark:text-gray-500" title={absoluteTime(firstEvent.timestamp)}>
                                {relativeTime(firstEvent.timestamp)}
                              </span>
                            </button>
                            {isExpanded && (
                              <div className="mt-2 space-y-1 pl-2 border-l-2 border-gray-200 dark:border-dark-border">
                                {item.events.map(ev => {
                                  const detail = getEventDetail(ev);
                                  return (
                                    <div key={ev.id} className="py-1 pl-3 text-xs text-gray-600 dark:text-gray-400">
                                      <span className="text-gray-900 dark:text-white">{detail || ev.pagePath || ev.pageUrl || 'Unknown page'}</span>
                                      <span className="ml-2 text-gray-400 dark:text-gray-500">{relativeTime(ev.timestamp)}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }

                    // Single event — same as existing rendering
                    const event = item.event;
                    const style = EVENT_STYLES[event.eventType] || DEFAULT_STYLE;
                    const Icon = style.icon;
                    const detail = getEventDetail(event);
                    const isConversion = CONVERSION_EVENTS.has(event.eventType);

                    // Time-on-page: find next event in filteredEvents for timing
                    const filteredIdx = filteredEvents.indexOf(event);
                    const nextEvent = filteredIdx >= 0 && filteredIdx < filteredEvents.length - 1 ? filteredEvents[filteredIdx + 1] : undefined;
                    const top = event.eventType === 'page_viewed'
                      ? timeOnPage(event.timestamp, nextEvent?.timestamp)
                      : null;

                    // Scroll depth for this page
                    const scrollPct = event.eventType === 'page_viewed' && event.pagePath
                      ? scrollMap.get(event.pagePath)
                      : undefined;

                    // Gap separator — compare with previous item's last event
                    let gapDays: number | null = null;
                    if (gIdx > 0) {
                      const prevItem = groupedEvents[gIdx - 1];
                      const prevEvent = prevItem.type === 'group' ? prevItem.events[prevItem.events.length - 1] : prevItem.event;
                      const prevTime = new Date(prevEvent.timestamp).getTime();
                      const currTime = new Date(event.timestamp).getTime();
                      const diffHours = (currTime - prevTime) / (1000 * 60 * 60);
                      if (diffHours >= 24) gapDays = Math.round(diffHours / 24);
                    }

                    // Platform switch
                    let platformSwitch: { from: string; to: string } | null = null;
                    if (gIdx > 0) {
                      const prevItem = groupedEvents[gIdx - 1];
                      const prev = prevItem.type === 'group' ? prevItem.events[prevItem.events.length - 1] : prevItem.event;
                      const currIsApp = event.source === 'app';
                      const prevIsApp = prev.source === 'app';
                      if (currIsApp !== prevIsApp || (event.source === prev.source && event.deviceType !== prev.deviceType)) {
                        const fromLabel = prevIsApp ? 'Mobile App' : (prev.deviceType || 'Desktop');
                        const toLabel = currIsApp ? 'Mobile App' : (event.deviceType || 'Desktop');
                        platformSwitch = { from: fromLabel, to: toLabel };
                      }
                    }

                    // Check if this is the first page_viewed in the filtered list
                    const isLandingPage = event.eventType === 'page_viewed' && filteredIdx === firstPageViewIdx;

                    return (
                      <div key={event.id}>
                        {/* Gap separator */}
                        {gapDays != null && (
                          <div className="relative flex items-center my-4">
                            <div className="absolute left-[7px] w-[17px] border-t border-dashed border-gray-300 dark:border-dark-border" />
                            <span className="ml-11 text-xs text-gray-400 dark:text-gray-500 italic">
                              {gapDays} {gapDays === 1 ? 'day' : 'days'} later
                            </span>
                          </div>
                        )}

                        {/* Platform switch */}
                        {platformSwitch && (
                          <div className="relative flex items-center my-3">
                            <div className="absolute left-[7px] w-[17px] border-t border-dashed border-purple-300 dark:border-purple-700" />
                            <div className="ml-11 flex items-center gap-1.5">
                              <ArrowRightLeft className="w-3 h-3 text-purple-400" />
                              <span className="text-[11px] text-purple-500 dark:text-purple-400 italic">
                                Switched from {platformSwitch.from} to {platformSwitch.to}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Event */}
                        <div className={`relative flex items-start gap-3 mb-5 ${isConversion ? 'p-3 -ml-3 rounded-lg bg-green-50/50 dark:bg-green-900/10 border border-green-200/50 dark:border-green-800/30' : ''}`}>
                          <div className={`absolute ${isConversion ? 'left-3' : 'left-0'} w-8 h-8 rounded-full flex items-center justify-center
                            bg-white dark:bg-dark-bgSecondary border-2 ${style.borderColor} z-10`}>
                            <Icon className={`w-4 h-4 ${style.colorClass}`} />
                          </div>

                          <div className={`${isConversion ? 'ml-14' : 'ml-11'} flex-1 min-w-0`}>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium text-gray-900 dark:text-white">
                                {formatEventType(event.eventType)}
                              </span>
                              <span className="text-xs text-gray-400 dark:text-gray-500" title={absoluteTime(event.timestamp)}>
                                {relativeTime(event.timestamp)}
                              </span>
                              {isLandingPage && (
                                <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300">
                                  Landing
                                </span>
                              )}
                            </div>

                            {detail && (
                              <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5 truncate">
                                {detail}
                              </p>
                            )}

                            {/* Time-on-page + scroll depth */}
                            {(top || scrollPct != null) && (
                              <div className="flex items-center gap-3 mt-1">
                                {top && (
                                  <span className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-gray-500">
                                    <Clock className="w-3 h-3" /> {top}
                                  </span>
                                )}
                                {scrollPct != null && (
                                  <span className={`text-[10px] font-medium ${scrollPct >= 100 ? 'text-green-500' : scrollPct >= 50 ? 'text-amber-500' : 'text-gray-400'}`}>
                                    Scrolled {scrollPct}%
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Conversion amount highlight */}
                            {isConversion && (
                              <div className="mt-1.5">
                                {(() => {
                                  const meta = event.metadata as Record<string, unknown> | undefined;
                                  const total = (meta?.orderTotal ?? meta?.total ?? meta?.amountPaid) as number | undefined;
                                  if (total != null && total > 0) {
                                    return (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md
                                        bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300
                                        text-xs font-semibold font-mono tabular-nums">
                                        ${Number(total).toFixed(2)}
                                      </span>
                                    );
                                  }
                                  return null;
                                })()}
                              </div>
                            )}

                            {/* Source + UTM badges */}
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              {event.source && (
                                <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${sourceBadgeClass(event.source)}`}>
                                  {event.source}
                                </span>
                              )}
                              {event.utmSource && (
                                <span className="px-1.5 py-0.5 text-[10px] rounded bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                                  {event.utmSource}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
