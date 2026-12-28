import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, Building2, Video, Phone, Info, X } from 'lucide-react';
import { addDays, addMinutes, format, isAfter } from 'date-fns';
import { collection, query, where, getDocs } from 'firebase/firestore';
import QRCode from 'react-qr-code';
import { db } from '@/services/firebase';
import { findCarePartnerEventUsername } from '@/services/firestoreSchedulingProfiles';
import { apiRequest } from '@/services/api';
import { useTimezone } from '@/hooks/useTimezone';
import { useAvailableSlots } from '@/hooks/useAvailableSlots';
import { useBookingFlow } from '@/hooks/useBookingFlow';
import CalendarPicker from '@/components/booking/CalendarPicker';
import TimeSlotPicker from '@/components/booking/TimeSlotPicker';
import TimezoneSelector from '@/components/booking/TimezoneSelector';
import BookingForm, { type BookingFormInitialValues } from '@/components/booking/BookingForm';
import { infoFormApi } from '@/services/contactRecordApi';
import CouponInput, { type AppliedBookingCoupon } from '@/components/booking/CouponInput';
import KyhPrepModal from '@/components/booking/KyhPrepModal';
import { useKyhCheckoutFlow } from '@/components/booking/useKyhCheckoutFlow';
import GoogleTranslate from '@/components/GoogleTranslate';
import { useGoogleTranslate } from '@/contexts/GoogleTranslateContext';
import type { SchedulingProfile, EventType } from '@/types/scheduling';
import { DAYS_OF_WEEK } from '@/types/scheduling';
import { formatCampDateRanges, monthStartOf, toLocalDateKey } from '@/utils/campDates';
import { KYH_PREVIEW_LINE, KYH_RETURN_BANNER, isKyhInPerson } from '@/functions/src/shared/kyhPrep';
import {
  buildAppointmentLabels,
  buildCheckoutSessionBody,
  buildCreateBookingBody,
  formatLocationLine,
  formSubmitLabel,
  isPaidBooking,
  type BookingFormData,
  type CheckoutSessionResponse,
} from '@/utils/kyhPrepFlow';

// Same app link as the /app page and the KYH emails: opens the App Store or Google Play.
const LIFELINE_APP_LINK = 'https://onelink.to/9nwhss';

export default function CpBookingFlowPage() {
  const { slug, eventSlug } = useParams<{ slug: string; eventSlug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { timezone, setTimezone } = useTimezone();
  const { currentLanguage } = useGoogleTranslate();

  const [profile, setProfile] = useState<SchedulingProfile | null>(null);
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedBookingCoupon | null>(null);
  // A booking link from the CRM ("Schedule") carries #p=<code>; index.html removes it from the address before any
  // tracker loads. The code is swapped for the person's name, email and phone; a bad or old code gives an empty form.
  const [linkPrefill, setLinkPrefill] = useState<BookingFormInitialValues | undefined>(undefined);
  useEffect(() => {
    const frag = (window as unknown as { __llFragment?: string }).__llFragment ?? window.location.hash.slice(1);
    if (window.location.hash.startsWith('#p=')) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    const code = frag && frag.startsWith('p=') ? frag.slice(2) : '';
    if (!/^[A-Za-z0-9_-]{20,24}$/.test(code)) return;
    let alive = true;
    infoFormApi.bookingPrefill(code)
      .then((d) => {
        if (alive && (d.name || d.email || d.phone)) setLinkPrefill({ ...(d.name ? { name: d.name } : {}), ...(d.email ? { email: d.email } : {}), ...(d.phone ? { phone: d.phone } : {}) });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const flow = useBookingFlow();

  const { slots, loading: slotsLoading, error: slotsError, refetch: refetchSlots } = useAvailableSlots({
    eventTypeId: eventType?.id || '',
    date: flow.selectedDate || '',
    timezone,
    enabled: !!eventType && !!flow.selectedDate,
  });

  // KYH in-person only: prep pop-up, checkout phases and the return from Stripe. Called before the
  // load effect below, so its mount effect strips the return link first.
  const isKyh = isKyhInPerson(eventType);
  const kyh = useKyhCheckoutFlow({
    eventType, profile, slug, eventSlug, timezone, language: currentLanguage,
    appliedCoupon, setAppliedCoupon, flow, slots, slotsLoading, refetchSlots,
  });
  // One stable object, so the form keeps what the guest typed on re-renders (BookingForm re-applies starting
  // values whenever this object changes). The KYH return-flow values win over the CRM link's.
  const formInitialValues = useMemo<BookingFormInitialValues | undefined>(
    () => (linkPrefill || kyh.formPrefill ? { ...(linkPrefill ?? {}), ...(kyh.formPrefill ?? {}) } : undefined),
    [linkPrefill, kyh.formPrefill],
  );

  useEffect(() => {
    if (!slug || !eventSlug) return;
    loadEventType();
  }, [slug, eventSlug]);

  const loadEventType = async () => {
    if (!slug || !eventSlug || !db) {
      setPageError('Service unavailable.');
      setPageLoading(false);
      return;
    }
    setPageLoading(true);
    let isForwarding = false;
    try {
      // Load profile from Firestore
      const profilesRef = collection(db, 'lifeline_scheduling_profiles');
      const profileQuery = query(
        profilesRef,
        where('username', '==', slug),
        where('profileType', '==', 'care_partner')
      );
      const profileSnap = await getDocs(profileQuery);

      if (profileSnap.empty) {
        setPageError('Care Partner not found.');
        return;
      }

      const profileDoc = profileSnap.docs[0];
      const profileData = { id: profileDoc.id, ...profileDoc.data() } as SchedulingProfile;
      setProfile(profileData);

      // Load event types for this profile
      const eventTypesRef = collection(db, 'lifeline_event_types');
      const eventTypesQuery = query(
        eventTypesRef,
        where('profileId', '==', profileData.id),
        where('isActive', '==', true),
        where('isHidden', '==', false)
      );
      const eventTypesSnap = await getDocs(eventTypesQuery);

      const events = eventTypesSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as EventType[];

      const et = events.find(e => e.slug === eventSlug);
      if (!et) {
        // The camp may sit under this care partner's other booking profile: send the visitor to that link,
        // keeping ?lang= and the rest of the address. One hop only, so two profiles can never bounce forever.
        const wasForwarded = typeof location.state === 'object' && location.state !== null && 'cpForwardedFrom' in location.state;
        const homeUsername = wasForwarded ? null : await findCarePartnerEventUsername(profileData, eventSlug);
        if (homeUsername) {
          isForwarding = true;
          navigate(`/cp/${homeUsername}/${eventSlug}${window.location.search}${window.location.hash}`, {
            replace: true,
            state: { cpForwardedFrom: slug },
          });
          return;
        }
        setPageError('Session type not found.');
        return;
      }
      setEventType(et);
      // Back from Stripe: release the unpaid try before any time is shown or picked.
      await kyh.handleReturnOnLoad(et);
    } catch (err: any) {
      console.error('Error loading CP event type:', err);
      setPageError('Failed to load booking page.');
    } finally {
      // While forwarding, keep the spinner so the error screen never flashes before the new page loads.
      if (!isForwarding) setPageLoading(false);
    }
  };

  // Calculate available days of week from event type availability
  const availableDays = useMemo(() => {
    if (!eventType) return undefined;
    const dayIndexMap: Record<string, number> = {
      sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
      thursday: 4, friday: 5, saturday: 6,
    };
    return DAYS_OF_WEEK
      .filter(day => (eventType.availability[day] || []).length > 0)
      .map(day => dayIndexMap[day]);
  }, [eventType]);

  // Specific available dates from dateOverrides (for camp dates)
  const availableDates = useMemo(() => {
    if (!eventType?.dateOverrides?.length) return undefined;
    return eventType.dateOverrides
      .filter(o => o.available !== false)
      .map(o => o.date);
  }, [eventType]);

  const minDate = useMemo(() => {
    if (!eventType) return new Date();
    // Calendar dims any date `< minDate`. CalendarPicker compares each cell
    // at midnight, so we round our minDate down to start-of-day too — that
    // way today only gets dimmed if minNotice actually pushes the earliest
    // bookable moment past midnight. The backend filters per-slot inside
    // the day, so today stays clickable when any slot remains.
    const m = addMinutes(new Date(), eventType.minNotice || 0);
    m.setHours(0, 0, 0, 0);
    return m;
  }, [eventType]);

  const maxDate = useMemo(() => {
    if (!eventType) return addDays(new Date(), 60);
    return addDays(new Date(), eventType.maxAdvance);
  }, [eventType]);

  // Camp events: open the calendar on the camp's month and say the dates in words,
  // so a link shared weeks ahead does not look like a fully booked month.
  const upcomingCampDates = useMemo(() => {
    if (!availableDates?.length) return [];
    const today = toLocalDateKey(new Date());
    return availableDates.filter(d => d >= today).sort();
  }, [availableDates]);

  const campMonth = upcomingCampDates.length ? monthStartOf(upcomingCampDates[0]) : undefined;

  const bookingOpensOn = useMemo(() => {
    if (!eventType || !upcomingCampDates.length) return null;
    const [y, m, d] = upcomingCampDates[0].split('-').map(Number);
    const firstDay = new Date(y, m - 1, d);
    // The calendar only allows days up to maxAdvance days from now (maxDate above).
    return isAfter(firstDay, maxDate) ? addDays(firstDay, -eventType.maxAdvance) : null;
  }, [eventType, upcomingCampDates, maxDate]);

  const formatPrice = (price: number, currency?: string) => {
    const cur = (currency || 'usd').toUpperCase();
    const amount = price / 100;
    if (cur === 'INR') return `Rs. ${amount.toLocaleString('en-IN')}`;
    return `$${amount.toFixed(2)}`;
  };

  const handleBookingSubmit = async (formData: BookingFormData) => {
    if (!eventType || !flow.selectedSlot || !profile) return;
    if (isKyhInPerson(eventType)) {
      kyh.openPrep(formData);
      return;
    }

    try {
      // Step 1: Create booking with pending_payment status
      const booking = await flow.submitBooking(buildCreateBookingBody({
        eventType, profile, formData, startTime: flow.selectedSlot.startTime, timezone, language: currentLanguage,
      }));

      // Step 2: Handle payment or redirect for free bookings
      if (booking && eventType.requiresPayment && eventType.price && eventType.price > 0) {
        // Paid booking — create Stripe checkout session (or finalize free-after-coupon).
        const response = await apiRequest<CheckoutSessionResponse>('/payments/booking/create-checkout-session', {
          method: 'POST',
          body: buildCheckoutSessionBody({
            eventType, profile, bookingId: booking.id, formData, startTime: flow.selectedSlot.startTime,
            origin: window.location.origin, slug,
            cancelUrl: `${window.location.origin}/cp/${slug}/${eventSlug}`,
            couponCode: appliedCoupon?.code,
          }),
        });

        if (response.freeBooking) {
          navigate(`/cp/${slug}/success?booking_id=${booking.id}&free=true`);
        } else if (response.url) {
          window.location.href = response.url;
        } else {
          console.error('Checkout response missing url and not marked freeBooking', response);
        }
      } else if (booking) {
        // Free event (requiresPayment=false) — go directly to success page
        navigate(`/cp/${slug}/success?booking_id=${booking.id}&free=true`);
      }
    } catch (err: any) {
      // Error is handled by the flow hook
      console.error('Booking submission error:', err);
    }
  };

  if (pageLoading) {
    return (
      <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-3 border-brand-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-brand-textLight">Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  if (pageError || !eventType || !profile) {
    return (
      <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
        <div className="px-4 py-6">
          <img src="/logo-dark.png" alt="Lifeline" className="h-12 mx-auto" />
        </div>
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <p className="text-brand-textLight">{pageError || 'Not found.'}</p>
            <button
              onClick={() => navigate(`/cp/${slug}`)}
              className="mt-3 text-sm text-brand-primary hover:text-brand-primaryDark hover:underline"
            >
              Back to profile
            </button>
          </div>
        </div>
      </div>
    );
  }

  // The page's paid/free rule (a 100% coupon makes it free); also picks the dialog's confirm label.
  const isPaid = isPaidBooking(eventType, appliedCoupon);

  // Dialog appointment line: venue time with its zone, plus the guest's time when it differs.
  const appointment = isKyh && kyh.phase !== 'idle' && flow.selectedSlot
    ? buildAppointmentLabels(flow.selectedSlot.startTime, profile.timezone, timezone)
    : null;

  const LocationIcon = eventType.locationType === 'google-meet' ? Video :
    eventType.locationType === 'in-person' ? Building2 :
      eventType.locationType === 'phone' ? Phone : MapPin;

  return (
    <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
      {/* Header */}
      <div className="relative px-4 py-5">
        <img src="/logo-dark.png" alt="Lifeline" className="h-12 mx-auto" />
        <div className="absolute top-1/2 right-4 -translate-y-1/2">
          <GoogleTranslate variant="navbar" />
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 px-4 pb-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] lg:grid-cols-[300px_1fr]">
              {/* Left: Event info */}
              <div className="p-6 border-b md:border-b-0 md:border-r border-gray-100">
                <button
                  onClick={() => navigate(`/cp/${slug}`)}
                  className="flex items-center gap-1 text-xs text-brand-textLight hover:text-brand-text mb-4"
                >
                  <ArrowLeft size={12} />
                  {profile.displayName}
                </button>

                <h2 className="text-lg font-bold text-brand-text">{eventType.name}</h2>

                <div className="mt-3 space-y-2 text-sm text-brand-textLight">
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-gray-400" />
                    <span>{eventType.duration} min</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <LocationIcon size={14} className="text-gray-400" />
                    <span>
                      {eventType.locationType === 'google-meet' ? 'Google Meet' :
                        eventType.locationType === 'in-person' ? eventType.locationDetails || 'In Person' :
                          eventType.locationType === 'phone' ? 'Phone Call' : eventType.locationDetails || 'Custom'}
                    </span>
                  </div>
                  {eventType.requiresPayment && eventType.price != null && eventType.price > 0 ? (
                    appliedCoupon ? (
                      <div className="notranslate">
                        <div className="flex items-baseline gap-2">
                          <span className="font-semibold text-brand-primary">
                            {formatPrice(appliedCoupon.finalPriceInCents, eventType.currency)}
                          </span>
                          <span className="text-xs text-brand-textLight line-through">
                            {formatPrice(eventType.price, eventType.currency)}
                          </span>
                        </div>
                        <div className="text-xs text-green-600 mt-0.5">
                          −{formatPrice(appliedCoupon.discountInCents, eventType.currency)} ({appliedCoupon.code})
                        </div>
                      </div>
                    ) : (
                      <div className="font-semibold text-brand-primary notranslate">
                        {formatPrice(eventType.price, eventType.currency)}
                      </div>
                    )
                  ) : (
                    <div className="font-semibold text-green-600">Free</div>
                  )}
                </div>

                {eventType.description && (
                  <p className="mt-4 text-sm text-brand-textLight whitespace-pre-line">{eventType.description}</p>
                )}

                {isKyh && (
                  <div className="mt-4 rounded-xl bg-brand-primaryLight p-3 text-sm leading-relaxed text-brand-primaryDark">
                    <p className="flex items-start gap-2">
                      <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{KYH_PREVIEW_LINE}</span>
                    </p>
                    <a
                      href={LIFELINE_APP_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 ml-6 flex w-fit items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                    >
                      <span className="shrink-0 rounded-lg bg-white p-1.5">
                        <QRCode value={LIFELINE_APP_LINK} size={72} level="M" aria-hidden="true" />
                      </span>
                      <span className="text-xs leading-snug">
                        <span className="block font-semibold">Scan to Download</span>
                        <span className="block opacity-80">Works on iOS &amp; Android</span>
                      </span>
                    </a>
                  </div>
                )}
              </div>

              {/* Right: Booking flow */}
              <div className="p-6">
                {isKyh && kyh.showReturnBanner && (
                  <div role="status" className="mb-4 flex items-start gap-3 rounded-xl border border-brand-secondary/60 bg-brand-secondaryLight p-3">
                    <Info aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#8A6516]" />
                    <p className="flex-1 text-sm leading-relaxed text-brand-text">{KYH_RETURN_BANNER}</p>
                    <button
                      type="button"
                      onClick={kyh.dismissReturnBanner}
                      aria-label="Close notice"
                      className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-brand-textLight hover:text-brand-text"
                    >
                      <X aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {isKyh && kyh.returnRetryMessage && !kyh.isReturning && (
                  <div role="alert" className="mb-4 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-3 sm:flex-row sm:items-center">
                    <p className="flex-1 text-sm leading-relaxed text-red-700">
                      <span key={`retry-${kyh.returnRetryMessage}`}>{kyh.returnRetryMessage}</span>
                    </p>
                    <button
                      type="button"
                      onClick={kyh.retryRelease}
                      className="min-h-[44px] shrink-0 rounded-lg bg-brand-primaryDark px-4 text-sm font-semibold text-white"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {kyh.isReturning && (
                  <div className="flex justify-center py-12">
                    <div className="w-8 h-8 border-3 border-brand-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                )}

                {/* Step: Date selection */}
                {(flow.step === 'date' || flow.step === 'time') && !kyh.isReturning && (
                  <div>
                    <h3
                      ref={kyh.timeHeadingRef}
                      tabIndex={-1}
                      className={`text-sm font-semibold text-brand-text outline-none ${upcomingCampDates.length ? 'mb-1' : 'mb-4'}`}
                    >
                      Select a Date & Time
                    </h3>
                    {upcomingCampDates.length > 0 && (
                      <div className="mb-4 text-sm text-brand-textLight">
                        <p className="font-medium text-brand-primaryDark">Camp dates: {formatCampDateRanges(upcomingCampDates)}</p>
                        {bookingOpensOn && (
                          <p className="mt-0.5 text-xs">Bookings for these dates open on {format(bookingOpensOn, 'MMM d')}.</p>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_200px] gap-6">
                      <div>
                        <CalendarPicker
                          selectedDate={flow.selectedDate}
                          onSelectDate={flow.selectDate}
                          minDate={minDate}
                          maxDate={maxDate}
                          availableDays={availableDays}
                          availableDates={availableDates}
                          initialMonth={campMonth}
                          primaryColor="#2D8B6F"
                        />
                        <div className="mt-3">
                          <TimezoneSelector value={timezone} onChange={setTimezone} />
                        </div>
                      </div>

                      {/* Time slots */}
                      {flow.selectedDate && (
                        <div>
                          <p className="text-xs font-medium text-brand-textLight mb-2">
                            {new Date(flow.selectedDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                          </p>
                          <TimeSlotPicker
                            slots={slots}
                            selectedSlot={flow.selectedSlot}
                            onSelectSlot={kyh.selectSlot}
                            loading={slotsLoading}
                            error={slotsError}
                            primaryColor="#2D8B6F"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Step: Form. KYH keeps it mounted after the booking is created so typed values
                    survive a checkout error. */}
                {(flow.step === 'form' || (isKyh && flow.step === 'success')) && flow.selectedSlot && !kyh.isReturning && (
                  <div>
                    <button
                      // useBookingFlow.goBack ignores 'success'; the KYH form can show there (e.g. after a bfcache return).
                      onClick={isKyh && flow.step === 'success' ? kyh.backToTimeList : flow.goBack}
                      className="flex items-center gap-1 text-xs text-brand-textLight hover:text-brand-text mb-4"
                    >
                      <ArrowLeft size={12} />
                      Back
                    </button>

                    <h3 className="text-sm font-semibold text-brand-text mb-1">
                      Enter Your Details
                    </h3>
                    <p className="text-xs text-brand-textLight mb-4">
                      {flow.selectedSlot.displayTime}
                    </p>

                    {eventType.requiresPayment && eventType.price != null && eventType.price > 0 && (
                      <div className="mb-4">
                        <CouponInput
                          priceInCents={eventType.price}
                          programSlug={eventType.programSlug || ''}
                          eventTypeId={eventType.id}
                          applied={appliedCoupon}
                          onApplied={setAppliedCoupon}
                          onRemoved={() => setAppliedCoupon(null)}
                          disabled={isKyh ? kyh.isBusy : flow.submitting}
                        />
                      </div>
                    )}

                    <div data-clarity-mask={linkPrefill ? 'true' : undefined}>
                    <BookingForm
                      customQuestions={eventType.customQuestions}
                      onSubmit={handleBookingSubmit}
                      submitting={isKyh ? kyh.isBusy : flow.submitting}
                      // KYH shows only its own mapped text (never a raw "Failed to fetch" from the hook).
                      error={isKyh ? kyh.bookingError : flow.error}
                      primaryColor="#2D8B6F"
                      requirePhone={true}
                      submitLabel={formSubmitLabel(isKyh, isPaid)}
                      initialValues={formInitialValues}
                      submitButtonRef={kyh.submitButtonRef}
                    />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {isKyh && kyh.phase !== 'idle' && flow.selectedSlot && (
        <KyhPrepModal
          phase={kyh.phase}
          appointmentTime={appointment?.time ?? flow.selectedSlot.displayTime}
          guestTime={appointment?.guestTime ?? null}
          location={formatLocationLine(eventType.locationDetails)}
          slotStart={flow.selectedSlot.startTime}
          isPaid={isPaid}
          preTicked={kyh.preTicked}
          checkoutError={kyh.checkoutError}
          checkoutCanRetry={kyh.checkoutCanRetry}
          isReleasing={kyh.isReleasing}
          returnFocusRef={kyh.submitButtonRef}
          onConfirm={kyh.confirmPrep}
          onBack={kyh.closePrep}
          onRetryCheckout={kyh.retryCheckout}
          onPickAnotherTime={kyh.pickAnotherTime}
        />
      )}

      {/* Footer */}
      <div className="py-4 text-center">
        <p className="text-xs text-brand-textLight">
          Powered by{' '}
          <a href="https://atlifeline.org" className="text-brand-primary hover:underline">
            Lifeline
          </a>
        </p>
      </div>
    </div>
  );
}
