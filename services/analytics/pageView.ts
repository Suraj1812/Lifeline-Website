// The GA4 page view, shared by the main app (hooks/usePageTracking.ts) and the blog pages
// (site-chrome/main.tsx). Imports the GA4 modules directly, not the services/analytics barrel.
import { ga4 } from './ga4';
import { getCurrentPageUrl, getPageReferrer, sanitizeForAnalytics } from './utils';
import { markLandingQuerySent, pendingLandingQuery } from './campaignParams';

// HIPAA: never send pageview events from PHI-bearing routes to GA4 or Clarity.
// Keep in sync with the GTM-side gate in hooks/usePhiPageGate.ts and index.html.
const PHI_PATH_PREFIXES = ['/admin', '/account', '/pos', '/cp/', '/cp-crm', '/book/', '/i/', '/pay/'];

export function isPhiPath(pathname: string): boolean {
  // The bare /i (contact-page request form) is private too, not only /i/...
  return pathname === '/i' || PHI_PATH_PREFIXES.some((p) => pathname.startsWith(p));
}

/**
 * Sanitize document.referrer before it reaches analytics. If the previous
 * page was a PHI route, return only the origin (drop the path entirely).
 * Always strip query/hash since those can carry tokens, emails, or IDs.
 */
export function sanitizeReferrer(referrer: string): string {
  if (!referrer) return '';
  try {
    const u = new URL(referrer);
    if (isPhiPath(u.pathname)) return u.origin + '/';
    return u.origin + u.pathname;
  } catch {
    return '';
  }
}

/**
 * Get page title from document or generate from pathname
 */
function getPageTitle(): string {
  return document.title || 'Lifeline Wellness';
}

/** `title`: a copy taken earlier, when Google Translate may since have changed document.title. */
export function sendPageView(pathname: string, title?: string): void {
  // Strip query string — query params can carry email, phone, lead/patient IDs. Only the
  // checked campaign tags of the landing address are put back (services/analytics/campaignParams.ts).
  const rawUrl = getCurrentPageUrl();
  const landingQuery = pendingLandingQuery();
  markLandingQuerySent();
  ga4.pageView({
    page_title: sanitizeForAnalytics(title || getPageTitle()),
    page_location: rawUrl.split('?')[0].split('#')[0] + landingQuery,
    page_path: pathname,
    page_referrer: sanitizeForAnalytics(sanitizeReferrer(getPageReferrer())),
  });
}
