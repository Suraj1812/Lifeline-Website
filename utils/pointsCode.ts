// Wellness Points codes ("WP-" + 8 characters, made by the server's pointsLedgerService) work only
// for the signed-in person who redeemed them. These helpers let the store and the enrol page tell
// people to sign in with their App phone number, and bring the code back after sign-in.
//
// The messages depend only on the code's shape, never on who owns it, so they reveal nothing
// about whether a code is real (the server's refusal stays generic on purpose).
import { COUNTRY_CODES } from '../constants/countryCodes';

/** The server's alphabet (functions/src/services/pointsLedgerService.ts POINTS_CODE_ALPHABET). */
const POINTS_CODE = /^WP-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/i;

export function isPointsCode(code: unknown): boolean {
  return typeof code === 'string' && POINTS_CODE.test(code.trim());
}

export const POINTS_SIGN_IN_MESSAGE =
  'Sign in with the phone number you use in the Lifeline App to use this code.';

export const POINTS_WRONG_ACCOUNT_MESSAGE =
  'Points codes work only on the account you use in the Lifeline App. Sign in with that phone number.';

export const TOO_MANY_CHECKS_MESSAGE = 'Too many checks. Wait a minute and try again.';

/** Enrol page: its code check never says why a code is refused, so these words fit every case. */
export const POINTS_NOT_USABLE_MESSAGE =
  "This points code can't be used on this account. Points codes work only on the account you use in the Lifeline App, until they're used or expire.";

const PENDING_CODE_KEY = 'll_pending_points_code';
const ENROL_DRAFT_KEY = 'll_enrol_draft';

/** Keeps the code for this browser tab, so it can be applied once after sign-in. */
export function rememberPointsCode(code: string, path: string): void {
  try {
    sessionStorage.setItem(PENDING_CODE_KEY, JSON.stringify({ code: code.trim().toUpperCase(), path }));
  } catch {
    /* no storage: the person types the code again */
  }
}

/** The code remembered for this page, read once: it is cleared whatever happens next. */
export function takePendingPointsCode(path: string): string | null {
  try {
    const raw = sessionStorage.getItem(PENDING_CODE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { code?: unknown; path?: unknown };
    if (saved.path !== path) return null; // another page's code waits for that page
    sessionStorage.removeItem(PENDING_CODE_KEY);
    return isPointsCode(saved.code) ? (saved.code as string) : null;
  } catch {
    return null;
  }
}

export interface EnrolDraft {
  name: string;
  email: string;
  /** As the phone box stores it: "+1 5551234567". */
  phone: string;
  countryCode: string;
  digits: string;
}

/** Keeps what the person typed on an enrol page across the sign-in round trip (this tab only). */
export function saveEnrolDraft(path: string, draft: EnrolDraft): void {
  try {
    sessionStorage.setItem(ENROL_DRAFT_KEY, JSON.stringify({ path, ...draft }));
  } catch {
    /* no storage: the form starts empty, as before */
  }
}

/** The draft saved for this enrol page, read once. */
export function takeEnrolDraft(path: string): EnrolDraft | null {
  try {
    const raw = sessionStorage.getItem(ENROL_DRAFT_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<EnrolDraft> & { path?: unknown };
    if (saved.path !== path) return null;
    sessionStorage.removeItem(ENROL_DRAFT_KEY);
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    return {
      name: text(saved.name), email: text(saved.email), phone: text(saved.phone),
      countryCode: text(saved.countryCode), digits: text(saved.digits),
    };
  } catch {
    return null;
  }
}

/** The sign-in page address that brings the person back to `path`. */
export function signInPathFor(path: string): string {
  return `/login?redirect=${encodeURIComponent(path)}`;
}

/**
 * "+15551234567" (a sign-in phone) as the phone box stores it, using the site's country list,
 * longest code first ("+1" must not swallow "+12…"). Null when no listed code matches.
 */
export function splitE164Phone(e164: string): { countryCode: string; digits: string } | null {
  const value = e164.replace(/[^\d+]/g, '');
  if (!value.startsWith('+')) return null;
  const codes = Array.from(new Set(COUNTRY_CODES.map((c) => c.code))).sort((a, b) => b.length - a.length);
  const code = codes.find((c) => value.startsWith(c));
  if (!code) return null;
  const digits = value.slice(code.length);
  return digits ? { countryCode: code, digits } : null;
}
