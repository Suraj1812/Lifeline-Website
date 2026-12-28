/**
 * Measurement for server-rendered Lifeline Blog pages.
 *
 * Runs inside the small site-chrome bundle, not the React SPA, so it must not
 * depend on React, the router or any context. Blog events go to their own
 * collection through POST /api/journey/blog-events, never the journey event
 * stream, so existing journey dashboards are unchanged. They never create or
 * extend an SPA journey session (the session id is read-only); the long-lived
 * visitorId is what joins a reader to a later conversion.
 */

import { getConsentState, getOrCreateVisitorId, isValidVisitorId, peekSessionId } from '@/services/journeySession';

export type BlogAiSource = 'chatgpt' | 'perplexity' | 'gemini' | 'copilot' | 'claude';
// Mirrors BlogCtaType in types/blog.ts, plus 'share'
type BlogTrackedCtaType = 'kyh' | 'program' | 'quiz' | 'workshop' | 'product' | 'share';
export type BlogCtaPlacement = 'sidebar' | 'inline' | 'end' | 'mobile-bar' | 'design' | 'share';
type BlogEventType = 'view' | 'scroll' | 'cta' | 'signup' | 'share' | 'conversion';
export type BlogConversionKind = 'kyh_booking' | 'quiz_lead';

interface BlogEvent {
  type: BlogEventType;
  articleId?: string; // every event except a conversion
  kind?: BlogConversionKind;
  refId?: string;
  depth?: 25 | 50 | 75 | 100;
  ctaType?: BlogTrackedCtaType;
  placement?: BlogCtaPlacement;
  destination?: string;
  aiSource?: BlogAiSource;
  referrerHost?: string;
  utm?: Record<string, string>;
}

// import.meta.env is undefined outside Vite (node unit tests); Vite still inlines the value
function readApiBaseUrl(): string {
  try {
    return import.meta.env.VITE_API_URL || '/api';
  } catch {
    return '/api';
  }
}

// Limits and enums mirror the strict validation in functions/src/api/journeyApi.ts: one invalid
// event refuses the whole batch there, so anything that would fail is dropped here instead.
const EVENTS_URL = `${readApiBaseUrl()}/journey/blog-events`;
const FLUSH_DELAY_MS = 10000;
const MAX_BATCH_SIZE = 10;
const MAX_EVENTS_PER_REQUEST = 25;
const MAX_QUEUED_EVENTS = 100;
const MAX_DESTINATION_LENGTH = 200;
const MAX_UTM_LENGTH = 100;
const ARTICLE_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const REF_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const CONVERSION_KINDS = new Set<string>(['kyh_booking', 'quiz_lead']);
const HOSTNAME_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/;
const CTA_TYPES = new Set<string>(['kyh', 'program', 'quiz', 'workshop', 'product', 'share']);
const CTA_PLACEMENTS = new Set<string>(['sidebar', 'inline', 'end', 'mobile-bar', 'design', 'share']);
const SCROLL_DEPTHS = new Set<number>([25, 50, 75, 100]);
const PII_PARAMS = ['email', 'phone', 'token', 'password', 'ssn', 'secret', 'key', 'auth', 'llt'];
const UTM_KEYS: Array<[string, string]> = [['utm_source', 'source'], ['utm_medium', 'medium'], ['utm_campaign', 'campaign']];

// Host (or host + path prefix) → assistant. A host matches itself and its subdomains.
const AI_SOURCES: Array<{ host: string; pathPrefix?: string; source: BlogAiSource }> = [
  { host: 'chatgpt.com', source: 'chatgpt' },
  { host: 'chat.openai.com', source: 'chatgpt' },
  { host: 'perplexity.ai', source: 'perplexity' },
  { host: 'gemini.google.com', source: 'gemini' },
  { host: 'bard.google.com', source: 'gemini' },
  { host: 'copilot.microsoft.com', source: 'copilot' },
  { host: 'bing.com', pathPrefix: '/chat', source: 'copilot' },
  { host: 'claude.ai', source: 'claude' },
];
const AI_SOURCE_NAMES = new Set<BlogAiSource>(['chatgpt', 'perplexity', 'gemini', 'copilot', 'claude']);

let queue: BlogEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let hasLifecycleListeners = false;
const sentOncePerPage = new Set<string>();

function parseUrlLike(value: string): URL | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
}

function matchAiSource(url: URL | null): BlogAiSource | null {
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, '');
  const match = AI_SOURCES.find(rule =>
    (host === rule.host || host.endsWith(`.${rule.host}`))
    && (!rule.pathPrefix || url.pathname === rule.pathPrefix || url.pathname.startsWith(`${rule.pathPrefix}/`)));
  return match?.source ?? null;
}

/**
 * Classify a visit from an AI assistant by its referrer or utm_source
 * (e.g. ChatGPT appends utm_source=chatgpt.com). Returns null for anything else.
 */
export function classifyAiSource(referrer: string, utmSource: string | null): BlogAiSource | null {
  const fromReferrer = /^https?:\/\//i.test(referrer.trim()) ? matchAiSource(parseUrlLike(referrer)) : null;
  if (fromReferrer) return fromReferrer;
  if (!utmSource) return null;
  const name = utmSource.trim().toLowerCase();
  if (AI_SOURCE_NAMES.has(name as BlogAiSource)) return name as BlogAiSource;
  return matchAiSource(parseUrlLike(name));
}

function isTrackingAllowed(): boolean {
  try {
    return getConsentState();
  } catch {
    return true; // storage blocked: no opt-out can have been stored (opt-out model)
  }
}

function currentUrl(): URL | null {
  try {
    return new URL(window.location.href);
  } catch {
    return null;
  }
}

function landingUtm(url: URL | null): Record<string, string> | undefined {
  if (!url) return undefined;
  const utm: Record<string, string> = {};
  for (const [param, key] of UTM_KEYS) {
    const value = url.searchParams.get(param);
    if (value) utm[key] = value.slice(0, MAX_UTM_LENGTH);
  }
  return Object.keys(utm).length > 0 ? utm : undefined;
}

// Host only, never the full referrer: its path and query can carry PII
function referrerHost(referrer: string): string | undefined {
  try {
    const host = referrer ? new URL(referrer).hostname.toLowerCase() : '';
    return host.length <= 255 && HOSTNAME_PATTERN.test(host) ? host : undefined;
  } catch {
    return undefined;
  }
}

// Keep the destination useful for reports while redacting PII-bearing query params
function cleanDestination(destination: string): string {
  const trimmed = destination.trim();
  if (!/^(\/|https?:\/\/)/i.test(trimmed)) return trimmed.slice(0, MAX_DESTINATION_LENGTH); // e.g. a share network name
  try {
    const url = new URL(trimmed, window.location.href);
    for (const param of PII_PARAMS) {
      if (url.searchParams.has(param)) url.searchParams.set(param, '[REDACTED]');
    }
    const isRelative = trimmed.startsWith('/') && !trimmed.startsWith('//');
    return (isRelative ? `${url.pathname}${url.search}${url.hash}` : url.toString()).slice(0, MAX_DESTINATION_LENGTH);
  } catch {
    return trimmed.slice(0, MAX_DESTINATION_LENGTH);
  }
}

function isSendable(event: BlogEvent): boolean {
  if (event.type === 'conversion') return CONVERSION_KINDS.has(event.kind ?? '') && REF_ID_PATTERN.test(event.refId ?? '');
  if (!ARTICLE_ID_PATTERN.test(event.articleId ?? '')) return false;
  if (event.type === 'scroll') return SCROLL_DEPTHS.has(event.depth ?? 0);
  if (event.type === 'cta' || event.type === 'share') {
    return CTA_TYPES.has(event.ctaType ?? '') && CTA_PLACEMENTS.has(event.placement ?? '')
      && (event.type === 'share') === (event.ctaType === 'share');
  }
  return true;
}

function listenForPageExit(): void {
  if (hasLifecycleListeners) return;
  hasLifecycleListeners = true;
  // pagehide covers bfcache and mobile tab closes; visibilitychange covers tab switches
  window.addEventListener('pagehide', () => flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
}

function send(events: BlogEvent[]): void {
  const visitorId = getOrCreateVisitorId();
  const sessionId = peekSessionId();
  const payload = JSON.stringify({
    events: events.map(event => ({ ...event, visitorId, ...(isValidVisitorId(sessionId) ? { sessionId } : {}) })),
  });

  if (typeof navigator.sendBeacon === 'function'
    && navigator.sendBeacon(EVENTS_URL, new Blob([payload], { type: 'application/json' }))) {
    return;
  }
  fetch(EVENTS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true })
    .catch(() => {
      // Re-queue on failure (best effort, bounded)
      queue = [...events, ...queue].slice(0, MAX_QUEUED_EVENTS);
    });
}

function flush(): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  try {
    while (queue.length > 0) {
      send(queue.splice(0, MAX_EVENTS_PER_REQUEST));
    }
  } catch {
    // Tracking must never break the page
  }
}

function enqueue(event: BlogEvent, options: { immediately?: boolean; oncePerPageKey?: string } = {}): void {
  try {
    if (!isTrackingAllowed() || !isSendable(event)) return;
    if (options.oncePerPageKey) {
      if (sentOncePerPage.has(options.oncePerPageKey)) return;
      sentOncePerPage.add(options.oncePerPageKey);
    }
    listenForPageExit();
    queue.push(event);
    if (queue.length > MAX_QUEUED_EVENTS) queue = queue.slice(-MAX_QUEUED_EVENTS);

    // Clicks usually navigate away, so send them straight away
    if (options.immediately || queue.length >= MAX_BATCH_SIZE) {
      flush();
    } else if (!flushTimer) {
      flushTimer = setTimeout(flush, FLUSH_DELAY_MS);
    }
  } catch {
    // Tracking must never break the page
  }
}

export function trackBlogPageView(p: { articleId: string; slug: string; category: string }): void {
  try {
    const url = currentUrl();
    const referrer = document.referrer || '';
    const aiSource = classifyAiSource(referrer, url?.searchParams.get('utm_source') ?? null);
    const host = referrerHost(referrer);
    const utm = landingUtm(url);
    enqueue({
      type: 'view',
      articleId: p.articleId,
      ...(aiSource ? { aiSource } : {}),
      ...(host ? { referrerHost: host } : {}),
      ...(utm ? { utm } : {}),
    }, { oncePerPageKey: `view:${p.articleId}` });
  } catch {
    // Tracking must never break the page
  }
}

export function trackBlogScroll(p: { articleId: string; depth: 25 | 50 | 75 | 100 }): void {
  enqueue({ type: 'scroll', articleId: p.articleId, depth: p.depth }, { oncePerPageKey: `scroll:${p.articleId}:${p.depth}` });
}

export function trackBlogCta(p: {
  articleId: string;
  ctaType: BlogTrackedCtaType;
  placement: BlogCtaPlacement;
  destination: string;
}): void {
  try {
    enqueue({
      type: p.ctaType === 'share' ? 'share' : 'cta',
      articleId: p.articleId,
      ctaType: p.ctaType,
      placement: p.placement,
      destination: cleanDestination(p.destination),
    }, { immediately: true });
  } catch {
    // Tracking must never break the page
  }
}

/** Call after /api/forms/submit succeeds (that request creates the lead); this only counts the signup per article. */
export function trackBlogEmailSignup(p: { articleId: string }): void {
  enqueue({ type: 'signup', articleId: p.articleId }, { immediately: true });
}

/**
 * Call from the SPA once a KYH booking or an assessment lead exists. The claim goes out on its own
 * straight away (the server allows two per request); the server checks the booking or lead before
 * storing it, and the nightly stats credit every article this visitor read beforehand.
 */
export function recordBlogConversion(p: { kind: BlogConversionKind; refId: string }): void {
  try {
    const event: BlogEvent = { type: 'conversion', kind: p.kind, refId: p.refId };
    const key = `conversion:${p.kind}:${p.refId}`;
    if (!isTrackingAllowed() || !isSendable(event) || sentOncePerPage.has(key)) return;
    sentOncePerPage.add(key);
    send([event]);
  } catch {
    // Tracking must never break the page
  }
}
