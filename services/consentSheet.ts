// Where, and for whom, the main-site cookie sheet may appear.
//
// The sheet locks the page until the visitor taps "Accept and continue", so it must never sit near a
// pay button, over the privacy pages it links to, on private pages, or in front of a search-engine
// robot. No React and no analytics config here, so node tests can load this file.
import { PRIVATE_PATH_PREFIXES } from './analytics/campaignParams';
import { safeNavigationUrl } from '../utils/safeNavigationUrl';

// Pay and paid pages, the privacy pages the sheet links to, landing pages (they have their own
// banner) and, in the main app, the blog (Root.tsx hands /blog to the server-rendered blog pages, which
// show the sheet themselves through the site chrome: site-chrome/SiteChrome.tsx).
const NO_SHEET_PREFIXES = ['/checkout', '/pay/', '/donate/', '/enroll', '/privacy', '/terms-of-use', '/unsubscribe', '/lp/'];
const BLOG_PREFIX = '/blog';
const PROGRAM_ENROLL_PATH = /^\/programs\/[^/]+\/enroll(\/|$)/;

// Robots that render pages: search engines, link previews, AI crawlers, page-speed tools. Real
// browsers, including the Facebook and Instagram in-app ones, never match.
const CRAWLER = /bot\b|crawl|spider|slurp|facebookexternalhit|meta-externalagent|chatgpt-user|anthropic-ai|cohere-ai|bytespider|lighthouse|pagespeed|gtmetrix|pingdom/i;

/**
 * True on the pages where the sheet may appear. Matching ignores case and a trailing slash.
 * `onBlogDocument`: the caller is a server-rendered blog page, where /blog paths are allowed.
 */
export function isSheetPath(pathname: string, { onBlogDocument = false }: { onBlogDocument?: boolean } = {}): boolean {
  const path = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  const withSlash = `${path}/`;
  const matches = (prefix: string) => path.startsWith(prefix) || withSlash.startsWith(prefix);
  if (PRIVATE_PATH_PREFIXES.some(matches)) return false;
  if (NO_SHEET_PREFIXES.some(matches)) return false;
  if (matches(BLOG_PREFIX) !== onBlogDocument) return false;
  return !PROGRAM_ENROLL_PATH.test(path);
}

/**
 * Where "Back to the page" on the opt-out page may go: a path on this site only, never the privacy pages.
 * safeNavigationUrl rejects the tab, line-break and backslash tricks a browser would turn into //host.
 */
export function safeReturnPath(from: string | null): string | null {
  const safe = safeNavigationUrl(from);
  if (!safe || !safe.startsWith('/') || safe.startsWith('//') || /^\/privacy/i.test(safe)) return null;
  return safe;
}

export function isConsentCrawler(userAgent: string): boolean {
  return CRAWLER.test(userAgent || '');
}

/**
 * The switch. `override` is this browser's localStorage value (`ff_consent_card`: 'true' | 'false');
 * otherwise the build setting VITE_CONSENT_CARD decides ('all' = on, anything else = off).
 */
export function resolveConsentCardEnabled(override: string | null, buildValue: string | undefined): boolean {
  if (override === 'true') return true;
  if (override === 'false') return false;
  return buildValue === 'all';
}
