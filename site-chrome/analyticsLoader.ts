// Google Analytics 4 on server-rendered blog pages, run by the site chrome bundle (site-chrome/main.tsx).
//
// Nothing is loaded from Google until the reader's stored choice allows analytics: the cookie sheet's tap
// (components/common/SiteConsent.tsx), a choice made earlier on the main site, or one made in another tab.
// Then gtag.js loads and GA4 starts, so its first hit is a consented page view that marks the start of the
// visit (services/analytics/ga4.ts explains why that matters). Every allowed choice counts as analytics only
// here: ad consent would make Google call ad hosts the blog's security rules block (blog/server/siteChrome.ts),
// and ads belong on the landing pages.
//
// Dependencies are passed in, so a node test can run this without a browser (blog/tests/analyticsLoader.test.ts).

/** The live site's addresses. The test site and local servers never send to the live GA4 property. */
export const LIVE_HOSTS: readonly string[] = ['www.atlifeline.org', 'atlifeline.org'];

const ALL_DENIED = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' };
const ANALYTICS_ONLY = { ...ALL_DENIED, analytics_storage: 'granted' };

type Gtag = (...args: unknown[]) => void;

export interface LoaderWindow {
  location: { hostname: string };
  dataLayer?: unknown[];
  gtag?: Gtag;
  addEventListener(type: string, listener: (event: Event) => void): void;
}

export interface LoaderDocument {
  createElement(tag: 'script'): { async: boolean; src: string };
  head: { appendChild(node: unknown): unknown };
}

export interface PageFields {
  page_location: string;
  page_path: string;
  page_title: string;
  page_referrer: string;
}

export interface BlogAnalyticsOptions {
  win: LoaderWindow;
  doc: LoaderDocument;
  measurementId: string;
  /** Build-time switch for the blog browser tests only (blog/playwright.config.ts). */
  isAnyHostAllowed: boolean;
  /** True when the stored choice lets Google Analytics count this browser (contexts/ConsentContext.tsx). */
  isAllowed: () => boolean;
  /** localStorage key of the stored choice; storage events for other keys are ignored. */
  consentKey: string;
  /** Sent on window when the reader agrees on this page (ANALYTICS_CONSENT_EVENT). */
  consentEvent: string;
  /** Sent on window once GA4 has started (GA4_STARTED_EVENT). */
  startedEvent: string;
  /** Read once, before Google Translate can change the page. */
  pageFields: PageFields;
  /** Starts GA4 (ga4.initialize); never called before consent. */
  initialize: () => void;
  /** Sends this document's page view. */
  sendPageView: () => void;
}

/** Returns false when nothing was set up (wrong host or no GA4 ID). */
export function startBlogAnalytics(options: BlogAnalyticsOptions): boolean {
  const { win, doc, measurementId } = options;
  if (!measurementId) return false;
  if (!options.isAnyHostAllowed && !LIVE_HOSTS.includes(win.location.hostname)) return false;

  // 1. The tag's command queue. gtag.js reads `arguments` objects; an array pushed here would be ignored.
  win.dataLayer = win.dataLayer || [];
  const queue = win.dataLayer;
  if (typeof win.gtag !== 'function') {
    win.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      queue.push(arguments);
    };
  }
  const gtag = win.gtag;

  // 2. and 3. Denied until a choice allows analytics; clean page fields for every hit, automatic ones too.
  gtag('consent', 'default', ALL_DENIED);
  gtag('set', options.pageFields);
  // Analytics only: no Google signals and no ad personalisation. GA4 still copies each hit to
  // www.google.com/g/collect for the linked Google Ads account. The blog's security rules block that copy on
  // purpose on written articles and listings (blog/server/siteChrome.ts); imported designs run without that rule, so
  // there it goes through. The GA4 hit itself is unaffected either way.
  gtag('set', 'allow_google_signals', false);
  gtag('set', 'allow_ad_personalization_signals', false);

  // 4. One page view for this document, once GA4 has started.
  let isPageViewSent = false;
  win.addEventListener(options.startedEvent, () => {
    if (isPageViewSent) return;
    isPageViewSent = true;
    options.sendPageView();
  });

  // 5. Apply the stored choice now and whenever it may have changed.
  let isLoaded = false;
  let isGranted = false;
  const check = () => {
    if (options.isAllowed()) {
      // Every time, so a reader who opts out and then agrees again in another tab is counted again.
      gtag('consent', 'update', ANALYTICS_ONLY);
      isGranted = true;
      if (isLoaded) return;
      isLoaded = true;
      const script = doc.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
      doc.head.appendChild(script);
      gtag('js', new Date());
      options.initialize();
    } else if (isGranted) {
      // "Do Not Sell", or "Change my choice", made after GA4 started on this page.
      gtag('consent', 'update', ALL_DENIED);
      isGranted = false;
    }
  };
  win.addEventListener(options.consentEvent, check);
  // A page restored by the Back button may have missed a choice made elsewhere.
  win.addEventListener('pageshow', (event) => {
    if ((event as PageTransitionEvent).persisted) check();
  });
  // Another tab; other keys (cart, visit records) change often and are not choices.
  win.addEventListener('storage', (event) => {
    const key = (event as StorageEvent).key;
    if (key === null || key === options.consentKey) check();
  });
  check();
  return true;
}
