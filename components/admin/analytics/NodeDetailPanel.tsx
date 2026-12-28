/**
 * NodeDetailPanel — right-side slide-over showing sessions at a selected flow node.
 * Shows identified leads with names and anonymous sessions with device/landing info.
 * Paginated via getSessionsAtNode() with "Load more".
 */
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, User, Monitor, Smartphone, Tablet, Globe,
  ChevronRight, Loader2,
} from 'lucide-react';
import type { FlowNodeStats } from '@/types/journeyEvent';
import type { Lead } from '@/types/lead';
import { hearAboutUsLabel } from '@/constants/hearAboutUs';

interface SessionContext {
  hadWorkshop: boolean;
  workshopTitle?: string;
  hearAboutUs?: string;
  hadStorePurchase: boolean;
  hadAbandonBeforeConversion: boolean;
  returnedAfterAbandon: boolean;
}

export interface SessionAtNode {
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
  dataQuality?: 'full_journey' | 'partial_crm';
  context?: SessionContext;
}

interface ConvertedSummary {
  fullJourneyCount: number;
  crmOnlyPaidCount: number;
  totalPaidProgramCount: number;
}

interface SessionsPage {
  sessions: SessionAtNode[];
  hasMore: boolean;
  nextCursor?: string;
  summary?: ConvertedSummary;
}

interface Props {
  nodeId: string;
  nodeLabel: string;
  nodeStats: FlowNodeStats | null;
  isOpen: boolean;
  onClose: () => void;
  onSelectSession: (session: SessionAtNode) => void;
  fetchSessions: (nodeId: string, startDate: string, endDate: string, cursor?: string, pageSize?: number) => Promise<SessionsPage>;
  startDate: string;
  endDate: string;
  leads?: Lead[];
}

const NODE_LABELS: Record<string, string> = {
  landing: 'Landing',
  content_program: 'Program Pages',
  content_store: 'Store Pages',
  content_health: 'Health Pages',
  content_workshop: 'Workshop Pages',
  content_other: 'Other Pages',
  intent_enroll: 'Enrollment Intent',
  intent_cart: 'Add to Cart',
  intent_workshop_reg: 'Workshop Registration',
  checkout: 'Checkout',
  converted: 'Converted',
  abandoned: 'Abandoned',
};

function DeviceIcon({ type }: { type?: string }) {
  switch (type) {
    case 'mobile': return <Smartphone className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />;
    case 'tablet': return <Tablet className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />;
    default: return <Monitor className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />;
  }
}

function formatPath(url?: string): string {
  if (!url) return '/';
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

function ContextBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-gray-100 dark:bg-dark-border text-[9px] font-medium text-gray-600 dark:text-gray-300">
      {label}
    </span>
  );
}

function SessionContextBadges({ session }: { session: SessionAtNode }) {
  const ctx = session.context;
  if (!ctx && session.dataQuality !== 'partial_crm') return null;
  return (
    <div className="flex flex-wrap items-center gap-1 mt-1">
      {session.dataQuality === 'partial_crm' && <ContextBadge label="Partial History" />}
      {ctx?.hadWorkshop && <ContextBadge label={ctx.workshopTitle ? `Workshop: ${ctx.workshopTitle}` : 'Workshop'} />}
      {ctx?.hearAboutUs && <ContextBadge label={`Heard via: ${hearAboutUsLabel(ctx.hearAboutUs)}`} />}
      {ctx?.hadStorePurchase && <ContextBadge label="Store Buyer" />}
      {ctx?.returnedAfterAbandon && <ContextBadge label="Abandoned → Returned" />}
      {ctx?.hadAbandonBeforeConversion && !ctx.returnedAfterAbandon && <ContextBadge label="Past Abandonment" />}
    </div>
  );
}

export default function NodeDetailPanel({
  nodeId,
  nodeLabel,
  nodeStats,
  isOpen,
  onClose,
  onSelectSession,
  fetchSessions,
  startDate,
  endDate,
  leads,
}: Props) {
  const [sessions, setSessions] = useState<SessionAtNode[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<string | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [convertedSummary, setConvertedSummary] = useState<ConvertedSummary | undefined>();

  const loadSessions = useCallback(async (isInitial: boolean) => {
    if (isInitial) {
      setIsLoading(true);
      setSessions([]);
      setCursor(undefined);
      setConvertedSummary(undefined);
    } else {
      setIsLoadingMore(true);
    }

    try {
      const page = await fetchSessions(nodeId, startDate, endDate, isInitial ? undefined : cursor, 20);
      if (isInitial) {
        setSessions(page.sessions);
      } else {
        setSessions(prev => [...prev, ...page.sessions]);
      }
      setHasMore(page.hasMore);
      setCursor(page.nextCursor);
      if (isInitial && page.summary) {
        setConvertedSummary(page.summary);
      }
    } catch (err) {
      console.error('Error loading sessions for node:', err);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, [nodeId, startDate, endDate, cursor, fetchSessions]);

  // Load on open / nodeId change (skip if using direct leads)
  useEffect(() => {
    if (isOpen && nodeId && !(leads && leads.length > 0)) {
      loadSessions(true);
    }
  }, [isOpen, nodeId, startDate, endDate, leads]);

  // Split sessions
  const identified = sessions.filter(s => s.isIdentified);
  const anonymous = sessions.filter(s => !s.isIdentified);

  const label = NODE_LABELS[nodeId] || nodeLabel;

  // If leads are provided directly (funnel click-through), show them inline
  const hasDirectLeads = leads && leads.length > 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-black/20 dark:bg-black/40 z-40"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.25, 1, 0.5, 1] }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-[480px] z-50
              bg-white dark:bg-dark-bg border-l border-gray-200 dark:border-dark-border
              flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-dark-border">
              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  {label}
                </h3>
                {hasDirectLeads ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {leads!.length.toLocaleString()} lead{leads!.length !== 1 ? 's' : ''}
                  </p>
                ) : nodeStats ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {nodeStats.sessionCount.toLocaleString()} sessions
                    {nodeStats.identifiedCount > 0 && ` · ${nodeStats.identifiedCount} known`}
                    {nodeStats.anonymousCount > 0 && ` · ${nodeStats.anonymousCount} anonymous`}
                  </p>
                ) : null}
                {nodeId === 'converted' && convertedSummary && convertedSummary.totalPaidProgramCount > 0 && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {convertedSummary.totalPaidProgramCount} paid enrollment{convertedSummary.totalPaidProgramCount !== 1 ? 's' : ''}
                    {convertedSummary.crmOnlyPaidCount > 0 && (
                      <span className="text-gray-400 dark:text-gray-500">
                        {' '}· {convertedSummary.crmOnlyPaidCount} without full journey
                      </span>
                    )}
                  </p>
                )}
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-dark-border transition-colors"
              >
                <X className="w-4 h-4 text-gray-500 dark:text-gray-400" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              {hasDirectLeads ? (
                <div className="px-5 py-3">
                  <p className="text-[10px] uppercase tracking-widest text-gray-400 dark:text-gray-500 font-semibold mb-2">
                    Leads ({leads!.length})
                  </p>
                  <div className="space-y-1">
                    {leads!.map(lead => (
                      <button
                        key={lead.id}
                        onClick={() => onSelectSession({
                          sessionId: '',
                          leadId: lead.id,
                          leadName: `${lead.firstName} ${lead.lastName}`.trim() || 'Unknown',
                          email: lead.email,
                          isIdentified: true,
                        })}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
                          hover:bg-gray-50 dark:hover:bg-dark-border/30 transition-colors text-left group"
                      >
                        <div className="w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                          <User className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                            {`${lead.firstName} ${lead.lastName}`.trim() || 'Unknown'}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{lead.email}</p>
                        </div>
                        <span className="px-1.5 py-0.5 text-[9px] font-medium rounded bg-gray-100 text-gray-600 dark:bg-dark-border dark:text-gray-400">
                          {lead.stage}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600 group-hover:text-gray-500
                          dark:group-hover:text-gray-400 transition-colors flex-shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
                </div>
              ) : sessions.length === 0 ? (
                <div className="text-center py-16 text-gray-400 dark:text-gray-500">
                  <Globe className="w-6 h-6 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No sessions found</p>
                </div>
              ) : (
                <div>
                  {/* Identified sessions */}
                  {identified.length > 0 && (
                    <div className="px-5 py-3">
                      <p className="text-[10px] uppercase tracking-widest text-gray-400 dark:text-gray-500 font-semibold mb-2">
                        Identified ({identified.length})
                      </p>
                      <div className="space-y-1">
                        {identified.map(session => (
                          <button
                            key={session.sessionId}
                            onClick={() => onSelectSession(session)}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
                              hover:bg-gray-50 dark:hover:bg-dark-border/30 transition-colors text-left group"
                          >
                            <div className="w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                              <User className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                {session.leadName || session.email || 'Unknown'}
                              </p>
                              {session.email && session.leadName && (
                                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{session.email}</p>
                              )}
                              <SessionContextBadges session={session} />
                            </div>
                            {session.lastActivity && (
                              <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono tabular-nums flex-shrink-0">
                                {new Date(session.lastActivity).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              </span>
                            )}
                            <ChevronRight className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600 group-hover:text-gray-500
                              dark:group-hover:text-gray-400 transition-colors flex-shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Anonymous sessions */}
                  {anonymous.length > 0 && (
                    <div className="px-5 py-3">
                      <p className="text-[10px] uppercase tracking-widest text-gray-400 dark:text-gray-500 font-semibold mb-2">
                        Anonymous ({anonymous.length})
                      </p>
                      <div className="space-y-1">
                        {anonymous.map(session => (
                          <button
                            key={session.sessionId}
                            onClick={() => onSelectSession(session)}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
                              hover:bg-gray-50 dark:hover:bg-dark-border/30 transition-colors text-left group"
                          >
                            <DeviceIcon type={session.deviceType} />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm text-gray-700 dark:text-gray-300 truncate">
                                {formatPath(session.landingPage)}
                              </p>
                              {session.utmSource && (
                                <span className="inline-block px-1.5 py-0.5 text-[9px] font-medium rounded
                                  bg-gray-100 text-gray-500 dark:bg-dark-border dark:text-gray-400 mt-0.5">
                                  {session.utmSource}
                                </span>
                              )}
                              <SessionContextBadges session={session} />
                            </div>
                            {session.eventCount != null && (
                              <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono tabular-nums flex-shrink-0">
                                {session.eventCount} events
                              </span>
                            )}
                            <ChevronRight className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600 group-hover:text-gray-500
                              dark:group-hover:text-gray-400 transition-colors flex-shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Load more */}
                  {hasMore && (
                    <div className="px-5 py-4">
                      <button
                        onClick={() => loadSessions(false)}
                        disabled={isLoadingMore}
                        className="w-full py-2 text-sm font-medium text-blue-600 dark:text-blue-400
                          hover:bg-blue-50 dark:hover:bg-blue-900/10 rounded-lg transition-colors
                          disabled:opacity-50"
                      >
                        {isLoadingMore ? (
                          <span className="flex items-center justify-center gap-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Loading...
                          </span>
                        ) : (
                          'Load more sessions'
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
