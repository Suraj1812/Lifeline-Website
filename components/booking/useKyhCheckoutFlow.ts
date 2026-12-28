import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, couponsApi } from '@/services/api';
import { bufferEvent, flushJourneyEvents } from '@/services/journeyEventBuffer';
import type { useBookingFlow } from '@/hooks/useBookingFlow';
import type { AvailableSlot, Booking, EventType, SchedulingProfile } from '@/types/scheduling';
import type { AppliedBookingCoupon } from '@/components/booking/CouponInput';
import type { BookingFormInitialValues } from '@/components/booking/BookingForm';
import { useKyhPrepAck } from '@/components/booking/useKyhPrepAck';
import { isKyhInPerson } from '@/functions/src/shared/kyhPrep';
import {
  BOOKING_ERROR_FALLBACK,
  CHECKOUT_ERROR_FALLBACK,
  KYH_REQUEST_TIMEOUT_MS,
  RequestTimeoutError,
  bookingErrorMessage,
  buildCancelUrl,
  buildCheckoutSessionBody,
  buildCreateBookingBody,
  buildPrepAcknowledgement,
  classifyCheckoutError,
  clearCheckoutStash,
  dateKeyInTimeZone,
  getSessionStorage,
  hasReturnParams,
  isPaidBooking,
  isSameInstant,
  normalizePrefillPhone,
  planCheckoutReturn,
  readApiError,
  readCheckoutStash,
  readReleaseOutcome,
  readReturnLink,
  readUtmParams,
  releaseOutcomeFromError,
  returnUiFor,
  stripReturnParams,
  withTimeout,
  writeCheckoutStash,
  type BookingFormData,
  type CheckoutSessionResponse,
  type KyhPagePhase,
  type ReleaseOutcome,
  type ReleaseTarget,
  type ReturnLink,
  type UtmFields,
} from '@/utils/kyhPrepFlow';

type BookingFlow = ReturnType<typeof useBookingFlow>;

interface Options {
  eventType: EventType | null;
  profile: SchedulingProfile | null;
  slug: string | undefined;
  eventSlug: string | undefined;
  timezone: string;
  language: string;
  appliedCoupon: AppliedBookingCoupon | null;
  setAppliedCoupon: (coupon: AppliedBookingCoupon | null) => void;
  flow: BookingFlow;
  slots: AvailableSlot[];
  slotsLoading: boolean;
  refetchSlots: () => unknown;
}

/** The KYH booking waiting for payment. The token stays in memory and the stash, never in a URL. */
interface PendingKyhBooking {
  id: string;
  cancelToken: string | null;
  slotStart: string;
}

/** A release to run (again): kept while the outcome is "try again". */
interface ReturnAttempt {
  et: EventType;
  target: ReleaseTarget;
  fromStash: boolean;
  typed: BookingFormData | null;
  source: 'load' | 'pageshow';
}

const releasePath = (bookingId: string) => `/scheduling/bookings/${encodeURIComponent(bookingId)}/release-unpaid`;

/** What the guest typed, handed back to the form when it remounts. Page memory only, never storage. */
const typedValues = (formData: BookingFormData): BookingFormInitialValues => ({
  name: formData.name,
  email: formData.email,
  phone: formData.phone,
  notes: formData.notes,
  answers: formData.answers,
});

const journeyData = (eventTypeId: string) => ({ pagePath: window.location.pathname, metadata: { eventTypeId } });

/**
 * KYH in-person checkout on the CP booking page: prep pop-up phases (create → checkout → redirect or
 * error, retry, release) and the return from Stripe. The page only wires the UI.
 * Call it BEFORE the page's load effect: its mount effect must strip the return link first.
 * Every create, checkout and release call gives up after 20 s (KYH_REQUEST_TIMEOUT_MS).
 */
export function useKyhCheckoutFlow({
  eventType, profile, slug, eventSlug, timezone, language,
  appliedCoupon, setAppliedCoupon, flow, slots, slotsLoading, refetchSlots,
}: Options) {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<KyhPagePhase>('idle');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutCanRetry, setCheckoutCanRetry] = useState(true);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isReleasing, setIsReleasing] = useState(false);
  const [isReturning, setIsReturning] = useState(false);
  const [showReturnBanner, setShowReturnBanner] = useState(false);
  const [returnRetryMessage, setReturnRetryMessage] = useState<string | null>(null);
  const [formPrefill, setFormPrefill] = useState<BookingFormInitialValues | undefined>(undefined);
  const prepAck = useKyhPrepAck(eventType?.id ?? null);
  const pendingFormRef = useRef<BookingFormData | null>(null);
  const pendingBookingRef = useRef<PendingKyhBooking | null>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const timeHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusTimeHeadingRef = useRef(false);
  const restoreSlotRef = useRef<{ start: string; sawLoading: boolean } | null>(null);
  const returnLinkRef = useRef<ReturnLink | null>(null);
  const returnAttemptRef = useRef<ReturnAttempt | null>(null);
  const returnInFlightRef = useRef(false);
  const utmRef = useRef<UtmFields | null>(null);

  // Read the return link and UTM tags once, then drop checkout/b from the address bar.
  useEffect(() => {
    const search = window.location.search;
    if (!utmRef.current) utmRef.current = readUtmParams(search);
    if (!returnLinkRef.current) returnLinkRef.current = readReturnLink(search);
    if (hasReturnParams(search)) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${stripReturnParams(search)}${window.location.hash}`);
    }
  }, []);

  const goToSuccess = (bookingId: string, free: boolean) =>
    navigate(`/cp/${slug}/success?booking_id=${encodeURIComponent(bookingId)}${free ? '&free=true' : ''}`);

  /** Back to the time list for the same day (or the calendar), with fresh times. */
  const backToTimeList = () => {
    if (flow.selectedDate) flow.selectDate(flow.selectedDate);
    else flow.reset();
    void refetchSlots();
  };

  const showCheckoutError = (message: string, canRetry: boolean) => {
    setCheckoutError(message);
    setCheckoutCanRetry(canRetry);
    setPhase('checkoutError');
  };

  const openPrep = (formData: BookingFormData) => {
    if (!eventType) return;
    pendingFormRef.current = formData;
    setBookingError(null);
    setCheckoutError(null);
    setPhase('prep');
    bufferEvent('kyh_prep_shown', journeyData(eventType.id));
  };

  const closePrep = () => {
    if (eventType) bufferEvent('kyh_prep_back', journeyData(eventType.id));
    setPhase('idle');
  };

  const selectSlot = (slot: AvailableSlot) => {
    setBookingError(null);
    flow.selectSlot(slot);
  };

  /** Opens Stripe for the pending booking; also "Try again" after a checkout error. */
  const openCheckout = async () => {
    const pending = pendingBookingRef.current;
    const formData = pendingFormRef.current;
    if (!eventType || !profile || !pending || !formData) return;
    setCheckoutError(null);
    // A 100% coupon still calls checkout (the server confirms it), but nothing opens, so keep "Saving".
    setPhase(isPaidBooking(eventType, appliedCoupon) ? 'redirecting' : 'creating');
    try {
      const response = await withTimeout(apiRequest<CheckoutSessionResponse>('/payments/booking/create-checkout-session', {
        method: 'POST',
        body: buildCheckoutSessionBody({
          eventType, profile, bookingId: pending.id, formData, startTime: pending.slotStart,
          origin: window.location.origin, slug,
          cancelUrl: buildCancelUrl(window.location.origin, slug || '', eventSlug || '', pending.id),
          couponCode: appliedCoupon?.code,
        }),
      }), KYH_REQUEST_TIMEOUT_MS);
      if (response.freeBooking) {
        goToSuccess(pending.id, true);
        return;
      }
      if (response.url) {
        if (pending.cancelToken) {
          writeCheckoutStash(getSessionStorage(), {
            bookingId: pending.id,
            cancelToken: pending.cancelToken,
            slotStart: pending.slotStart,
            couponCode: appliedCoupon?.code ?? null,
            eventTypeId: eventType.id,
          });
        }
        flushJourneyEvents();
        window.location.href = response.url;
        return;
      }
      console.error('Checkout response missing url and not marked freeBooking', response);
      showCheckoutError(CHECKOUT_ERROR_FALLBACK, true);
    } catch (err: unknown) {
      console.error('Checkout session error:', err);
      const info = readApiError(err);
      const kind = classifyCheckoutError(info.code);
      if (kind === 'paid') {
        goToSuccess(pending.id, false);
        return;
      }
      showCheckoutError(info.message ?? CHECKOUT_ERROR_FALLBACK, kind === 'retryable');
    }
  };

  /** Creates the booking, then opens checkout (paid) or the success page (free). */
  const createAndCheckout = async (acceptedAt: string) => {
    const formData = pendingFormRef.current;
    const slot = flow.selectedSlot;
    if (!eventType || !profile || !slot || !formData) {
      setPhase('idle');
      return;
    }
    setBookingError(null);
    setCheckoutError(null);
    setPhase('creating');

    let booking: Booking;
    try {
      booking = await withTimeout(flow.submitBooking({
        ...buildCreateBookingBody({ eventType, profile, formData, startTime: slot.startTime, timezone, language }),
        prepAcknowledgement: buildPrepAcknowledgement(acceptedAt, language),
        ...(utmRef.current ?? {}),
      }), KYH_REQUEST_TIMEOUT_MS);
    } catch (err: unknown) {
      console.error('Booking submission error:', err);
      if (err instanceof RequestTimeoutError) {
        // No answer: keep the dialog; "Try again" repeats the create (a duplicate is refused as taken).
        showCheckoutError(BOOKING_ERROR_FALLBACK, true);
        return;
      }
      // Taken, no longer offered, too many tries or offline: back to the form, ticks kept.
      setBookingError(bookingErrorMessage(readApiError(err)));
      setFormPrefill(typedValues(formData));
      setPhase('idle');
      void refetchSlots();
      return;
    }

    pendingBookingRef.current = {
      id: booking.id,
      cancelToken: typeof booking.cancelToken === 'string' && booking.cancelToken ? booking.cancelToken : null,
      slotStart: booking.startTime || slot.startTime,
    };
    if (eventType.requiresPayment && eventType.price && eventType.price > 0) {
      await openCheckout();
    } else {
      goToSuccess(booking.id, true);
    }
  };

  const confirmPrep = async () => {
    if (!eventType) return;
    const acceptedAt = prepAck.remember();
    bufferEvent('kyh_prep_confirmed', journeyData(eventType.id));
    await createAndCheckout(acceptedAt);
  };

  /** "Try again" on the error screen: checkout again for the pending booking, or the create again after a timeout. */
  const retryCheckout = async () => {
    if (pendingBookingRef.current) await openCheckout();
    else await createAndCheckout(prepAck.remember());
  };

  /** POST release-unpaid with a 20 s limit. Never throws. */
  const releaseUnpaid = async (bookingId: string, cancelToken: string): Promise<ReleaseOutcome> => {
    try {
      return readReleaseOutcome(await withTimeout(apiRequest<unknown>(releasePath(bookingId), {
        method: 'POST',
        body: { cancelToken },
      }), KYH_REQUEST_TIMEOUT_MS));
    } catch (err: unknown) {
      const info = readApiError(err);
      console.error('Release of unpaid booking failed:', info);
      return releaseOutcomeFromError(info);
    }
  };

  /** Checkout failed: release the unpaid booking (if any) and go back to the time list. */
  const pickAnotherTime = async () => {
    const pending = pendingBookingRef.current;
    setIsReleasing(true);
    const outcome: ReleaseOutcome = pending?.cancelToken
      ? await releaseUnpaid(pending.id, pending.cancelToken)
      : { kind: 'terminal', prefill: null, message: null };
    setIsReleasing(false);
    if (pending && outcome.kind === 'paid') {
      goToSuccess(pending.id, false);
      return;
    }
    // Any other answer: the guest picks another time; an unreleased hold expires on its own.
    pendingBookingRef.current = null;
    clearCheckoutStash(getSessionStorage());
    if (pendingFormRef.current) setFormPrefill(typedValues(pendingFormRef.current));
    setCheckoutError(null);
    setPhase('idle');
    focusTimeHeadingRef.current = true;
    backToTimeList();
  };

  const reapplyCoupon = async (code: string, et: EventType) => {
    if (!et.requiresPayment || !et.price || appliedCoupon?.code === code) return;
    try {
      const result = await couponsApi.validateForBooking({ code, priceInCents: et.price, programSlug: et.programSlug || '', eventTypeId: et.id });
      setAppliedCoupon({
        code: result.code,
        discountInCents: result.discountInCents,
        finalPriceInCents: result.finalPriceInCents,
        type: result.type,
        value: result.value,
        codeType: result.codeType,
        cpAssociateId: result.cpAssociateId,
        cpAssociateName: result.cpAssociateName,
      });
    } catch (err: unknown) {
      // The guest can type the code again.
      console.error('Could not re-apply coupon after checkout return:', readApiError(err).message);
    }
  };

  /** Restores the time, coupon and contact fields after a release (or a disabled release). */
  const restoreAfterRelease = (attempt: ReturnAttempt, outcome: ReleaseOutcome) => {
    const prefill: BookingFormInitialValues = attempt.typed ? typedValues(attempt.typed) : {};
    if (outcome.prefill?.name) prefill.name = outcome.prefill.name;
    if (outcome.prefill?.email) prefill.email = outcome.prefill.email;
    if (outcome.prefill?.phone) prefill.phone = normalizePrefillPhone(outcome.prefill.phone);
    if (prefill.name || prefill.email || prefill.phone) setFormPrefill(prefill);
    if (attempt.target.couponCode) void reapplyCoupon(attempt.target.couponCode, attempt.et);
    const { slotStart } = attempt.target;
    const dateKey = slotStart ? dateKeyInTimeZone(slotStart, timezone) : null;
    if (slotStart && dateKey) {
      // The restore effect selects the slot once fresh times arrive, only if it is still offered.
      restoreSlotRef.current = { start: slotStart, sawLoading: false };
      const sameDay = flow.selectedDate === dateKey;
      flow.selectDate(dateKey);
      if (sameDay) void refetchSlots();
    } else if (attempt.source === 'pageshow') {
      flow.reset();
    }
  };

  /**
   * Runs one release and applies its outcome (Ruling R25): paid → success page; released/disabled →
   * banner + restore; try again → keep the stash and offer "Try again"; terminal → pick a time.
   */
  const runRelease = async (attempt: ReturnAttempt) => {
    setReturnRetryMessage(null);
    setIsReturning(true);
    const outcome = await releaseUnpaid(attempt.target.bookingId, attempt.target.cancelToken);
    const ui = returnUiFor(outcome);
    if (ui.clearStash && attempt.fromStash) clearCheckoutStash(getSessionStorage());
    if (ui.goToSuccess) {
      goToSuccess(attempt.target.bookingId, false);
      return;
    }
    if (ui.retryMessage) {
      returnAttemptRef.current = attempt;
      setReturnRetryMessage(ui.retryMessage);
      if (attempt.source === 'pageshow') backToTimeList();
      setIsReturning(false);
      return;
    }
    returnAttemptRef.current = null;
    pendingBookingRef.current = null;
    if (ui.showBanner) setShowReturnBanner(true);
    if (ui.restore) restoreAfterRelease(attempt, outcome);
    else if (attempt.source === 'pageshow') backToTimeList();
    setIsReturning(false);
  };

  /** After Stripe (return link, Back button or bfcache). Name/email/phone never come from browser storage. */
  const startReturn = async (et: EventType, source: 'load' | 'pageshow') => {
    const link = returnLinkRef.current;
    returnLinkRef.current = null;
    const plan = planCheckoutReturn({
      link,
      stash: readCheckoutStash(getSessionStorage()),
      eventTypeId: et.id,
      inMemory: source === 'pageshow' ? pendingBookingRef.current : null,
    });
    if (source === 'pageshow') setPhase('idle');
    if (plan.kind === 'none') return;
    if (plan.kind === 'bannerOnly') {
      // Other tab or device: no token here, so the old try simply expires.
      setShowReturnBanner(true);
      return;
    }
    await runRelease({
      et,
      target: plan.target,
      fromStash: plan.fromStash,
      typed: source === 'pageshow' ? pendingFormRef.current : null,
      source,
    });
  };

  /** One release at a time (StrictMode double load, pageshow, "Try again"). */
  const exclusive = async (work: () => Promise<void>) => {
    if (returnInFlightRef.current) return;
    returnInFlightRef.current = true;
    try {
      await work();
    } finally {
      returnInFlightRef.current = false;
    }
  };

  const handleStripeReturn = (et: EventType, source: 'load' | 'pageshow') => exclusive(() => startReturn(et, source));

  const retryRelease = () => {
    const attempt = returnAttemptRef.current;
    if (attempt) void exclusive(() => runRelease(attempt));
  };

  // bfcache: the Back button from Stripe can restore the page as it was ("Opening secure payment…").
  const pageShowRef = useRef({ eventType, run: handleStripeReturn });
  useEffect(() => {
    pageShowRef.current = { eventType, run: handleStripeReturn };
  });
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      const { eventType: et, run } = pageShowRef.current;
      if (et && isKyhInPerson(et)) void run(et, 'pageshow');
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  // Re-select the guest's time after a return, once the time list has reloaded.
  useEffect(() => {
    const restore = restoreSlotRef.current;
    if (!restore) return;
    if (flow.step !== 'time') {
      if (flow.step === 'form') restoreSlotRef.current = null;
      return;
    }
    if (slotsLoading) {
      restore.sawLoading = true;
      return;
    }
    if (!restore.sawLoading) return;
    restoreSlotRef.current = null;
    const match = slots.find(s => isSameInstant(s.startTime, restore.start));
    if (match) flow.selectSlot(match);
  }, [slots, slotsLoading, flow.step]);

  useEffect(() => {
    if (!focusTimeHeadingRef.current || (flow.step !== 'time' && flow.step !== 'date')) return;
    focusTimeHeadingRef.current = false;
    timeHeadingRef.current?.focus();
  }, [flow.step]);

  return {
    phase,
    isBusy: phase === 'creating' || phase === 'redirecting',
    checkoutError,
    checkoutCanRetry,
    bookingError,
    isReleasing,
    isReturning,
    showReturnBanner,
    returnRetryMessage,
    formPrefill,
    preTicked: !!prepAck.acceptedAt,
    submitButtonRef,
    timeHeadingRef,
    openPrep,
    closePrep,
    selectSlot,
    /** The form's Back while the KYH form shows on the 'success' step (useBookingFlow.goBack ignores it). */
    backToTimeList,
    confirmPrep: () => void confirmPrep(),
    retryCheckout: () => void retryCheckout(),
    pickAnotherTime: () => void pickAnotherTime(),
    retryRelease,
    dismissReturnBanner: () => setShowReturnBanner(false),
    /** Called by the page's loader once the event type is known; awaited so "Loading…" covers the release. */
    handleReturnOnLoad: (et: EventType) => (isKyhInPerson(et) ? handleStripeReturn(et, 'load') : Promise.resolve()),
  };
}
