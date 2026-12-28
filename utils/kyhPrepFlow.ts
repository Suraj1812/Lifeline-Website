/**
 * Pure rules for the KYH prep pop-up and the return from Stripe on the CP booking page
 * (pages/booking/CpBookingFlowPage.tsx). No React and no direct window access, so node:test
 * covers every rule (utils/__tests__/kyhPrepFlow.test.ts).
 *
 * Privacy: nothing here writes a guest's name, email or phone to browser storage. The checkout
 * stash holds ids, the slot and the coupon code only. The cancel token lives ONLY in that stash,
 * never in a URL (Ruling R17): URLs reach journey events, server logs and Stripe.
 */
import { FASTING_WINDOW_MS, KYH_PREP_DIALOG, KYH_PREP_VERSION } from '@/functions/src/shared/kyhPrep';
import { formatAppointmentTime } from '@/functions/src/scheduling/venueTime';
import { parsePastedPhone } from '@/services/phoneValidation';
import { DEFAULT_COUNTRY_CODE } from '@/constants/countryCodes';
import type { CreateBookingData, EventType, PrepAcknowledgement, SchedulingProfile } from '@/types/scheduling';

export type KyhPagePhase = 'idle' | 'prep' | 'creating' | 'redirecting' | 'checkoutError';

export const KYH_CHECKOUT_STASH_KEY = 'kyh-checkout-stash';
export const CHECKOUT_ERROR_FALLBACK = "We couldn't open the payment page. Please try again.";
export const BOOKING_ERROR_FALLBACK = "We couldn't save your booking. Please check your connection and try again.";
export const BOOKING_RATE_LIMIT_MESSAGE = 'Too many tries. Please wait a few minutes and try again.';

const MAX_UTM_LENGTH = 200;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** sessionStorage, or null when the browser blocks it (private mode, disabled site data). */
export function getSessionStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

// ---------- Checkboxes, helper, warning, labels ----------

export function countTicks(fasting: boolean, app: boolean): number {
  return (fasting ? 1 : 0) + (app ? 1 : 0);
}

export function canConfirmPrep(fasting: boolean, app: boolean): boolean {
  return fasting && app;
}

/** The "Tick both boxes" helper, or null once both boxes are ticked. */
export function prepHelperText(fasting: boolean, app: boolean): string | null {
  return canConfirmPrep(fasting, app) ? null : KYH_PREP_DIALOG.helper(countTicks(fasting, app));
}

/** True when the appointment starts less than 4 hours from now (exactly 4 hours is not inside). */
export function isInsideFastingWindow(slotStartIso: string, nowMs: number): boolean {
  const start = Date.parse(slotStartIso);
  if (Number.isNaN(start)) return false;
  return start - nowMs < FASTING_WINDOW_MS;
}

interface PriceSource {
  requiresPayment?: boolean | null;
  price?: number | null;
}

/** The page's paid/free rule: a 100% coupon makes a paid event free. */
export function isPaidBooking(eventType: PriceSource, coupon: { finalPriceInCents: number } | null | undefined): boolean {
  return !!eventType.requiresPayment && (coupon?.finalPriceInCents ?? eventType.price ?? 0) > 0;
}

export function formSubmitLabel(isKyhInPersonEvent: boolean, isPaid: boolean): string {
  if (isKyhInPersonEvent) return 'Continue';
  return isPaid ? 'Proceed to Payment' : 'Book Session';
}

export function prepConfirmLabel(isPaid: boolean): string {
  return isPaid ? KYH_PREP_DIALOG.confirmPaid : KYH_PREP_DIALOG.confirmFree;
}

// ---------- Acknowledgement ----------

export type PrepAckPayload = Omit<PrepAcknowledgement, 'recordedAt'>;

export function buildPrepAcknowledgement(acceptedAt: string, language: string | null | undefined): PrepAckPayload {
  const lang = language || 'en';
  return {
    version: KYH_PREP_VERSION,
    fasting: true,
    app: true,
    acceptedAt,
    language: lang,
    translated: lang !== 'en',
  };
}

export function prepAckStorageKey(eventTypeId: string): string {
  return `kyh-prep-ack:${KYH_PREP_VERSION}:${eventTypeId}`;
}

/** The stored acceptedAt for this event type, or null. */
export function readStoredAck(storage: StorageLike | null | undefined, eventTypeId: string): string | null {
  if (!storage || !eventTypeId) return null;
  try {
    const raw = storage.getItem(prepAckStorageKey(eventTypeId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'acceptedAt' in parsed) {
      const acceptedAt = parsed.acceptedAt;
      if (typeof acceptedAt === 'string' && !Number.isNaN(Date.parse(acceptedAt))) return acceptedAt;
    }
  } catch {
    // Blocked or corrupt storage: the guest ticks the boxes again.
  }
  return null;
}

export function writeStoredAck(storage: StorageLike | null | undefined, eventTypeId: string, acceptedAt: string): void {
  if (!storage || !eventTypeId) return;
  try {
    storage.setItem(prepAckStorageKey(eventTypeId), JSON.stringify({ acceptedAt }));
  } catch {
    // The ack still lives in page state.
  }
}

export function clearStoredAck(storage: StorageLike | null | undefined, eventTypeId: string): void {
  if (!storage || !eventTypeId) return;
  try {
    storage.removeItem(prepAckStorageKey(eventTypeId));
  } catch {
    // Nothing to do.
  }
}

// ---------- Checkout stash (no PHI) ----------

export interface CheckoutStash {
  bookingId: string;
  cancelToken: string;
  slotStart: string;
  couponCode: string | null;
  eventTypeId: string;
}

/** A stash older than this (or with no `writtenAt`) is ignored and removed: no release, no prefill. */
export const CHECKOUT_STASH_MAX_AGE_MS = 2 * 60 * 60 * 1000;

/** What is stored: the stash plus when it was written (epoch ms). */
interface StoredCheckoutStash extends CheckoutStash {
  writtenAt: number;
}

export function writeCheckoutStash(storage: StorageLike | null | undefined, stash: CheckoutStash, nowMs: number = Date.now()): void {
  if (!storage) return;
  // Built field by field so nothing else (a name, an email) can ride along.
  const value: StoredCheckoutStash = {
    bookingId: stash.bookingId,
    cancelToken: stash.cancelToken,
    slotStart: stash.slotStart,
    couponCode: stash.couponCode || null,
    eventTypeId: stash.eventTypeId,
    writtenAt: nowMs,
  };
  try {
    storage.setItem(KYH_CHECKOUT_STASH_KEY, JSON.stringify(value));
  } catch {
    // The return link still carries the booking id and token.
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/**
 * The stash, or null. A stash with no valid `writtenAt`, or one written more than 2 h ago, is
 * removed and ignored: an old try in a long-open tab must not release or prefill anything.
 */
export function readCheckoutStash(storage: StorageLike | null | undefined, nowMs: number = Date.now()): CheckoutStash | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(KYH_CHECKOUT_STASH_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as Record<string, unknown>;
    const { bookingId, cancelToken, slotStart, couponCode, eventTypeId, writtenAt } = record;
    if (typeof writtenAt !== 'number' || !Number.isFinite(writtenAt) || nowMs - writtenAt > CHECKOUT_STASH_MAX_AGE_MS) {
      clearCheckoutStash(storage);
      return null;
    }
    if (!isNonEmptyString(bookingId) || !isNonEmptyString(cancelToken) || !isNonEmptyString(slotStart) || !isNonEmptyString(eventTypeId)) {
      return null;
    }
    return { bookingId, cancelToken, slotStart, eventTypeId, couponCode: isNonEmptyString(couponCode) ? couponCode : null };
  } catch {
    return null;
  }
}

export function clearCheckoutStash(storage: StorageLike | null | undefined): void {
  if (!storage) return;
  try {
    storage.removeItem(KYH_CHECKOUT_STASH_KEY);
  } catch {
    // Nothing to do.
  }
}

/**
 * Called by the success page: the stash and the prep ack belong to one booking attempt and its
 * retries. A second person booking in the same tab must tick the boxes themselves.
 * The stash is cleared only when it is for this booking. Never throws.
 */
export function clearKyhAttemptState(storage: StorageLike | null | undefined, bookingId: string, eventTypeId: string | null | undefined): void {
  if (!storage) return;
  if (readCheckoutStash(storage)?.bookingId === bookingId) clearCheckoutStash(storage);
  if (eventTypeId) clearStoredAck(storage, eventTypeId);
}

// ---------- Return link from Stripe ----------

/** Stripe's cancel_url: the booking id only. The cancel token stays in the stash (Ruling R17). */
export function buildCancelUrl(origin: string, slug: string, eventSlug: string, bookingId: string): string {
  const params = new URLSearchParams({ checkout: 'cancelled', b: bookingId });
  return `${origin}/cp/${encodeURIComponent(slug)}/${encodeURIComponent(eventSlug)}?${params.toString()}`;
}

/** `?checkout=cancelled`, with the booking id when the link carries one. */
export interface ReturnLink {
  bookingId: string | null;
}

export function readReturnLink(search: string): ReturnLink | null {
  const params = new URLSearchParams(search);
  if (params.get('checkout') !== 'cancelled') return null;
  return { bookingId: params.get('b') || null };
}

export function hasReturnParams(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.has('checkout') || params.has('b') || params.has('t');
}

export interface ReleaseTarget {
  bookingId: string;
  cancelToken: string;
  slotStart: string | null;
  couponCode: string | null;
}

export type ReturnPlan =
  | { kind: 'none' }
  | { kind: 'bannerOnly' }
  | { kind: 'release'; target: ReleaseTarget; fromStash: boolean };

/**
 * What to do when the page opens (or is restored) after Stripe:
 * - a stash for this event type whose booking matches the link (or the link has no id, or there is no
 *   link: the Back button) ⇒ release with the stashed token;
 * - bfcache restore with the booking still in page memory ⇒ release with that token;
 * - a return link but no matching stash (other tab or device) ⇒ banner only, no release;
 * - otherwise nothing.
 */
export function planCheckoutReturn(input: {
  link: ReturnLink | null;
  stash: CheckoutStash | null;
  eventTypeId: string;
  inMemory: { id: string; cancelToken: string | null; slotStart: string } | null;
}): ReturnPlan {
  const stash = input.stash && input.stash.eventTypeId === input.eventTypeId ? input.stash : null;
  if (stash && (!input.link?.bookingId || input.link.bookingId === stash.bookingId)) {
    return {
      kind: 'release',
      fromStash: true,
      target: { bookingId: stash.bookingId, cancelToken: stash.cancelToken, slotStart: stash.slotStart, couponCode: stash.couponCode },
    };
  }
  if (!input.link && input.inMemory?.cancelToken) {
    return {
      kind: 'release',
      fromStash: false,
      target: { bookingId: input.inMemory.id, cancelToken: input.inMemory.cancelToken, slotStart: input.inMemory.slotStart, couponCode: null },
    };
  }
  return input.link ? { kind: 'bannerOnly' } : { kind: 'none' };
}

/** The search string without checkout/b/t (other params such as lang and utm_* stay). */
export function stripReturnParams(search: string): string {
  const params = new URLSearchParams(search);
  params.delete('checkout');
  params.delete('b');
  params.delete('t');
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}

export interface UtmFields {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

export function readUtmParams(search: string): UtmFields {
  const params = new URLSearchParams(search);
  const out: UtmFields = {};
  const pick = (name: string): string | undefined => {
    const value = params.get(name)?.trim();
    return value ? value.slice(0, MAX_UTM_LENGTH) : undefined;
  };
  const source = pick('utm_source');
  const medium = pick('utm_medium');
  const campaign = pick('utm_campaign');
  if (source) out.utmSource = source;
  if (medium) out.utmMedium = medium;
  if (campaign) out.utmCampaign = campaign;
  return out;
}

/** YYYY-MM-DD of an instant in a time zone, or null for bad input. */
export function dateKeyInTimeZone(iso: string, timeZone: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const get = (type: string) => parts.find(p => p.type === type)?.value;
    const y = get('year');
    const m = get('month');
    const d = get('day');
    return y && m && d ? `${y}-${m}-${d}` : null;
  } catch {
    return null;
  }
}

/** Same instant, whatever the ISO spelling (".000Z" or not). */
export function isSameInstant(a: string, b: string): boolean {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  return !Number.isNaN(ta) && ta === tb;
}

// ---------- Server responses ----------

export interface ApiErrorInfo {
  message: string | null;
  code: string | null;
  status: number | null;
}

/** Reads `{ error, code }` and the HTTP status from an ApiError (services/api.ts). */
export function readApiError(err: unknown): ApiErrorInfo {
  if (!err || typeof err !== 'object') return { message: null, code: null, status: null };
  const status = 'status' in err && typeof err.status === 'number' ? err.status : null;
  const data = 'data' in err ? err.data : null;
  let message: string | null = null;
  let code: string | null = null;
  if (data && typeof data === 'object') {
    if ('error' in data && typeof data.error === 'string' && data.error.trim()) message = data.error.trim();
    if ('code' in data && typeof data.code === 'string' && data.code) code = data.code;
  }
  return { message, code, status };
}

/** Text for the BookingForm error box after a failed create. */
export function bookingErrorMessage(info: ApiErrorInfo): string {
  if (info.message) return info.message;
  if (info.status === 429) return BOOKING_RATE_LIMIT_MESSAGE;
  return BOOKING_ERROR_FALLBACK;
}

export interface ReleasePrefill {
  name?: string;
  email?: string;
  phone?: string;
}

/**
 * paid: money done or in flight · released / disabled: the guest may pick again ·
 * retry: we could not tell (busy, changed, too many tries, offline, timeout) · terminal: this try can
 * never be released (gone, past, bad token).
 */
export type ReleaseKind = 'paid' | 'released' | 'disabled' | 'retry' | 'terminal';

export interface ReleaseOutcome {
  kind: ReleaseKind;
  prefill: ReleasePrefill | null;
  /** Text to show for 'retry' (server text or RELEASE_RETRY_FALLBACK). */
  message: string | null;
}

export const RELEASE_RETRY_FALLBACK = "We couldn't check your payment just now. Please try again.";
const RETRYABLE_RELEASE_CODES = new Set(['try_again', 'booking_changed']);

/** Maps a failed release call (ApiError, network error or timeout) to an outcome. */
export function releaseOutcomeFromError(info: ApiErrorInfo): ReleaseOutcome {
  if (isPaidReleaseError(info.code)) return { kind: 'paid', prefill: null, message: null };
  const retryable = info.status === null
    || info.status === 429
    || info.status >= 500
    || (info.code !== null && RETRYABLE_RELEASE_CODES.has(info.code));
  if (retryable) return { kind: 'retry', prefill: null, message: info.message ?? RELEASE_RETRY_FALLBACK };
  return { kind: 'terminal', prefill: null, message: info.message };
}

export interface ReturnUi {
  goToSuccess: boolean;
  clearStash: boolean;
  showBanner: boolean;
  restore: boolean;
  retryMessage: string | null;
}

/**
 * What the page does with a release outcome (Ruling R25). Only released/disabled say "your payment
 * wasn't finished" (KYH_RETURN_BANNER) and restore the time; a retry keeps the stash and offers
 * "Try again"; a terminal answer just lets the guest pick a time.
 */
export function returnUiFor(outcome: ReleaseOutcome): ReturnUi {
  switch (outcome.kind) {
    case 'paid':
      return { goToSuccess: true, clearStash: true, showBanner: false, restore: false, retryMessage: null };
    case 'released':
    case 'disabled':
      return { goToSuccess: false, clearStash: true, showBanner: true, restore: true, retryMessage: null };
    case 'retry':
      return { goToSuccess: false, clearStash: false, showBanner: false, restore: false, retryMessage: outcome.message || RELEASE_RETRY_FALLBACK };
    case 'terminal':
    default:
      return { goToSuccess: false, clearStash: true, showBanner: false, restore: false, retryMessage: null };
  }
}

// ---------- Checkout errors ----------

export type CheckoutErrorKind = 'paid' | 'final' | 'retryable';

/** Refusals that a retry for the SAME booking can never fix: only "Pick another time" is offered. */
const FINAL_CHECKOUT_CODES = new Set([
  'checkout_exists', 'booking_not_active', 'not_payable', 'event_mismatch',
  'booking_not_found', 'checkout_conflict', 'staging_not_allowed',
]);

export function classifyCheckoutError(code: string | null): CheckoutErrorKind {
  if (code === 'already_paid') return 'paid';
  if (code !== null && FINAL_CHECKOUT_CODES.has(code)) return 'final';
  return 'retryable';
}

// ---------- Timeouts ----------

export const KYH_REQUEST_TIMEOUT_MS = 20_000;

export class RequestTimeoutError extends Error {
  constructor() {
    super('Request timed out');
    this.name = 'RequestTimeoutError';
  }
}

/** Rejects with RequestTimeoutError after `ms`. The request itself is not cancelled (services/api.ts has no signal). */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new RequestTimeoutError()), ms);
    promise.then(
      value => { clearTimeout(timer); resolve(value); },
      error => { clearTimeout(timer); reject(error); },
    );
  });
}

function readPrefill(value: unknown): ReleasePrefill | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const prefill: ReleasePrefill = {};
  if (isNonEmptyString(record.name)) prefill.name = record.name;
  if (isNonEmptyString(record.email)) prefill.email = record.email;
  if (isNonEmptyString(record.phone)) prefill.phone = record.phone;
  return Object.keys(prefill).length ? prefill : null;
}

/**
 * PhoneInput splits "+<code> <number>" on the first space. A stored E.164 value without the space
 * ("+15555551212") would read as code "+155", so put the space back using the known codes.
 */
export function normalizePrefillPhone(phone: string): string {
  const trimmed = phone.trim();
  if (/^\+\d{1,4}\s+\d/.test(trimmed)) return trimmed;
  if (!trimmed.startsWith('+') && !trimmed.startsWith('00')) return trimmed.replace(/[^\d]/g, '');
  const parsed = parsePastedPhone(trimmed, DEFAULT_COUNTRY_CODE);
  return parsed.number ? `${parsed.countryCode} ${parsed.number}` : '';
}

/**
 * Release errors that mean the guest's money is done or in flight. The success page shows the
 * paid booking (or "Confirming your payment…"); asking them to pick a time again could double-book.
 */
export function isPaidReleaseError(code: string | null): boolean {
  return code === 'already_paid' || code === 'payment_processing';
}

/** Reads a 200 body from POST /scheduling/bookings/:id/release-unpaid. */
export function readReleaseOutcome(data: unknown): ReleaseOutcome {
  // An answer we do not understand never claims anything: treat it as "try again".
  const unclear: ReleaseOutcome = { kind: 'retry', prefill: null, message: RELEASE_RETRY_FALLBACK };
  if (!data || typeof data !== 'object') return unclear;
  const record = data as Record<string, unknown>;
  const prefill = readPrefill(record.prefill);
  if (record.paid === true) return { kind: 'paid', prefill, message: null };
  if (record.released === true) return { kind: 'released', prefill, message: null };
  if (record.released === false && record.code === 'disabled') return { kind: 'disabled', prefill, message: null };
  return unclear;
}

// ---------- Request bodies (shared by the KYH and the non-KYH paths of the CP page) ----------

export interface BookingFormData {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  answers?: Record<string, unknown>;
}

/** POST /scheduling/bookings body, exactly as the CP page sent it before the KYH changes. */
export function buildCreateBookingBody(input: {
  eventType: Pick<EventType, 'id' | 'programSlug'>;
  profile: Pick<SchedulingProfile, 'associateDocId'>;
  formData: BookingFormData;
  startTime: string;
  timezone: string;
  language: string;
}): CreateBookingData {
  return {
    eventTypeId: input.eventType.id,
    startTime: input.startTime,
    timezone: input.timezone,
    invitee: {
      ...input.formData,
      answers: input.formData.answers,
    },
    programSlug: input.eventType.programSlug || '',
    associateDocId: input.profile.associateDocId,
    source: 'booking-page',
    language: input.language,
  };
}

export interface CheckoutSessionResponse {
  url: string | null;
  sessionId: string | null;
  freeBooking?: boolean;
}

/** POST /payments/booking/create-checkout-session body, exactly as the CP page sent it before. */
export function buildCheckoutSessionBody(input: {
  eventType: Pick<EventType, 'id' | 'name' | 'duration' | 'price' | 'currency' | 'programSlug'>;
  profile: Pick<SchedulingProfile, 'associateDocId'>;
  bookingId: string;
  formData: Pick<BookingFormData, 'name' | 'email'>;
  startTime: string;
  origin: string;
  slug: string | undefined;
  cancelUrl: string;
  couponCode: string | undefined;
}) {
  return {
    bookingId: input.bookingId,
    eventTypeName: input.eventType.name,
    duration: input.eventType.duration,
    // Server re-fetches eventType.price as authoritative; this is advisory only.
    priceInCents: input.eventType.price,
    currency: input.eventType.currency || 'usd',
    inviteeName: input.formData.name,
    inviteeEmail: input.formData.email,
    hostUserId: '',
    eventTypeId: input.eventType.id,
    startTime: input.startTime,
    successUrl: `${input.origin}/cp/${input.slug}/success?booking_id=${input.bookingId}&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: input.cancelUrl,
    programSlug: input.eventType.programSlug || '',
    associateDocId: input.profile.associateDocId,
    couponCode: input.couponCode,
  };
}

// ---------- Dialog appointment line ----------

/** Venue time with its zone ("Thu, Oct 22 · 9:15 AM CDT"), plus the guest's time when the zones differ. */
export function buildAppointmentLabels(
  startIso: string,
  venueTz: string | null | undefined,
  guestTz: string,
): { time: string; guestTime: string | null } | null {
  try {
    const labels = formatAppointmentTime({ startIso, venueTz: venueTz ?? '', guestTz, lang: 'en' });
    return { time: labels.fullLabel, guestTime: labels.guestLocalLabel };
  } catch {
    return null;
  }
}

/** All lines of the event's location, joined with commas; null when empty. */
export function formatLocationLine(details: string | null | undefined): string | null {
  return (details || '').split('\n').map(part => part.trim()).filter(Boolean).join(', ') || null;
}
