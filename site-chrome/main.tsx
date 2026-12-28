import React from 'react';
import { createRoot } from 'react-dom/client';
import { installGoogleTranslateDomGuard } from '@/utils/googleTranslateDomGuard';
import { initChromeI18n } from './i18n';
import SiteChrome from './SiteChrome';
import { readPageNavigation } from './navigation';
import { initBlogListing, initBlogPage } from './blogPage';
import { startBlogAnalytics } from './analyticsLoader';
import { ga4, GA4_STARTED_EVENT } from '@/services/analytics/ga4';
import { analyticsConfig, isGA4Enabled } from '@/services/analytics/config';
import { sanitizeForAnalytics } from '@/services/analytics/utils';
import { pendingLandingQuery } from '@/services/analytics/campaignParams';
import { sanitizeReferrer, sendPageView } from '@/services/analytics/pageView';
import { ANALYTICS_CONSENT_EVENT } from '@/contexts/ConsentContext';
import { CONSENT_COOKIE_NAME } from '@/constants/landingPages';
import './chrome.css';

// Set by site-chrome/vite.config.ts from VITE_GA4_ANY_HOST (blog/playwright.config.ts only).
declare const __LIFELINE_GA4_ANY_HOST__: boolean;

// Lets scripts/assert-prod-dist.cjs prove which environment this bundle was built for.
(window as Window & { __lifelineSiteChrome?: string }).__lifelineSiteChrome = 'lifeline-site-chrome:' + import.meta.env.MODE;
// Only in a test build; scripts/assert-prod-dist.cjs refuses a production bundle that contains this text.
if (__LIFELINE_GA4_ANY_HOST__) (window as Window & { __lifelineGa4AnyHost?: string }).__lifelineGa4AnyHost = 'lifeline-ga4-any-host';

// Google Analytics after the reader's consent (site-chrome/analyticsLoader.ts).
function startAnalytics() {
  if (!isGA4Enabled()) return;
  const { origin, pathname } = window.location;
  // Copied now: Google Translate can change document.title before the reader agrees.
  const title = sanitizeForAnalytics(document.title || 'Lifeline Blog');
  startBlogAnalytics({
    win: window,
    doc: document,
    measurementId: analyticsConfig.ga4MeasurementId,
    isAnyHostAllowed: __LIFELINE_GA4_ANY_HOST__,
    // Every reader is counted; no consent wait (owner, 29 Oct 2026).
    isAllowed: () => true,
    consentKey: CONSENT_COOKIE_NAME,
    consentEvent: ANALYTICS_CONSENT_EVENT,
    startedEvent: GA4_STARTED_EVENT,
    pageFields: {
      page_location: `${origin}${pathname}${pendingLandingQuery()}`,
      page_path: pathname,
      page_title: title,
      page_referrer: sanitizeForAnalytics(sanitizeReferrer(document.referrer)),
    },
    initialize: () => ga4.initialize(),
    sendPageView: () => sendPageView(pathname, title),
  });
}
// A failure here never stops the navigation or the article script below.
try {
  startAnalytics();
} catch (error) {
  console.error('[site-chrome] Could not start analytics.', error);
}

// Prevent the React + Google Translate `removeChild`/`insertBefore` crash, exactly as the SPA does.
installGoogleTranslateDomGuard();

async function mountSiteChrome() {
  const navElement = document.getElementById('lifeline-site-nav');
  if (!navElement) return;
  await initChromeI18n();
  const container = document.createElement('div');
  navElement.appendChild(container);
  createRoot(container).render(<SiteChrome footerElement={document.getElementById('lifeline-site-footer')} initialNavigation={readPageNavigation(navElement)} />);
}

mountSiteChrome().catch(error => console.error('[site-chrome] Could not start the site navigation.', error));
initBlogPage();
initBlogListing();
