/**
 * Where a buyer came from, captured in the browser at the moment of a conversion (G1b-1).
 *
 * getAttributionSnapshot() is synchronous, makes no network call and never throws, so a
 * checkout, booking, enrollment, registration, form or lead write can always include it. The
 * server re-checks it against lifeline_visitors and stores it on the record as `attribution`.
 *
 * - Ad click ids (gclid, gbraid, wbraid, fbclid, msclkid) live in a localStorage map for 90 days,
 *   so a buyer who clicked an ad last week is still credited. Not stored for GPC visitors.
 * - The landing page, referring site and campaign tags of each session are noted once, when the
 *   session starts, so a later page in the same visit still knows how the visit began.
 */
import {
  CLICK_ID_PARAMS,
  CLICK_ID_TTL_MS,
  MAX_ATTRIBUTION_VALUE_LENGTH,
  sourceReferrerHost,
  touchFromSnapshot,
  type AttributionSnapshot,
  type LeadAttribution,
  type ClickIds,
  type Utm,
} from '@/functions/src/shared/attributionRules';
import { captureUTMParams, getOrCreateSessionId, getOrCreateVisitorId } from '@/services/journeySession';

const CLICK_MAP_KEY = 'll_click_map';
const LANDING_KEY = 'll_session_landing';
const CONSENT_CHOICE_KEY = 'll_lp_consent';

interface StoredClick { v: string; at: number }
interface SessionLanding { sessionId: string; landingPath?: string; referrerHost?: string; utm?: Utm; at: string }

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked or full */ }
}

function isGpc(): boolean {
  try {
    return (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  } catch {
    return false;
  }
}

function clip(value: string | undefined | null): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, MAX_ATTRIBUTION_VALUE_LENGTH) : undefined;
}

/**
 * Stores any ad click id in the current address (first load, before or after the router) and
 * returns the click ids that are still inside their 90-day window. GPC visitors: nothing is
 * stored and an empty map is returned (G design C1).
 */
export function captureClickIdMap(now: number = Date.now()): ClickIds {
  if (isGpc()) return {};
  const stored = readJson<Record<string, StoredClick>>(CLICK_MAP_KEY) ?? {};
  let changed = false;
  try {
    const params = new URL(window.location.href).searchParams;
    for (const key of CLICK_ID_PARAMS) {
      const value = clip(params.get(key));
      if (value && stored[key]?.v !== value) {
        stored[key] = { v: value, at: now };
        changed = true;
      }
    }
  } catch { /* unparsable address */ }

  const live: ClickIds = {};
  const kept: Record<string, StoredClick> = {};
  for (const key of CLICK_ID_PARAMS) {
    const entry = stored[key];
    if (entry && typeof entry.v === 'string' && typeof entry.at === 'number' && now - entry.at < CLICK_ID_TTL_MS) {
      live[key] = entry.v;
      kept[key] = entry;
    } else if (entry) {
      changed = true;
    }
  }
  if (changed) writeJson(CLICK_MAP_KEY, kept);
  return live;
}

function utmFromParams(params: Record<string, string>): Utm | undefined {
  const utm: Utm = {};
  if (clip(params.utmSource)) utm.source = clip(params.utmSource);
  if (clip(params.utmMedium)) utm.medium = clip(params.utmMedium);
  if (clip(params.utmCampaign)) utm.campaign = clip(params.utmCampaign);
  if (clip(params.utmContent)) utm.content = clip(params.utmContent);
  if (clip(params.utmTerm)) utm.term = clip(params.utmTerm);
  return Object.keys(utm).length > 0 ? utm : undefined;
}

/** Notes how this session began, once per session. Safe to call on every page. */
export function noteSessionLanding(sessionId: string): SessionLanding {
  const existing = readJson<SessionLanding>(LANDING_KEY);
  if (existing && existing.sessionId === sessionId) return existing;
  let landingPath: string | undefined;
  try { landingPath = clip(window.location.pathname); } catch { /* no location */ }
  let referrerHost: string | undefined;
  try { referrerHost = sourceReferrerHost(document.referrer); } catch { /* no document */ }
  const landing: SessionLanding = { sessionId, at: new Date().toISOString() };
  if (landingPath) landing.landingPath = landingPath;
  if (referrerHost) landing.referrerHost = referrerHost;
  const utm = utmFromParams(captureUTMParams());
  if (utm) landing.utm = utm;
  writeJson(LANDING_KEY, landing);
  return landing;
}

/** The visitor's privacy choice, as a label stamped on records (G design §5.3). */
export function getConsentLabel(): string {
  if (isGpc()) return 'gpc';
  let choice: string | null = null;
  try { choice = localStorage.getItem(CONSENT_CHOICE_KEY); } catch { /* storage blocked */ }
  if (choice === 'do-not-sell') return 'do_not_sell';
  if (choice === 'essential-only') return 'essential';
  if (!choice) return 'unset';
  return choice.replace(/[^a-z0-9_-]/gi, '').slice(0, 30) || 'unset';
}

/**
 * The attribution snapshot sent with a conversion. Never throws: on any failure it returns a
 * snapshot with status "missing", so the conversion goes ahead and the gap is counted.
 */
export function getAttributionSnapshot(): AttributionSnapshot {
  const capturedAt = new Date().toISOString();
  try {
    const sessionId = getOrCreateSessionId();
    const landing = noteSessionLanding(sessionId);
    const snapshot: AttributionSnapshot = {
      source: 'client',
      status: 'captured',
      visitorId: getOrCreateVisitorId(),
      sessionId,
      capturedAt,
      consentLabel: getConsentLabel(),
    };
    // Campaign tags in the current address win over the session's first ones (a new ad click).
    const utm = utmFromParams(captureUTMParams()) ?? landing.utm;
    if (utm) snapshot.utm = utm;
    const clickIds = captureClickIdMap();
    if (Object.keys(clickIds).length > 0) snapshot.clickIds = clickIds;
    if (landing.landingPath) snapshot.landingPath = landing.landingPath;
    if (landing.referrerHost) snapshot.referrerHost = landing.referrerHost;
    return snapshot;
  } catch {
    return { source: 'client', status: 'missing', capturedAt };
  }
}

/**
 * The `attribution` field for a lead written from a PUBLIC form: `{ attribution }`, or `{}` when
 * nothing was captured (Firestore refuses undefined). Admin pages, CSV import and care partner
 * forms never call this: a staff device's visit is not the lead's.
 */
export function leadAttributionField(): { attribution?: LeadAttribution } {
  try {
    const snapshot = getAttributionSnapshot();
    if (snapshot.status !== 'captured') return {};
    const attribution: LeadAttribution = { source: 'client', capturedAt: snapshot.capturedAt };
    const firstTouch = touchFromSnapshot(snapshot);
    if (firstTouch) attribution.firstTouch = JSON.parse(JSON.stringify(firstTouch)) as LeadAttribution['firstTouch'];
    if (snapshot.visitorId) attribution.visitorId = snapshot.visitorId;
    if (snapshot.sessionId) attribution.sessionId = snapshot.sessionId;
    return { attribution };
  } catch {
    return {};
  }
}
