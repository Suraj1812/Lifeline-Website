/**
 * Attribution rules shared by the website (services/attributionSnapshot.ts) and the server
 * (functions/src/utils/attribution.ts, api/journeyApi.ts). One copy, imported by both sides, so
 * the browser and the server never disagree about what counts as a new source.
 *
 * Pure: no Firebase, no browser APIs.
 */

/** Ad click ids kept for 90 days (G design §5.2). Other networks stay on the journey events only. */
export const CLICK_ID_PARAMS = ["gclid", "gbraid", "wbraid", "fbclid", "msclkid"] as const;
export type ClickIdParam = (typeof CLICK_ID_PARAMS)[number];
export type ClickIds = Partial<Record<ClickIdParam, string>>;
export const CLICK_ID_TTL_MS = 90 * 24 * 60 * 60 * 1000;
export const MAX_ATTRIBUTION_VALUE_LENGTH = 300;

export interface Utm {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
}

/** What the browser sends with a conversion. Synchronous to build, no network call. */
export interface AttributionSnapshot {
  source: "client";
  status: "captured" | "missing";
  visitorId?: string;
  sessionId?: string;
  utm?: Utm;
  clickIds?: ClickIds;
  landingPath?: string;
  referrerHost?: string;
  consentLabel?: string;
  capturedAt: string;
}

/** One source of a visit: where a visitor came from at a point in time. */
export interface Touch {
  channel: string;
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  clickIds?: ClickIds;
  landingPath?: string;
  referrerHost?: string;
  at: string;
}

/** Where a person first came from, stored once on their lead (G1b-1; FIRST_TOUCH_FIELDS). */
export interface LeadAttribution {
  source: "client" | "server";
  firstTouch?: Touch;
  visitorId?: string;
  sessionId?: string;
  verified?: boolean;
  capturedAt: string;
}

/**
 * Hosts that never count as a source: payment pages, sign-in pages and our own sites. A visitor
 * who comes back from Stripe or Google sign-in did not arrive from a new channel.
 */
const IGNORED_HOST_PATTERNS: RegExp[] = [
  /(^|\.)stripe\.com$/,
  /(^|\.)paypal\.com$/,
  /^accounts\.google\.[a-z.]+$/,
  /^appleid\.apple\.com$/,
  /(^|\.)atlifeline\.org$/,
  /(^|\.)lifelineinstitute(-[a-z0-9-]+)?\.web\.app$/,
  /\.firebaseapp\.com$/,
  /^localhost$/,
  /^127\.0\.0\.1$/,
];

export function normaliseHost(host: string | undefined | null): string | undefined {
  if (typeof host !== "string") return undefined;
  const value = host.trim().toLowerCase().replace(/^www\./, "");
  return value && value.length <= 253 ? value : undefined;
}

export function isIgnoredTouchHost(host: string | undefined | null): boolean {
  const value = normaliseHost(host);
  return !!value && IGNORED_HOST_PATTERNS.some((pattern) => pattern.test(value));
}

/** The referrer host that counts as a source, or undefined (none, unparsable, or ignored). */
export function sourceReferrerHost(referrer: string | undefined | null): string | undefined {
  if (!referrer) return undefined;
  try {
    const host = normaliseHost(new URL(referrer).hostname);
    return host && !isIgnoredTouchHost(host) ? host : undefined;
  } catch {
    return undefined;
  }
}

const CLICK_NETWORK: Record<ClickIdParam, string> = {
  gclid: "google",
  gbraid: "google",
  wbraid: "google",
  fbclid: "facebook",
  msclkid: "bing",
};

/** Same priority as the site's deriveChannel: UTM source, then click id, then referrer, then direct. */
export function channelFor(input: { utmSource?: string; clickIds?: ClickIds; referrerHost?: string }): string {
  if (input.utmSource) return input.utmSource.toLowerCase().slice(0, 100);
  const firstClick = CLICK_ID_PARAMS.find((key) => input.clickIds?.[key]);
  if (firstClick) return `${CLICK_NETWORK[firstClick]}/paid`;
  const host = normaliseHost(input.referrerHost);
  if (host) {
    if (/facebook|instagram|fb\.me/.test(host)) return "facebook/organic";
    if (/(^|\.)google\./.test(host)) return "google/organic";
    if (/bing\.|duckduckgo|yahoo/.test(host)) return "search/organic";
    if (/(^|\.)t\.co$|twitter|(^|\.)x\.com$/.test(host)) return "twitter/organic";
    if (/youtube/.test(host)) return "youtube";
    if (/linkedin/.test(host)) return "linkedin/organic";
    return `referral:${host}`;
  }
  return "direct";
}

/** A touch is "non-direct" when it names a campaign, an ad click or a referring site. */
export function isNonDirectTouch(touch: Pick<Touch, "source" | "clickIds" | "referrerHost">): boolean {
  return !!touch.source || CLICK_ID_PARAMS.some((key) => !!touch.clickIds?.[key]) || !!normaliseHost(touch.referrerHost);
}

/** Builds a touch from a snapshot. Returns undefined when the snapshot holds no source data at all. */
export function touchFromSnapshot(snapshot: AttributionSnapshot | undefined | null): Touch | undefined {
  if (!snapshot || snapshot.status !== "captured") return undefined;
  const utm = snapshot.utm ?? {};
  const touch: Touch = {
    channel: channelFor({ utmSource: utm.source, clickIds: snapshot.clickIds, referrerHost: snapshot.referrerHost }),
    at: snapshot.capturedAt,
  };
  if (utm.source) touch.source = utm.source;
  if (utm.medium) touch.medium = utm.medium;
  if (utm.campaign) touch.campaign = utm.campaign;
  if (utm.content) touch.content = utm.content;
  if (utm.term) touch.term = utm.term;
  if (snapshot.clickIds && Object.keys(snapshot.clickIds).length > 0) touch.clickIds = snapshot.clickIds;
  if (snapshot.landingPath) touch.landingPath = snapshot.landingPath;
  if (snapshot.referrerHost) touch.referrerHost = snapshot.referrerHost;
  return touch;
}
