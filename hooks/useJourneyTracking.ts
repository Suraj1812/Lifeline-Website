/**
 * Hook for automatic journey event tracking.
 *
 * Initializes the session and event buffer, captures LLT from URL,
 * logs page_viewed events on route changes, and links identity on auth.
 * Exports trackEvent() and identifyLead() for manual instrumentation.
 */

import { useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  getOrCreateSession,
  getOrCreateSessionId,
  getStoredIdentity,
  setIdentity,
  captureLLTFromUrl,
  getConsentState,
  sanitizePageUrl,
  captureUTMParams,
  getDeviceType,
} from '@/services/journeySession';
import { initEventBuffer, bufferEvent, destroyEventBuffer } from '@/services/journeyEventBuffer';
import { captureClickIdMap, noteSessionLanding } from '@/services/attributionSnapshot';
import { isBlogHref } from '@/services/blogPublicApi';
import type { JourneyEventType } from '@/types/journeyEvent';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

/**
 * Track a custom journey event. No-op if consent is not given.
 */
function trackEventFn(
  eventType: JourneyEventType,
  metadata?: Record<string, unknown>
): void {
  if (!getConsentState()) return;

  bufferEvent(eventType, {
    pageUrl: sanitizePageUrl(window.location.href),
    pagePath: window.location.pathname,
    pageTitle: document.title,
    metadata,
  });
}

/**
 * Identify a lead by email (and optional leadId) via the server-side
 * /api/journey/identify endpoint. Updates local identity on success.
 */
async function identifyLeadFn(email: string, leadId?: string): Promise<void> {
  if (!getConsentState()) return;

  const sessionId = getOrCreateSessionId();
  try {
    const res = await fetch(`${API_BASE_URL}/journey/identify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, email, leadId }),
    });
    if (res.ok) {
      const data = await res.json();
      setIdentity({
        email,
        leadId: data.leadId || leadId,
        confidence: 'medium',
      });
    }
  } catch (error: unknown) {
    if (error instanceof Error) {
      console.error('Journey identify failed:', error.message);
    }
  }
}

/**
 * Extract content metadata from the current page path for journey enrichment.
 */
function enrichPageMetadata(pathname: string): Record<string, unknown> | undefined {
  const cleanTitle = document.title.replace(/\s*[|–]\s*(At\s+)?Lifeline.*$/i, '').trim();
  if (/^\/programs\/[^/]+$/.test(pathname))
    return { contentType: 'program', contentSlug: pathname.split('/')[2], contentTitle: cleanTitle };
  if (/^\/store\/product\/[^/]+$/.test(pathname))
    return { contentType: 'product', contentId: pathname.split('/')[3], contentTitle: cleanTitle };
  if (/^\/health\/[^/]+$/.test(pathname))
    return { contentType: 'health', contentSlug: pathname.split('/')[2], contentTitle: cleanTitle };
  if (/^\/workshops\/[^/]+$/.test(pathname) && !pathname.endsWith('/register'))
    return { contentType: 'workshop', contentId: pathname.split('/')[2], contentTitle: cleanTitle };
  return undefined;
}

export function useJourneyTracking(): {
  trackEvent: (type: JourneyEventType, metadata?: Record<string, unknown>) => void;
  identifyLead: (email: string, leadId?: string) => Promise<void>;
} {
  const location = useLocation();
  const { user, hasAnyAdminRole } = useAuth();
  const previousPathRef = useRef<string>('');
  const hasInitializedRef = useRef(false);
  const hasLinkedAuthRef = useRef<string | null>(null);

  // --- Mount: initialize session, event buffer, capture LLT ---
  useEffect(() => {
    if (!getConsentState()) return;
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    // Initialize session, and note how it began (landing page, referring site, campaign tags)
    const { id: sessionId, isNew } = getOrCreateSession();
    noteSessionLanding(sessionId);
    const clickIds = captureClickIdMap();

    // Initialize event buffer (sets up flush timers)
    initEventBuffer();

    // Log session_started once per session (a full page load inside a session is not a new one)
    if (isNew) {
      const utmParams = captureUTMParams();
      const deviceType = getDeviceType();
      bufferEvent('session_started', {
        pageUrl: sanitizePageUrl(window.location.href),
        pagePath: window.location.pathname,
        pageReferrer: document.referrer || undefined,
        metadata: {
          deviceType,
          ...utmParams,
          // The 90-day click-id map: the server stores it on the visitor's touch (G1b-1)
          ...(Object.keys(clickIds).length > 0 ? { clickIds } : {}),
        },
      });
    }

    // Capture LLT from URL and verify server-side
    const llt = captureLLTFromUrl();
    if (llt) {
      fetch(`${API_BASE_URL}/journey/identify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, llt }),
        keepalive: true,
      })
        .then((res) => {
          if (res.ok) return res.json();
          return null;
        })
        .then((data) => {
          if (data?.leadId) {
            setIdentity({
              leadId: data.leadId,
              email: data.email,
              confidence: 'hard',
            });
          }
        })
        .catch(() => {
          // LLT verification failed — non-critical
        });
    }

    return () => {
      destroyEventBuffer();
    };
  }, []);

  // --- Route change: log page_viewed ---
  useEffect(() => {
    if (!getConsentState()) return;

    // Skip admin and POS routes
    if (location.pathname.startsWith('/admin') || location.pathname.startsWith('/pos')) {
      return;
    }

    // Blog paths only hand off to the server-rendered blog document (BlogDocumentHandoff in Root.tsx), and
    // blog views are measured separately, never in the journey stream.
    if (isBlogHref(location.pathname)) return;

    // Avoid duplicate tracking for same path
    if (previousPathRef.current === location.pathname) return;
    previousPathRef.current = location.pathname;

    // Small delay to let the document title update
    const timeoutId = setTimeout(() => {
      bufferEvent('page_viewed', {
        pageUrl: sanitizePageUrl(window.location.href),
        pagePath: location.pathname,
        pageTitle: document.title,
        pageReferrer: document.referrer || undefined,
        metadata: {
          ...enrichPageMetadata(location.pathname),
          ...(hasAnyAdminRole ? { isAdmin: true } : {}),
        },
      });
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [location.pathname, hasAnyAdminRole]);

  // --- Auth state change: link identity ---
  useEffect(() => {
    if (!getConsentState()) return;
    if (!user) return;

    // Only link once per user uid
    if (hasLinkedAuthRef.current === user.uid) return;
    hasLinkedAuthRef.current = user.uid;

    setIdentity({
      userId: user.uid,
      email: user.email || undefined,
    });
  }, [user]);

  // --- Admin session flagging ---
  useEffect(() => {
    if (!hasAnyAdminRole) return;
    if (!getConsentState()) return;
    bufferEvent('admin_session_flagged', {
      pageUrl: sanitizePageUrl(window.location.href),
      pagePath: location.pathname,
      metadata: { isAdmin: true },
    });
  }, [hasAnyAdminRole]); // eslint-disable-line react-hooks/exhaustive-deps

  const trackEvent = useCallback(
    (type: JourneyEventType, metadata?: Record<string, unknown>) => {
      trackEventFn(type, metadata);
    },
    []
  );

  const identifyLead = useCallback(
    (email: string, leadId?: string) => {
      return identifyLeadFn(email, leadId);
    },
    []
  );

  return { trackEvent, identifyLead };
}

export default useJourneyTracking;
