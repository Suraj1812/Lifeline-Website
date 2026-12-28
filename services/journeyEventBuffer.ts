/**
 * Event buffer for journey tracking.
 *
 * Collects events in memory and flushes them to the server in batches.
 * All writes go through POST /api/journey/events — never client-side Firestore.
 * Uses navigator.sendBeacon for reliable page-unload flushing.
 */

import type { JourneyEventType } from '@/types/journeyEvent';
import {
  getOrCreateSessionId,
  getOrCreateVisitorId,
  getStoredIdentity,
  captureUTMParams,
  captureClickIds,
  deriveChannel,
  getDeviceType,
  getConsentState,
  sanitizePageUrl,
  touchSession,
  adoptVisitorId,
} from '@/services/journeySession';

// import.meta.env is undefined outside Vite (node unit tests); Vite still inlines each value
function readEnv(read: () => string | undefined): string | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

const API_BASE_URL = readEnv(() => import.meta.env.VITE_API_URL) || '/api';
const FLUSH_INTERVAL_MS = 5000;
const MAX_BATCH_SIZE = 10;
const MAX_EVENTS_PER_REQUEST = 20;
const isStagingMode = readEnv(() => import.meta.env.VITE_STAGING_MODE) === 'true';

interface BufferedEvent {
  eventType: JourneyEventType;
  timestamp: string;
  source: 'website' | 'email' | 'app' | 'webhook' | 'system';
  pageUrl?: string;
  pagePath?: string;
  pageTitle?: string;
  pageReferrer?: string;
  metadata?: Record<string, unknown>;
  // UTM params captured at event creation time (not flush time)
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  // Click-ID attribution captured at event creation time
  clickId?: string;
  clickNetwork?: string;
  channelGuess?: string;
  // Fields populated by buffer at flush time
  emailMessageId?: string;
  emailCampaignId?: string;
  emailTemplateId?: string;
  emailSubject?: string;
}

let eventQueue: BufferedEvent[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;
let isInitialized = false;

/**
 * Initialize the event buffer. Sets up periodic flushing and page unload handler.
 */
export function initEventBuffer(): void {
  if (isInitialized) return;
  isInitialized = true;

  // Periodic flush
  flushTimer = setInterval(flushEvents, FLUSH_INTERVAL_MS);

  // Flush on page unload using sendBeacon for reliability
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushEvents(true);
    }
  });

  // Also try beforeunload as fallback
  window.addEventListener('beforeunload', () => {
    flushEvents(true);
  });
}

/**
 * Add an event to the buffer. Automatically enriches with session context.
 */
export function bufferEvent(
  eventType: JourneyEventType,
  data: Partial<Omit<BufferedEvent, 'eventType' | 'timestamp' | 'source'>> = {},
  source: BufferedEvent['source'] = 'website'
): void {
  // Respect consent
  if (!getConsentState()) return;
  // Blog pages report to their own stream (services/blogTracking.ts). Journey events from them would change the
  // journey dashboards and create or extend SPA sessions, e.g. the AuthProvider's login event in the blog site chrome.
  if (typeof window !== 'undefined' && /^\/blog(?:\/|$)/.test(window.location?.pathname ?? '')) return;

  // Capture UTM + referrer from current URL at event creation time (not flush time)
  // Both degrade after SPA navigation — must snapshot now
  const utmParams = captureUTMParams();
  const { clickId, clickNetwork } = captureClickIds();
  const pageReferrer = typeof document !== 'undefined' ? document.referrer : undefined;

  const event: BufferedEvent = {
    eventType,
    timestamp: new Date().toISOString(),
    source,
    ...utmParams,  // Bake UTMs into event at creation
    ...(clickId ? { clickId, clickNetwork } : {}),  // Bake ad click-IDs at creation
    ...(pageReferrer ? { pageReferrer } : {}),  // Bake referrer at creation
    channelGuess: deriveChannel(pageReferrer, utmParams.utmSource, clickNetwork),
    ...data,  // Caller-supplied data can still override
  };

  // Sanitize page URLs
  if (event.pageUrl) {
    event.pageUrl = sanitizePageUrl(event.pageUrl);
  }

  eventQueue.push(event);
  touchSession();

  // Flush if we hit the batch threshold
  if (eventQueue.length >= MAX_BATCH_SIZE) {
    flushEvents();
  }
}

/**
 * Flush all queued events to the server.
 * Uses sendBeacon for page unload, fetch with keepalive otherwise.
 */
function flushEvents(useBeacon = false): void {
  if (eventQueue.length === 0) return;

  const sessionId = getOrCreateSessionId();
  const visitorId = getOrCreateVisitorId();
  const identity = getStoredIdentity();
  const deviceType = getDeviceType();
  const consentAnalytics = getConsentState();
  // UTM params are now captured per-event at creation time (not here at flush time)

  // Take events from queue (up to max per request)
  const eventsToSend = eventQueue.splice(0, MAX_EVENTS_PER_REQUEST);

  // Enrich each event with session context (identity improves over session lifetime)
  const enrichedEvents = eventsToSend.map((event) => ({
    ...event,
    sessionId,
    visitorId,
    leadId: identity?.leadId,
    userId: identity?.userId,
    email: identity?.email,
    deviceType,
    consentAnalytics,
    userAgent: navigator.userAgent,
  }));

  const payload = JSON.stringify({
    events: enrichedEvents,
    isStaging: isStagingMode,
  });

  const url = `${API_BASE_URL}/journey/events`;

  if (useBeacon && navigator.sendBeacon) {
    const blob = new Blob([payload], { type: 'application/json' });
    navigator.sendBeacon(url, blob);
  } else {
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).then(async (response) => {
      // session_started is sent once per session now, so a busy or failing server must not lose it
      if (response.status === 429 || response.status >= 500) {
        eventQueue.unshift(...eventsToSend.filter((event) => event.eventType === 'session_started'));
        return;
      }
      // The server's own visitor cookie wins when this browser lost its id (Safari storage limits)
      const data = await response.json().catch(() => null) as { visitorId?: unknown } | null;
      if (data && data.visitorId !== undefined && data.visitorId !== visitorId) adoptVisitorId(data.visitorId);
    }).catch(() => {
      // Re-queue events on failure (best effort)
      eventQueue.unshift(...eventsToSend);
    });
  }
}

/**
 * Send queued events now, e.g. right before leaving for an external page such as Stripe.
 * Uses sendBeacon so the request survives the navigation.
 */
export function flushJourneyEvents(): void {
  flushEvents(true);
}

/**
 * Destroy the event buffer. Flushes remaining events and clears timers.
 */
export function destroyEventBuffer(): void {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  flushEvents(true);
  isInitialized = false;
}
