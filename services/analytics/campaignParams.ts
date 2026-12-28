// Which link tags may reach Google Analytics.
//
// GA4 works out where a visitor came from by reading the tags on the address they arrived on. The
// page-view code cuts the whole query string so that an `email=` or a lead token in a link never
// reaches Google. That also cut the campaign tags, so every campaign visit was filed as "direct".
// This file names the few tags that are safe to pass and checks each value. Everything else stays cut.
//
// No imports on purpose: the unit tests load this file in node, and services/analytics/config.ts
// reads import.meta.env when it loads.

/** localStorage key of the visitor's cookie choice. Same value as CONSENT_COOKIE_NAME in
 *  constants/landingPages.ts; utils/__tests__/campaignParams.test.ts fails if they drift. */
export const CONSENT_STORAGE_KEY = 'll_lp_consent';

/** Pages that show private data. Same list as services/analytics/pageView.ts, hooks/usePhiPageGate.ts and
 *  index.html; utils/__tests__/campaignParams.test.ts fails if they drift. */
export const PRIVATE_PATH_PREFIXES = ['/admin', '/account', '/pos', '/cp/', '/cp-crm', '/book/', '/i/', '/pay/'] as const;

const CLICK_ID_KEYS = ['gclid', 'gbraid', 'wbraid'] as const;
const TAG_KEYS = ['utm_source', 'utm_medium', 'utm_campaign'] as const;
const CAMPAIGN_ID_KEY = 'utm_id';

const CLICK_ID = /^[A-Za-z0-9_-]{8,256}$/;
const CAMPAIGN_ID = /^[A-Za-z0-9_.-]{1,64}$/;
// Letters and digits of any language, spaces and a little punctuation. `@`, `%`, `/`, `?` and `=`
// are outside the set: an email address, a twice-encoded value or a pasted link never passes.
const TAG_VALUE = /^[\p{L}\p{N} _.:|~+,'!-]{1,100}$/u;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// 7 to 15 digits once the separators are gone. Ad platforms' own campaign numbers are longer (Meta's
// are 18 digits) and a date is allowed by name; a shorter numeric id belongs in utm_id. Letters stay,
// so `promo_2026_10_14` still passes.
export function looksLikePhone(value: string): boolean {
  if (ISO_DATE.test(value)) return false;
  return /^\d{7,15}$/.test(value.replace(/[\s().+\-_|:,]/g, ''));
}

function checked(raw: string | null, pattern: RegExp): string | null {
  if (raw === null) return null;
  const value = raw.trim();
  return pattern.test(value) ? value : null;
}

interface CampaignQueryOptions {
  /** Leave the Google Ads click ids out (a browser that chose "Do Not Sell"). */
  dropClickIds?: boolean;
}

/**
 * The campaign tags of `search` that are safe to send to Google Analytics, as a query string that
 * starts with `?`, or '' when there are none. The result is rebuilt from the checked values: first
 * value per key, fixed key order, encoded again.
 */
export function safeCampaignQuery(search: string, options: CampaignQueryOptions = {}): string {
  const params = new URLSearchParams(search);
  const kept: string[] = [];
  const keep = (key: string, value: string | null) => {
    if (value !== null) kept.push(`${key}=${encodeURIComponent(value)}`);
  };

  if (!options.dropClickIds) {
    for (const key of CLICK_ID_KEYS) keep(key, checked(params.get(key), CLICK_ID));
  }
  for (const key of TAG_KEYS) {
    const value = checked(params.get(key), TAG_VALUE);
    keep(key, value !== null && looksLikePhone(value) ? null : value);
  }
  keep(CAMPAIGN_ID_KEY, checked(params.get(CAMPAIGN_ID_KEY), CAMPAIGN_ID));

  return kept.length ? `?${kept.join('&')}` : '';
}

const withoutWww = (hostname: string) => hostname.toLowerCase().replace(/^www\./, '');

function cameFromThisSite(referrer: string, hostname: string): boolean {
  if (!referrer) return false;
  try {
    return withoutWww(new URL(referrer).hostname) === withoutWww(hostname);
  } catch {
    return false;
  }
}

interface LandingEnvironment {
  search: string;
  referrer: string;
  hostname: string;
  pathname: string;
  /** Raw value stored under CONSENT_STORAGE_KEY, or null. */
  storedChoice: string | null;
}

/**
 * The tags the visitor arrived with. Empty when they came from one of this site's own pages: the
 * site's own promo links carry utm tags for the first-party records, and passing those on would
 * hand a paid visit's credit to "store".
 */
export function landingCampaignQuery({ search, referrer, hostname, pathname, storedChoice }: LandingEnvironment): string {
  // A visit that starts on a private page sends no tags, not even later from a public page: the tags of
  // a booking or account link would tie this browser to that private page.
  if (PRIVATE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return '';
  if (cameFromThisSite(referrer, hostname)) return '';
  return safeCampaignQuery(search, { dropClickIds: storedChoice === 'do-not-sell' });
}

function readLandingQuery(): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return '';
  try {
    let storedChoice: string | null = null;
    try {
      storedChoice = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    } catch {
      // storage blocked
    }
    return landingCampaignQuery({
      search: window.location.search,
      referrer: document.referrer,
      hostname: window.location.hostname,
      pathname: window.location.pathname,
      storedChoice,
    });
  } catch {
    return '';
  }
}

/**
 * Read once, when the app loads, from the address the visitor arrived on. Later in-site navigation
 * never changes it, so a tag on one of the site's own links is not passed on.
 */
export const LANDING_QUERY = readLandingQuery();

// ---- Shared with the inline script in index.html --------------------------------------------
// That script resets GA4's page address on every history change, and the site changes history on
// load (it removes the lead token from the address bar). Without this state the reset wipes the
// landing tags before the first hits go out. Both sides read it; only the page-view code clears it.

const SHARED_STATE_KEY = '__llLandingTags';

interface LandingTagsState {
  query: string;
  pending: boolean;
}

function sharedState(): LandingTagsState | null {
  if (typeof window === 'undefined') return null;
  const state = (window as unknown as Record<string, unknown>)[SHARED_STATE_KEY] as LandingTagsState | null | undefined;
  if (!state || typeof state.query !== 'string' || !state.query.startsWith('?')) return null;
  return state;
}

/** The landing tags while the first page view has not gone out yet, else ''. */
export function pendingLandingQuery(): string {
  const state = sharedState();
  return state && state.pending ? state.query : '';
}

/** The first page view has gone out (or the visit started on a private page): stop adding the tags. */
export function markLandingQuerySent(): void {
  const state = sharedState();
  if (state) state.pending = false;
}

if (typeof window !== 'undefined' && LANDING_QUERY) {
  try {
    (window as unknown as Record<string, unknown>)[SHARED_STATE_KEY] = { query: LANDING_QUERY, pending: true };
  } catch {
    // a frozen window: index.html then keeps its old behaviour
  }
}
