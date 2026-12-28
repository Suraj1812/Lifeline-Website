// Which pages, link tags, referrers and visitors may send events to Meta (retargeting pixel).
//
// Meta's script puts the page address (`dl`) and the previous page (`rl`) on every event. Meta
// already cuts both to the site origin for this pixel (its restricted "health" mode), but that is
// Meta's switch, not ours, so this file decides on its own and fails closed:
//   - a route that is not listed sends nothing, and entering it ends the pixel for the page's life;
//   - a link tag that is not listed, or a value that looks like an email or a phone, skips that send;
//   - a "no" from the visitor (Essential only, Do Not Sell, Global Privacy Control) always wins;
//   - signed-in people, robots, test browsers and other hosts never start it.
// It never throws: a value it cannot read counts as unsafe.
//
// No React and no build settings here, so node tests can load this file.
import { PRIVATE_PATH_PREFIXES, looksLikePhone } from './campaignParams';
import { isConsentCrawler } from '../consentSheet';

/** Live addresses only. Test builds pass `anyHost` (a compile-time switch, never an .env value). */
export const META_PIXEL_HOSTS: readonly string[] = ['www.atlifeline.org', 'atlifeline.org'];

/** Public pages that send PageView. Same names as the routes in Root.tsx. */
export const META_ALLOWED_ROUTES: readonly string[] = [
  '/',
  '/programs',
  '/programs/:programId',
  '/how-it-works',
  '/assessments',
  '/care-partners',
  '/laws-of-nature',
  '/app',
  '/testimonials',
  '/contact',
  '/facilities',
  '/store',
  '/store/product/:productId',
  '/detox-guide',
  '/pricing',
  '/about',
  '/quiz',
  '/assessment',
  '/health/:conditionSlug',
  '/workshops',
  '/workshops/:workshopId',
  '/workshops/:workshopId/register',
  '/lp/:slug',
  '/terms-of-use',
  '/privacy-policy',
  '/shipping-returns',
];

/**
 * Pages that neither send nor end the pixel: two redirects (the page they land on counts) and the
 * opt-out page, which the cookie sheet links to. Only the opt-out itself ends the pixel.
 */
export const META_NEUTRAL_ROUTES: readonly string[] = ['/story-program', '/volunteer', '/privacy/do-not-sell'];

/**
 * Root.tsx routes that must never send, named so the drift test can tell "decided" from "forgotten".
 * Anything not on any list is blocked as well.
 */
export const META_BLOCKED_ROUTES: readonly string[] = [
  '/programs/:programSlug/enroll',
  '/programs/:programSlug/enroll/success',
  '/checkout',
  '/privacy/delete-my-data',
  '/unsubscribe',
  '/donate/success',
  '/admin/login',
  '/admin',
  '/pos/scan',
  '/pos/internal-scan',
  '/pos/payment',
  '/pos/internal-use',
  '/forms/:formSlug',
  '/lp',
  '/book/:username',
  '/book/:username/:eventSlug',
  '/book/confirm/:bookingId',
  '/book/reschedule/:token',
  '/book/cancel/:token',
  '/cp/:slug',
  '/cp/:slug/success',
  '/cp/:slug/:eventSlug',
  '/cp-crm/:slug',
  // The short "complete your profile" form from a contact-page request: private, never tracked.
  '/i',
  '/i/*',
  // The CRM invoice pay page (its address holds the pay token) and Stripe's return pages.
  '/pay/i/:token',
  '/pay/thank-you',
  '/pay/cancelled',
  // The invite page from a Welly report PDF: its address holds a person's referral code.
  '/invite/:code',
  '/login',
  '/signup',
  '/register',
  '/account',
];

/** Link tags that may be on the address when an event is sent. Values are checked as well. */
export const META_SAFE_QUERY_KEYS: ReadonlySet<string> = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id',
  'fbclid', 'gclid', 'gbraid', 'wbraid', 'gad_source', 'gad_campaignid', 'srsltid',
  'type', 'program', 'category',
]);

const PARAM = /^[A-Za-z0-9_-]{1,100}$/;
const SAFE_HASH = /^#[A-Za-z0-9_-]{1,64}$/;
const STILL_ENCODED = /%[0-9A-Fa-f]{2}/;
const MAX_VALUE_LENGTH = 500;
// Payment pages: arriving from them tells Meta a payment was attempted.
const PAYMENT_REFERRER_HOST = /(^|\.)(stripe\.com|razorpay\.com|rzp\.io)$/i;

export type MetaViewer = 'pending' | 'visitor' | 'signed-in';

/**
 * send    — this address may send events now.
 * skip    — not this address (an unsafe link tag or hash); later addresses may.
 * neutral — no send, no change.
 * wait    — not known yet whether the visitor is signed in.
 * block   — never for the rest of this page's life (route, referrer, host, robot, signed in).
 * no      — the visitor said no: never, and delete Meta's cookies.
 */
export type MetaAction = 'send' | 'skip' | 'neutral' | 'wait' | 'block' | 'no';

export interface MetaGateInput {
  pathname: string;
  search: string;
  hash: string;
  referrer: string;
  hostname: string;
  /** The stored cookie choice (readStoredDecision), e.g. 'pending', 'essential-only', 'do-not-sell'. */
  storedChoice: string;
  gpc: boolean;
  viewer: MetaViewer;
  userAgent: string;
  webdriver: boolean;
  anyHost: boolean;
}

export interface MetaDecision {
  action: MetaAction;
  reason: string;
}

export interface MetaContent {
  content_type: 'product';
  content_ids: string[];
}

/**
 * The route's parameters when `pathname` matches `pattern`, else null. Exact segments, case-sensitive,
 * one trailing slash allowed, nothing decoded (an encoded character fails the parameter rule).
 */
export function matchMetaRoute(pattern: string, pathname: string): Record<string, string> | null {
  let path = pathname;
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  if (path.length > 1 && path.endsWith('/')) return null;
  const wanted = pattern.split('/');
  const actual = path.split('/');
  if (wanted.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < wanted.length; i++) {
    if (wanted[i].startsWith(':')) {
      if (!PARAM.test(actual[i])) return null;
      params[wanted[i].slice(1)] = actual[i];
    } else if (wanted[i] !== actual[i]) {
      return null;
    }
  }
  return params;
}

const matchesAny = (patterns: readonly string[], pathname: string) =>
  patterns.some((pattern) => matchMetaRoute(pattern, pathname) !== null);

export function isMetaAllowedRoute(pathname: string): boolean {
  return matchesAny(META_ALLOWED_ROUTES, pathname);
}

/** A value with no email, no phone number, nothing still encoded after three decodes, and not too long. */
export function isSafeMetaValue(raw: string): boolean {
  try {
    let value = raw;
    for (let i = 0; i < 3 && STILL_ENCODED.test(value); i++) value = decodeURIComponent(value);
    if (STILL_ENCODED.test(value)) return false;
    if (value.length > MAX_VALUE_LENGTH) return false;
    if (value.includes('@')) return false;
    return !looksLikePhone(value);
  } catch {
    return false;
  }
}

/** True when every key is a known tag and every value is safe. `keys`: null accepts any key name. */
function isSafeQuery(search: string, keys: ReadonlySet<string> | null): boolean {
  try {
    if (!search || search === '?') return true;
    for (const [key, value] of new URLSearchParams(search)) {
      if (keys && !keys.has(key)) return false;
      if (!isSafeMetaValue(value)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isSafeMetaHash(hash: string): boolean {
  return hash === '' || hash === '#' || SAFE_HASH.test(hash);
}

const withoutWww = (host: string) => host.toLowerCase().replace(/^www\./, '');

function isSameSite(host: string, hostname: string, anyHost: boolean): boolean {
  const h = withoutWww(host);
  if (META_PIXEL_HOSTS.some((site) => withoutWww(site) === h)) return true;
  return anyHost && h === withoutWww(hostname);
}

/** The previous page may go to Meta (as `rl`) for the whole life of this page, so it is checked once. */
export function isSafeMetaReferrer(referrer: string, hostname: string, anyHost: boolean): boolean {
  if (!referrer) return true;
  try {
    const url = new URL(referrer);
    if (url.protocol === 'android-app:') return url.search === '' && url.hash === '';
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    if (PAYMENT_REFERRER_HOST.test(url.hostname)) return false;
    if (isSameSite(url.hostname, hostname, anyHost)) {
      const path = url.pathname;
      const isPublic = isMetaAllowedRoute(path) || matchesAny(META_NEUTRAL_ROUTES, path)
        || path === '/blog' || path.startsWith('/blog/');
      return isPublic && isSafeQuery(url.search, META_SAFE_QUERY_KEYS) && isSafeMetaHash(url.hash);
    }
    // Another site: browsers send only its origin, but a site may send more.
    return isSafeQuery(url.search, null) && isSafeMetaValue(url.pathname);
  } catch {
    return false;
  }
}

/** What to do for the page the visitor is on now. Never throws. */
export function metaPixelDecision(input: MetaGateInput): MetaDecision {
  try {
    if (input.gpc) return { action: 'no', reason: 'gpc' };
    if (input.storedChoice === 'essential-only' || input.storedChoice === 'do-not-sell') {
      return { action: 'no', reason: input.storedChoice };
    }
    if (!input.anyHost && !META_PIXEL_HOSTS.includes(input.hostname.toLowerCase())) {
      return { action: 'block', reason: 'host' };
    }
    if (input.webdriver || isConsentCrawler(input.userAgent)) return { action: 'block', reason: 'robot' };
    if (!isSafeMetaReferrer(input.referrer, input.hostname, input.anyHost)) {
      return { action: 'block', reason: 'referrer' };
    }
    if (matchesAny(META_NEUTRAL_ROUTES, input.pathname)) return { action: 'neutral', reason: 'neutral-route' };
    if (!isMetaAllowedRoute(input.pathname)) return { action: 'block', reason: 'route' };
    if (input.viewer === 'pending') return { action: 'wait', reason: 'auth' };
    if (input.viewer === 'signed-in') return { action: 'block', reason: 'signed-in' };
    if (!isSafeQuery(input.search, META_SAFE_QUERY_KEYS)) return { action: 'skip', reason: 'query' };
    if (!isSafeMetaHash(input.hash)) return { action: 'skip', reason: 'hash' };
    return { action: 'send', reason: 'ok' };
  } catch {
    return { action: 'block', reason: 'error' };
  }
}

/** Retargeting content for workshop and program pages. Meta keeps only `content_type` and `content_ids`. */
export function metaContentFor(pathname: string): MetaContent | null {
  const workshop = matchMetaRoute('/workshops/:id', pathname) ?? matchMetaRoute('/workshops/:id/register', pathname);
  if (workshop) return { content_type: 'product', content_ids: [`workshop:${workshop.id}`] };
  const program = matchMetaRoute('/programs/:id', pathname);
  if (program) return { content_type: 'product', content_ids: [`program:${program.id}`] };
  return null;
}

/** Kept here so the drift test can prove no allowed route is private. */
export const META_PRIVATE_PREFIXES = PRIVATE_PATH_PREFIXES;
