import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { ga4, clarity, isAnalyticsEnabled, getCurrentPageUrl, getPageReferrer } from '@/services/analytics';
import { GA4_STARTED_EVENT } from '@/services/analytics/ga4';
import { sanitizeForAnalytics } from '@/services/analytics/utils';
import { markLandingQuerySent, pendingLandingQuery } from '@/services/analytics/campaignParams';
import { isPhiPath, sanitizeReferrer, sendPageView } from '@/services/analytics/pageView';
import { isBlogHref } from '@/services/blogPublicApi';

// Page categories for Clarity tagging
const PAGE_CATEGORIES: Record<string, string> = {
  '/': 'home',
  '/programs': 'programs',
  '/workshops': 'workshops',
  '/store': 'store',
  '/checkout': 'checkout',
  '/about': 'about',
  '/contact': 'contact',
  '/quiz': 'quiz',
  '/assessment': 'assessment',
  '/testimonials': 'testimonials',
  '/facilities': 'facilities',
  '/pricing': 'pricing',
  '/login': 'auth',
  '/signup': 'auth',
  '/register': 'auth',
  '/account': 'account',
  '/admin': 'admin',
  '/pos': 'pos',
  '/book': 'booking',
  '/forms': 'forms',
  '/health': 'health',
};

/**
 * Determine page category from pathname
 */
function getPageCategory(pathname: string): string {
  // Check exact matches first
  if (PAGE_CATEGORIES[pathname]) {
    return PAGE_CATEGORIES[pathname];
  }

  // Check prefix matches
  for (const [prefix, category] of Object.entries(PAGE_CATEGORIES)) {
    if (prefix !== '/' && pathname.startsWith(prefix)) {
      return category;
    }
  }

  return 'other';
}

/**
 * Get page title from document or generate from pathname
 */
function getPageTitle(): string {
  return document.title || 'Lifeline Wellness';
}

/**
 * Hook for automatic page view tracking on route changes
 */
export function usePageTracking() {
  const location = useLocation();
  const previousPathRef = useRef<string>('');
  // The page whose view was not sent because GA4 was waiting for the visitor's consent.
  const waitingPathRef = useRef<string | null>(null);
  // The campaign tags the visitor arrived with ride on every hit until the first page view this
  // document sends, and on no later one: GA4 reads the source from the start of a visit, and a tag
  // on one of the site's own links must not replace it. "Until sent", not "first route", because a
  // landing route can redirect before its page view goes out (services/analytics/campaignParams.ts).

  // When the visitor agrees on a page, GA4 starts and counts that page, with the landing tags.
  useEffect(() => {
    if (!isAnalyticsEnabled() || typeof window === 'undefined') return;
    const onStarted = () => {
      const path = waitingPathRef.current;
      waitingPathRef.current = null;
      if (path && path === window.location.pathname) sendPageView(path);
    };
    window.addEventListener(GA4_STARTED_EVENT, onStarted);
    return () => window.removeEventListener(GA4_STARTED_EVENT, onStarted);
  }, []);

  useEffect(() => {
    if (!isAnalyticsEnabled()) return;

    // Blog paths only hand off to the server-rendered blog document (see BlogDocumentHandoff in Root.tsx);
    // tracking them here would record a phantom SPA page view.
    if (isBlogHref(location.pathname)) return;

    // Avoid duplicate tracking for same path
    if (previousPathRef.current === location.pathname) return;
    previousPathRef.current = location.pathname;
    waitingPathRef.current = null;

    const phi = isPhiPath(location.pathname);

    // ALWAYS update the gtag default page_location / page_path / page_title /
    // page_referrer / page_surface on every route change. GA4 auto-fires events
    // like user_engagement, session_start, first_visit that read
    // document.location.href directly, bypassing our manual pageView() call.
    // Setting these defaults via gtag('set', ...) ensures auto-events also use
    // sanitized values AND get the page_surface property required by the
    // taxonomy (.claude/GA4-EVENT-TAXONOMY.md §2.3).
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      const origin = window.location.origin;
      const rawUrl = getCurrentPageUrl();
      const cleanLocation = rawUrl.split('?')[0].split('#')[0];
      const safeTitle = sanitizeForAnalytics(getPageTitle());
      const safeReferrer = sanitizeForAnalytics(sanitizeReferrer(getPageReferrer()));

      // page_surface is NOT set here — gtag('set') only honors a fixed list of
      // well-known keys for event default propagation. It is attached per-event
      // by ga4.sendEvent() instead (computed from pathname at fire time).
      const landingQuery = pendingLandingQuery();
      window.gtag('set', {
        page_location: phi ? `${origin}/` : cleanLocation + landingQuery,
        page_path: phi ? '/[REDACTED-PHI-ROUTE]' : location.pathname,
        page_title: phi ? 'Lifeline Wellness' : safeTitle,
        page_referrer: phi ? '' : safeReferrer,
      });
    }

    // HIPAA: never emit our manual pageview on PHI-bearing routes. A visit that starts on one
    // sends no landing tags later either.
    if (phi) {
      markLandingQuerySent();
      return;
    }

    // Small delay to ensure page title is updated
    const timeoutId = setTimeout(() => {
      // Track page view in GA4; before consent GA4 has not started, and the view is sent when it does.
      if (ga4.isStarted()) sendPageView(location.pathname);
      else waitingPathRef.current = location.pathname;

      // Set page category in Clarity
      clarity.setPageCategory(getPageCategory(location.pathname));
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [location.pathname]);
}

export default usePageTracking;
