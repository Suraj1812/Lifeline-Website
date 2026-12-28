/**
 * Browser details that let Meta match a server-sent workshop registration to the visitor who saw our
 * ads (the server half of the Meta pixel). Saved on the registration as `adMatch`; the
 * metaCapiWorkshopRegistration function reads them. A "Do not sell" / "Essential only" choice (stored or
 * made on this page while storage is blocked) or Global Privacy Control saves only
 * `{ optedOut: true }`, and the server then sends nothing.
 */
import { readStoredDecision } from '@/contexts/ConsentContext';
import { FBC_PATTERN, FBP_PATTERN, fbcFromClick } from '@/functions/src/shared/metaMatchRules';

export interface MetaMatchFields {
  optedOut?: true;
  fbp?: string;
  fbc?: string;
  userAgent?: string;
  /** The site that wrote the registration; the server sends only the live site's. */
  host?: string;
}

const NO_CHOICES = new Set(['do-not-sell', 'essential-only']);
const CLICK_MAP_KEY = 'll_click_map'; // services/attributionSnapshot.ts: { fbclid: { v, at } }

function readCookie(cookies: string, name: string): string {
  for (const part of cookies.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return '';
}

export interface MetaMatchInput {
  cookies: string;
  userAgent: string;
  choice: string | null;
  gpc: boolean;
  host: string;
  /** The stored click map's fbclid entry, if any. */
  fbclid?: { v?: unknown; at?: unknown } | null;
  nowMs: number;
}

/** Pure: builds the fields from the given browser values. No undefined values (Firestore rejects them). */
export function metaMatchFields(input: MetaMatchInput): MetaMatchFields {
  if ((input.choice && NO_CHOICES.has(input.choice)) || input.gpc) return { optedOut: true };
  const fields: MetaMatchFields = {};
  const fbp = readCookie(input.cookies, '_fbp');
  if (FBP_PATTERN.test(fbp)) fields.fbp = fbp;
  const fbcCookie = readCookie(input.cookies, '_fbc');
  const fbc = FBC_PATTERN.test(fbcCookie) ? fbcCookie : fbcFromClick(input.fbclid?.v, input.fbclid?.at, input.nowMs);
  if (fbc) fields.fbc = fbc;
  const userAgent = (input.userAgent || '').slice(0, 512);
  if (userAgent) fields.userAgent = userAgent;
  const host = (input.host || '').toLowerCase().slice(0, 253);
  if (host) fields.host = host;
  return fields;
}

/** Never throws: blocked storage or cookies give fewer fields, never a failed registration. */
export function getMetaMatchFields(): MetaMatchFields {
  try {
    let choice: string | null = null;
    try { choice = readStoredDecision(); } catch { choice = null; }
    let gpc = false;
    try { gpc = (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true; } catch { gpc = false; }
    let cookies = '';
    try { cookies = document.cookie || ''; } catch { cookies = ''; }
    let fbclid: MetaMatchInput['fbclid'] = null;
    try {
      const raw = window.localStorage.getItem(CLICK_MAP_KEY);
      fbclid = raw ? (JSON.parse(raw) as Record<string, MetaMatchInput['fbclid']>).fbclid ?? null : null;
    } catch { fbclid = null; }
    return metaMatchFields({
      cookies, userAgent: navigator.userAgent || '', choice, gpc, host: window.location.hostname, fbclid, nowMs: Date.now(),
    });
  } catch {
    return {};
  }
}
