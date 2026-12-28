/**
 * Journey session management for anonymous and identified visitor tracking.
 *
 * Sessions use a UUID stored in localStorage with a 30-min inactivity timeout.
 * Cookie backup (_ll_sid) on atlifeline.org domain for cross-tab persistence.
 * Safari ITP limits script-writable cookies to 7 days — server-set HttpOnly
 * cookie from /api/journey/identify bypasses this for longer persistence.
 * A separate long-lived visitor ID (getOrCreateVisitorId) links visits across sessions.
 */

const SESSION_STORAGE_KEY = 'll_session_id';
const SESSION_TIMESTAMP_KEY = 'll_session_last_active';
const IDENTITY_STORAGE_KEY = 'll_identity';
const UTM_STORAGE_KEY = 'll_utm_params';
const CLICKID_STORAGE_KEY = 'll_click_ids';
const SESSION_COOKIE_NAME = '_ll_sid';
const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const COOKIE_MAX_AGE_DAYS = 7; // Safari ITP limit for script-writable cookies
const VISITOR_STORAGE_KEY = 'lifeline_visitor_id';
const VISITOR_COOKIE_NAME = 'lifeline_vid';
const VISITOR_COOKIE_MAX_AGE_DAYS = 365;
const VISITOR_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Visitor ID for this page load — keeps it stable when storage is blocked
let pageVisitorId: string | null = null;
let hasRefreshedVisitorCookie = false;

interface StoredIdentity {
  leadId?: string;
  email?: string;
  userId?: string;
  confidence?: 'hard' | 'medium' | 'soft';
}

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for older browsers
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function setCookie(name: string, value: string, days: number): void {
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)};expires=${expires};path=/;SameSite=Lax`;
}

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Get or create a session ID. Returns existing session if within timeout,
 * otherwise creates a new one. Checks localStorage first, falls back to cookie.
 */
export function getOrCreateSessionId(): string {
  return getOrCreateSession().id;
}

/**
 * Same as getOrCreateSessionId, and also says whether this call started a new session
 * (so session_started is sent once per session, not on every full page load).
 */
export function getOrCreateSession(): { id: string; isNew: boolean } {
  const now = Date.now();

  // Check localStorage first
  const existingId = localStorage.getItem(SESSION_STORAGE_KEY);
  const lastActive = localStorage.getItem(SESSION_TIMESTAMP_KEY);

  if (existingId && lastActive) {
    const elapsed = now - parseInt(lastActive, 10);
    if (elapsed < SESSION_TIMEOUT_MS) {
      touchSession();
      return { id: existingId, isNew: false };
    }
  }

  // Fallback: check cookie (survives localStorage clearing)
  const cookieId = getCookie(SESSION_COOKIE_NAME);
  if (cookieId && !existingId) {
    localStorage.setItem(SESSION_STORAGE_KEY, cookieId);
    touchSession();
    return { id: cookieId, isNew: false };
  }

  // Create new session
  const newId = generateUUID();
  localStorage.setItem(SESSION_STORAGE_KEY, newId);
  touchSession();
  setCookie(SESSION_COOKIE_NAME, newId, COOKIE_MAX_AGE_DAYS);
  return { id: newId, isNew: true };
}

/**
 * Read the current session ID without creating, restoring or extending it.
 * Returns null when there is no session or it has timed out. Never throws.
 */
export function peekSessionId(): string | null {
  try {
    const existingId = localStorage.getItem(SESSION_STORAGE_KEY);
    const lastActive = localStorage.getItem(SESSION_TIMESTAMP_KEY);
    if (!existingId || !lastActive) return null;
    return Date.now() - parseInt(lastActive, 10) < SESSION_TIMEOUT_MS ? existingId : null;
  } catch {
    return null;
  }
}

export function isValidVisitorId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 64 && VISITOR_ID_PATTERN.test(value);
}

/**
 * Get or create the long-lived first-party visitor ID.
 *
 * Unlike the 30-minute session ID, it survives across visits (localStorage plus
 * a 365-day cookie) so a reader who converts on a later visit can be credited.
 * The cookie restores the ID when localStorage was cleared. Never throws: when
 * storage is blocked, the ID lives in memory for this page load.
 */
export function getOrCreateVisitorId(): string {
  let stored: string | null = null;
  let fromCookie: string | null = null;
  try { stored = localStorage.getItem(VISITOR_STORAGE_KEY); } catch { /* storage blocked */ }
  try { fromCookie = getCookie(VISITOR_COOKIE_NAME); } catch { /* cookies blocked */ }

  const visitorId = [stored, fromCookie, pageVisitorId].find(isValidVisitorId) ?? generateUUID();
  pageVisitorId = visitorId;

  if (stored !== visitorId) {
    try { localStorage.setItem(VISITOR_STORAGE_KEY, visitorId); } catch { /* storage blocked */ }
  }
  // Rewrite the cookie once per page load so its expiry rolls from the latest visit
  if (fromCookie !== visitorId || !hasRefreshedVisitorCookie) {
    try {
      const expires = new Date(Date.now() + VISITOR_COOKIE_MAX_AGE_DAYS * 24 * 60 * 60 * 1000).toUTCString();
      const secure = window.location.protocol === 'https:' ? ';Secure' : '';
      document.cookie = `${VISITOR_COOKIE_NAME}=${encodeURIComponent(visitorId)};expires=${expires};path=/;SameSite=Lax${secure}`;
      hasRefreshedVisitorCookie = true;
    } catch { /* cookies blocked */ }
  }
  return visitorId;
}

/**
 * Keep the visitor id the server sends back (its HttpOnly cookie outlives Safari's 7-day script
 * storage). Ignores anything that is not a valid visitor id. Never throws.
 */
export function adoptVisitorId(visitorId: unknown): void {
  if (!isValidVisitorId(visitorId)) return;
  pageVisitorId = visitorId;
  hasRefreshedVisitorCookie = false;
  try { localStorage.setItem(VISITOR_STORAGE_KEY, visitorId); } catch { /* storage blocked */ }
  getOrCreateVisitorId(); // rewrites the script cookie with the kept id
}

/**
 * Update the last activity timestamp to keep the session alive.
 */
export function touchSession(): void {
  localStorage.setItem(SESSION_TIMESTAMP_KEY, Date.now().toString());
}

/**
 * Get stored identity (leadId, email, userId) from localStorage.
 */
export function getStoredIdentity(): StoredIdentity | null {
  const raw = localStorage.getItem(IDENTITY_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredIdentity;
  } catch {
    return null;
  }
}

/**
 * Persist identity in localStorage after successful identification.
 */
export function setIdentity(identity: StoredIdentity): void {
  const existing = getStoredIdentity();
  const merged = { ...existing, ...identity };
  localStorage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify(merged));
}

/**
 * Extract Lifeline Tracking Token (LLT) from URL query params.
 * Strips it from the URL after capture via history.replaceState.
 * The LLT is NOT trusted until verified server-side via /api/journey/identify.
 */
export function captureLLTFromUrl(): string | null {
  const url = new URL(window.location.href);
  const llt = url.searchParams.get('llt');
  if (!llt) return null;

  // Strip LLT from visible URL without triggering navigation
  url.searchParams.delete('llt');
  window.history.replaceState(window.history.state, '', url.toString());

  return llt;
}

/**
 * Extract UTM parameters from current URL.
 * On first capture (URL has UTM params), persists to sessionStorage so that
 * subsequent SPA navigations can still attribute the lead correctly.
 * Returns stored params if the current URL has no UTM params.
 */
export function captureUTMParams(): Record<string, string> {
  const url = new URL(window.location.href);
  const utmParams: Record<string, string> = {};
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

  for (const key of keys) {
    const value = url.searchParams.get(key);
    if (value) {
      // Convert utm_source → utmSource
      const camelKey = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
      utmParams[camelKey] = value;
    }
  }

  // If URL has UTM params, persist them for this session
  if (Object.keys(utmParams).length > 0) {
    try {
      sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(utmParams));
    } catch { /* storage full or disabled */ }
    return utmParams;
  }

  // No UTM in current URL — return stored params from earlier in the session
  try {
    const stored = sessionStorage.getItem(UTM_STORAGE_KEY);
    if (stored) return JSON.parse(stored) as Record<string, string>;
  } catch { /* parse error or storage disabled */ }

  return utmParams;
}

// Click-ID → network map. Ad platforms auto-append these params on ad clicks
// even when the marketing link carries no utm_* tags.
const CLICK_ID_KEYS: Record<string, string> = {
  fbclid: 'facebook',
  gclid: 'google',
  gbraid: 'google',
  wbraid: 'google',
  msclkid: 'bing',
  ttclid: 'tiktok',
  twclid: 'twitter',
  li_fat_id: 'linkedin',
  epik: 'pinterest',
  sccid: 'snapchat',
};

/**
 * Capture ad-platform click IDs from the current URL (fbclid, gclid, …).
 * Persisted to sessionStorage so SPA navigations keep first-touch attribution.
 * Returns { clickId, clickNetwork } or {} if none present.
 */
export function captureClickIds(): { clickId?: string; clickNetwork?: string } {
  const url = new URL(window.location.href);
  for (const [param, network] of Object.entries(CLICK_ID_KEYS)) {
    const value = url.searchParams.get(param);
    if (value) {
      const result = { clickId: value.slice(0, 300), clickNetwork: network };
      try {
        sessionStorage.setItem(CLICKID_STORAGE_KEY, JSON.stringify(result));
      } catch { /* storage full or disabled */ }
      return result;
    }
  }

  // No click ID in current URL — return stored value from earlier in the session
  try {
    const stored = sessionStorage.getItem(CLICKID_STORAGE_KEY);
    if (stored) return JSON.parse(stored) as { clickId?: string; clickNetwork?: string };
  } catch { /* parse error or storage disabled */ }

  return {};
}

/**
 * Best-effort channel inference for first-touch when there's no UTM.
 * Priority: explicit UTM source > click-ID network > referrer host > direct.
 */
export function deriveChannel(
  referrer: string | undefined,
  utmSource: string | undefined,
  clickNetwork: string | undefined
): string {
  if (utmSource) return utmSource.toLowerCase();
  if (clickNetwork) return `${clickNetwork}/paid`;
  if (referrer) {
    try {
      const host = new URL(referrer).hostname.replace(/^www\./, '');
      if (/facebook|instagram|fb\.me|l\.facebook/.test(host)) return 'facebook/organic';
      if (/google\./.test(host)) return 'google/organic';
      if (/bing\.|duckduckgo|yahoo/.test(host)) return 'search/organic';
      if (/t\.co|twitter|x\.com/.test(host)) return 'twitter/organic';
      if (/youtube/.test(host)) return 'youtube';
      if (/linkedin/.test(host)) return 'linkedin/organic';
      if (host.includes('atlifeline.org')) return 'internal';
      return `referral:${host}`;
    } catch { /* fall through to direct */ }
  }
  return 'direct'; // no referrer, no params → typed, bookmarked, or dark-social (SMS/app share)
}

/**
 * Detect device type from user agent.
 */
export function getDeviceType(): 'desktop' | 'mobile' | 'tablet' {
  const ua = navigator.userAgent.toLowerCase();
  if (/tablet|ipad|playbook|silk/.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android.*mobile|windows phone/.test(ua)) return 'mobile';
  return 'desktop';
}

/**
 * Check if the user has consented to analytics tracking.
 * Returns true if no consent mechanism is implemented (opt-out model)
 * or if consent was explicitly given.
 */
export function getConsentState(): boolean {
  // Check for common cookie consent keys
  const consent = localStorage.getItem('ll_analytics_consent');
  if (consent === 'false') return false;
  // If no explicit opt-out, default to true (opt-out model)
  return true;
}

/**
 * Sanitize a URL by stripping PII-bearing query parameters.
 */
export function sanitizePageUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const piiParams = ['email', 'phone', 'token', 'password', 'ssn', 'secret', 'key', 'auth'];
    for (const param of piiParams) {
      if (parsed.searchParams.has(param)) {
        parsed.searchParams.set(param, '[REDACTED]');
      }
    }
    return parsed.toString();
  } catch {
    return url;
  }
}
