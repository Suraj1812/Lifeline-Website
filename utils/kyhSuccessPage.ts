/**
 * Pure rules for the KYH booking success page (pages/booking/KyhBookingSuccessPage.tsx).
 * Kept free of React and Firebase so `node --test` can run them.
 */
import { FASTING_WINDOW_MS, KYH_APP_STEP, KYH_FASTING_STEP } from '@/functions/src/shared/kyhPrep';

/** How long the page waits for the payment webhook before it shows the page anyway. */
export const CONFIRMING_AFTER_MS = 8000;

export const KYH_FASTING_UNDER_4H =
  "Your appointment is less than 4 hours away. Please don't eat before it if you still can; water and your prescribed medications are OK.";

export type SuccessView = 'loading' | 'error' | 'inactive' | 'processing' | 'confirming' | 'confirmed';

interface BookingStateLike {
  status?: string | null;
  paymentStatus?: string | null;
}

export interface SuccessViewInput {
  hasError: boolean;
  booking: BookingStateLike | null;
  /** `?free=true` in the success URL (free event or a 100% coupon). */
  isFreeParam: boolean;
  /** True once the listener has seen `paid` / `not_required` (stays true). */
  paidSeen: boolean;
  /** True once CONFIRMING_AFTER_MS has passed since the page opened. */
  waitedLong: boolean;
  /** True once the event name and venue time zone are loaded (or failed to load). The 8 s wait also releases it. */
  detailsReady: boolean;
}

/** A booking the guest can no longer use: the hold expired, payment failed, or it was cancelled. */
export function isBookingInactive(booking: BookingStateLike | null): boolean {
  if (!booking) return false;
  return booking.status === 'cancelled' || booking.paymentStatus === 'expired' || booking.paymentStatus === 'failed';
}

export function isBookingConfirmed(booking: BookingStateLike | null, isFreeParam: boolean, paidSeen: boolean): boolean {
  if (isFreeParam || paidSeen) return true;
  return booking?.paymentStatus === 'paid' || booking?.paymentStatus === 'not_required';
}

/** Which version of the page to show. The order of the checks matters. */
export function selectSuccessView(input: SuccessViewInput): SuccessView {
  if (input.hasError) return 'error';
  if (!input.booking) return 'loading';
  if (isBookingInactive(input.booking)) return 'inactive';
  if (!input.detailsReady && !input.waitedLong) return 'loading';
  if (isBookingConfirmed(input.booking, input.isFreeParam, input.paidSeen)) return 'confirmed';
  return input.waitedLong ? 'confirming' : 'processing';
}

/** Step 4 text: the normal fasting rule, or the short-notice wording when the visit is under 4 hours away. */
export function fastingStepText(startIso: string, nowMs: number): string {
  const start = new Date(startIso).getTime();
  if (!Number.isNaN(start) && start - nowMs < FASTING_WINDOW_MS) return KYH_FASTING_UNDER_4H;
  return KYH_FASTING_STEP.en;
}

/**
 * Keep the optional "Where did you hear about us?" card on screen after the answer is saved,
 * so it can say "Thanks!". `keptOpen` is set once the page has shown the card unanswered.
 */
export function shouldShowHearAboutUs(input: { canShow: boolean; answeredOnDoc: boolean; keptOpen: boolean }): boolean {
  return input.canShow && (!input.answeredOnDoc || input.keptOpen);
}

/** Calendar entry description. In-person KYH puts the fasting and app lines first. */
export function calendarDescription(input: { isKyhInPerson: boolean; meetingLink?: string | null; locationDetails?: string | null }): string {
  const base = input.meetingLink ? `Join: ${input.meetingLink}` : (input.locationDetails || '');
  if (!input.isKyhInPerson) return base;
  return [KYH_FASTING_STEP.en, KYH_APP_STEP.en, base].filter(Boolean).join('\n');
}
