import React, { useState, useEffect, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle, Calendar, Clock, Building2, Smartphone, ClipboardList, Download, Video, ExternalLink, Loader2, AlertCircle } from 'lucide-react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { formatInTimeZone } from 'date-fns-tz';
import type { Booking } from '@/types/scheduling';
import { generateICS, getGoogleCalendarUrl } from '@/utils/calendarUtils';
import GoogleTranslate from '@/components/GoogleTranslate';
import HearAboutUsCard from '@/components/enrollment/HearAboutUsCard';
import { recordBlogConversion } from '@/services/blogTracking';
import { isKyhInPerson } from '@/functions/src/shared/kyhPrep';
import { formatAppointmentTime, resolveVenueTimezone } from '@/functions/src/scheduling/venueTime';
import {
  CONFIRMING_AFTER_MS,
  KYH_FASTING_UNDER_4H,
  calendarDescription,
  fastingStepText,
  selectSuccessView,
  shouldShowHearAboutUs,
} from '@/utils/kyhSuccessPage';
import { clearKyhAttemptState, getSessionStorage } from '@/utils/kyhPrepFlow';

const APP_DOWNLOAD_LINK = 'https://onelink.to/9nwhss';

interface BookingDetails {
  ready: boolean;
  eventName: string | null;
  venueTz: string | null;
}

export default function KyhBookingSuccessPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const bookingId = searchParams.get('booking_id');
  const sessionId = searchParams.get('session_id');

  const isFreeBooking = searchParams.get('free') === 'true';

  const [booking, setBooking] = useState<Booking | null>(null);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // After ~8 s without "paid", show the page ("Confirming your payment…") instead of a spinner.
  const [waitedLong, setWaitedLong] = useState(false);
  // Event name (calendar title, receipt) and the venue's time zone (in-person times).
  const [details, setDetails] = useState<BookingDetails>({ ready: false, eventName: null, venueTz: null });
  // Set once the hear-about-us card has been shown unanswered, so it can stay and say "Thanks!".
  const [hearAboutUsKeptOpen, setHearAboutUsKeptOpen] = useState(false);
  const unsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!bookingId || !db) {
      setError('Invalid booking reference.');
      return;
    }

    // Listen to booking document for real-time payment status updates
    const bookingRef = doc(db, 'lifeline_bookings', bookingId);
    const unsub = onSnapshot(
      bookingRef,
      (snap) => {
        if (!snap.exists()) {
          setError('Booking not found.');
          return;
        }

        const data = { id: snap.id, ...snap.data() } as Booking;
        setBooking(data);

        if (data.paymentStatus === 'paid' || data.paymentStatus === 'not_required') {
          setPaymentConfirmed(true);
        }
      },
      (err) => {
        console.error('Error listening to booking:', err);
        setError('Failed to load booking details.');
      }
    );

    unsubRef.current = unsub;
    return () => unsub();
  }, [bookingId]);

  useEffect(() => {
    const timer = setTimeout(() => setWaitedLong(true), CONFIRMING_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  // One read each for the event name and the venue time zone. A failed read falls back to
  // defaults; it never blocks the page.
  const loadedBookingId = booking?.id;
  const eventTypeId = booking?.eventTypeId;
  const profileId = booking?.profileId;
  useEffect(() => {
    if (!loadedBookingId) return;
    const firestore = db;
    if (!firestore) {
      setDetails({ ready: true, eventName: null, venueTz: null });
      return;
    }
    let cancelled = false;
    (async () => {
      const [eventSnap, profileSnap] = await Promise.allSettled([
        eventTypeId ? getDoc(doc(firestore, 'lifeline_event_types', eventTypeId)) : Promise.resolve(null),
        profileId ? getDoc(doc(firestore, 'lifeline_scheduling_profiles', profileId)) : Promise.resolve(null),
      ]);
      if (cancelled) return;
      const name: unknown = eventSnap.status === 'fulfilled' && eventSnap.value?.exists() ? eventSnap.value.data().name : null;
      const tz: unknown = profileSnap.status === 'fulfilled' && profileSnap.value?.exists() ? profileSnap.value.data().timezone : null;
      setDetails({
        ready: true,
        eventName: typeof name === 'string' && name.trim() ? name.trim() : null,
        venueTz: typeof tz === 'string' ? tz : null,
      });
    })();
    return () => { cancelled = true; };
  }, [loadedBookingId, eventTypeId, profileId]);

  const answeredOnDoc = !!booking?.hearAboutUs;
  useEffect(() => {
    if (loadedBookingId && !answeredOnDoc) setHearAboutUsKeptOpen(true);
  }, [loadedBookingId, answeredOnDoc]);

  // Lets the blog stats credit articles this visitor read. The server verifies the booking, and
  // the nightly rollup counts it only once it is paid or free (the webhook can land after this page).
  useEffect(() => {
    if (!booking || booking.programSlug !== 'kyh') return;
    try { recordBlogConversion({ kind: 'kyh_booking', refId: booking.id }); } catch { /* never affects the page */ }
  }, [booking?.id, booking?.programSlug]);

  // The checkout stash and the KYH prep ack belong to this booking attempt (Ruling R25): forget them,
  // so the next person booking in this tab ticks the boxes themselves. Storage errors are ignored.
  useEffect(() => {
    if (!loadedBookingId) return;
    clearKyhAttemptState(getSessionStorage(), loadedBookingId, eventTypeId);
  }, [loadedBookingId, eventTypeId]);

  // Determine if this is a free booking (from URL param or booking data)
  const isBookingFree = isFreeBooking || booking?.paymentStatus === 'not_required';

  const view = selectSuccessView({
    hasError: !!error,
    booking,
    isFreeParam: isFreeBooking,
    paidSeen: paymentConfirmed,
    waitedLong,
    detailsReady: details.ready,
  });

  // Loading / processing state — skip payment spinner for free bookings
  if (view === 'loading' || view === 'processing') {
    return (
      <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
        <div className="px-4 py-5">
          <img src="/logo-dark.png" alt="Lifeline" className="h-12 mx-auto" />
        </div>
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <div className="w-12 h-12 border-3 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-brand-text mb-2">Processing your payment...</h2>
            <p className="text-sm text-brand-textLight">
              Please wait while we confirm your booking. This usually takes a few seconds.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'error' || !booking) {
    return (
      <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
        <div className="px-4 py-5">
          <img src="/logo-dark.png" alt="Lifeline" className="h-12 mx-auto" />
        </div>
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <p className="text-brand-textLight">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  const pageHeader = (
    <div className="relative px-4 py-5">
      <img src="/logo-dark.png" alt="Lifeline" className="h-12 mx-auto" />
      <div className="absolute top-1/2 right-4 -translate-y-1/2">
        <GoogleTranslate variant="navbar" />
      </div>
    </div>
  );

  const pageFooter = (
    <div className="py-4 text-center">
      <p className="text-xs text-brand-textLight">
        Powered by{' '}
        <a href="https://atlifeline.org" className="text-brand-primary hover:underline">
          Lifeline
        </a>
      </p>
    </div>
  );

  // Expired hold, failed payment or cancelled: say so instead of spinning forever.
  if (view === 'inactive') {
    return (
      <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
        {pageHeader}
        <div className="flex-1 px-4 pb-8">
          <div className="max-w-[640px] mx-auto">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
                <AlertCircle size={32} className="text-brand-textLight" />
              </div>
              <h1 className="text-xl font-bold text-brand-text mb-4">
                This booking is no longer active.
              </h1>
              <Link
                to={`/cp/${slug ?? ''}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-primaryDark text-white rounded-lg hover:bg-brand-primary transition-colors text-sm font-medium"
              >
                Book a new time
              </Link>
            </div>
          </div>
        </div>
        {pageFooter}
      </div>
    );
  }

  const isConfirmed = view === 'confirmed';
  const kyhInPerson = isKyhInPerson(booking);
  const isInPerson = booking.locationType === 'in-person';
  const isOnlineLocation = (booking.meetingLink || booking.locationDetails || '').startsWith('http');
  // In-person times are shown in the venue's time zone (CP profile, default Central) with the zone named.
  const displayTz = isInPerson ? resolveVenueTimezone(details.venueTz) : (booking.timezone || 'UTC');
  const eventTitle = details.eventName || 'Lifeline session';

  const appointment = (() => {
    try {
      return formatAppointmentTime({
        startIso: booking.startTime,
        venueTz: displayTz,
        guestTz: isInPerson ? booking.timezone : null,
        lang: 'en',
      });
    } catch {
      return null;
    }
  })();

  const placeLabel = (() => {
    if (isInPerson) return booking.locationDetails || 'In person';
    if (isOnlineLocation) return 'Online';
    if (booking.locationType === 'google-meet') return 'Google Meet';
    if (booking.locationType === 'phone') return 'Phone call';
    return booking.locationDetails || '';
  })();

  const formattedDate = (() => {
    try {
      return formatInTimeZone(new Date(booking.startTime), displayTz, 'EEEE, MMMM d, yyyy');
    } catch {
      return 'Date unavailable';
    }
  })();

  const formattedTime = (() => {
    try {
      const start = formatInTimeZone(new Date(booking.startTime), displayTz, 'h:mm a');
      const end = formatInTimeZone(new Date(booking.endTime), displayTz, 'h:mm a');
      const zone = isInPerson && appointment?.zoneAbbr ? ` ${appointment.zoneAbbr}` : '';
      return `${start} - ${end}${zone}`;
    } catch {
      return '';
    }
  })();

  const locationDisplay = (() => {
    if (booking.locationType === 'in-person') return booking.locationDetails || 'In Person';
    if (booking.locationType === 'google-meet') return 'Google Meet (link will be emailed)';
    if (booking.locationType === 'phone') return 'Phone Call';
    return booking.locationDetails || 'Details will be shared via email';
  })();

  const maskedPhone = booking.invitee?.phone
    ? booking.invitee.phone.replace(/(\+\d{1,3}\s?\d{2})\d+(\d{3})/, '$1XXX $2')
    : null;

  const formatPaymentAmount = () => {
    if (!booking.amountPaid) return null;
    const amount = booking.amountPaid / 100;
    return `$${amount.toFixed(2)}`;
  };

  const paymentDate = (() => {
    try {
      return new Date(booking.updatedAt || booking.createdAt).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  })();

  // "Where did you hear about us?" — optional, below the calendar, only once the booking is confirmed.
  const canShowHearAboutUs = !!(booking.id && booking.invitee?.email);
  const showHearAboutUs = isConfirmed && shouldShowHearAboutUs({
    canShow: canShowHearAboutUs,
    answeredOnDoc,
    keptOpen: hearAboutUsKeptOpen,
  });

  const fastingText = fastingStepText(booking.startTime, Date.now());

  const calendarEvent = {
    title: eventTitle,
    description: calendarDescription({
      isKyhInPerson: kyhInPerson,
      meetingLink: booking.meetingLink,
      locationDetails: booking.locationDetails,
    }),
    location: isOnlineLocation ? 'Online' : (booking.locationDetails || ''),
    startDate: new Date(booking.startTime),
    endDate: new Date(booking.endTime),
    url: booking.meetingLink || undefined,
  };

  // One line: "Thu, Oct 22 · 9:15 AM CDT · Oromo Church". Keyed so a changed label replaces the
  // element (safe with the Google Translate widget). The venue name is never translated.
  const appointmentLine = appointment ? (
    <div key={`${appointment.fullLabel}|${placeLabel}|${appointment.guestLocalLabel ?? ''}`}>
      <p className="text-sm font-medium text-brand-text mb-1">
        <span>{appointment.fullLabel}</span>
        {placeLabel && (
          <>
            <span aria-hidden="true"> · </span>
            <span className={isInPerson ? 'notranslate' : undefined} translate={isInPerson ? 'no' : undefined}>{placeLabel}</span>
          </>
        )}
      </p>
      {appointment.guestLocalLabel && (
        <p className="text-xs text-brand-textLight mb-1">({appointment.guestLocalLabel})</p>
      )}
    </div>
  ) : null;

  const stepNumber = (n: number) => (
    <div aria-hidden="true" className="w-7 h-7 rounded-full bg-brand-primaryLight flex items-center justify-center flex-shrink-0 mt-0.5">
      <span className="text-xs font-bold text-brand-primary">{n}</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
      {/* Header */}
      {pageHeader}

      {/* Main content */}
      <div className="flex-1 px-4 pb-8">
        <div className="max-w-[640px] mx-auto space-y-5">
          {/* 1. Header: booked (or confirming) + one-line date · time ZONE · place */}
          {isConfirmed ? (
            <div key="booked" className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
                <CheckCircle size={32} className="text-green-600" />
              </div>
              <h1 className="text-xl font-bold text-brand-text mb-1">
                Your Session is Booked!
              </h1>
              {appointmentLine}
              {isBookingFree && !booking.userEmailSent ? (
                <p key="free-confirmed" className="text-sm text-brand-textLight">
                  Your free session has been confirmed.
                </p>
              ) : (
                <p key="email-sent" className="text-sm text-brand-textLight">
                  A confirmation email has been sent to {booking.invitee?.email}.
                </p>
              )}
            </div>
          ) : (
            <div key="confirming" className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-brand-primaryLight flex items-center justify-center mx-auto mb-4">
                <Loader2 size={32} className="text-brand-primary animate-spin" />
              </div>
              <h1 className="text-xl font-bold text-brand-text mb-1">
                Confirming your payment…
              </h1>
              {appointmentLine}
              <p className="text-sm text-brand-textLight">
                This page updates by itself when your payment is confirmed.
              </p>
            </div>
          )}

          {/* 2. Next steps — always visible, never behind the attribution question */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-sm font-semibold text-brand-text mb-4">Next Steps</h2>
            <ol role="list" className="space-y-5">
              {booking.programSlug === 'kyh' ? (
                <>
                  {/* KYH-specific steps */}
                  {/* Step 1: Download app */}
                  <li className="flex gap-3">
                    {stepNumber(1)}
                    <div className="flex-1">
                      <p className="text-sm font-medium text-brand-text">
                        Download the Lifeline App
                      </p>
                      <p className="text-xs text-brand-textLight mt-1">
                        Get the app to complete your health assessments before your session.
                      </p>
                      <a
                        href={APP_DOWNLOAD_LINK}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 mt-2 px-4 py-2 text-xs font-medium text-white bg-brand-primary rounded-lg hover:bg-brand-primaryDark transition-colors"
                      >
                        <Download size={14} />
                        Download App
                      </a>
                    </div>
                  </li>

                  {/* Step 2: Sign in */}
                  <li className="flex gap-3">
                    {stepNumber(2)}
                    <div className="flex-1">
                      <p className="text-sm font-medium text-brand-text">
                        Sign in with your phone number
                      </p>
                      {maskedPhone && (
                        <p className="text-xs text-brand-textLight mt-1 flex items-center gap-1">
                          <Smartphone size={12} />
                          {maskedPhone}
                        </p>
                      )}
                    </div>
                  </li>

                  {/* Step 3: Complete assessments */}
                  <li className="flex gap-3">
                    {stepNumber(3)}
                    <div className="flex-1">
                      <p className="text-sm font-medium text-brand-text">
                        Complete your health assessments
                      </p>
                      <p className="text-xs text-brand-textLight mt-1 flex items-center gap-1">
                        <ClipboardList size={12} />
                        Complete these before your session for the best experience
                      </p>
                    </div>
                  </li>

                  {/* Step 4: Fasting (in-person KYH only); short-notice wording when under 4 hours away */}
                  {kyhInPerson && (
                    <li className="flex gap-3">
                      {stepNumber(4)}
                      <div className="flex-1">
                        <p className="text-sm font-medium text-brand-text">
                          <span key={fastingText === KYH_FASTING_UNDER_4H ? 'fasting-short' : 'fasting'}>{fastingText}</span>
                        </p>
                      </div>
                    </li>
                  )}
                </>
              ) : (
                <>
                  {/* Generic session steps */}
                  <li className="flex gap-3">
                    {stepNumber(1)}
                    <div className="flex-1">
                      <p className="text-sm font-medium text-brand-text">
                        You'll receive a confirmation email with session details
                      </p>
                    </div>
                  </li>

                  {(booking.meetingLink || (booking.locationDetails || '').startsWith('http')) && (
                    <li className="flex gap-3">
                      {stepNumber(2)}
                      <div className="flex-1">
                        <p className="text-sm font-medium text-brand-text">
                          Use the Join Meeting link above at your session time
                        </p>
                      </div>
                    </li>
                  )}

                  {/* Step 3: Explore app */}
                  <li className="flex gap-3">
                    {stepNumber((booking.meetingLink || (booking.locationDetails || '').startsWith('http')) ? 3 : 2)}
                    <div className="flex-1">
                      <p className="text-sm font-medium text-brand-text">
                        Explore our wellness app
                      </p>
                      <p className="text-xs text-brand-textLight mt-1">
                        Specially curated for your health & wellness journey
                      </p>
                      <a
                        href="https://onelink.to/9nwhss"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 mt-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors text-xs font-medium"
                      >
                        <Download size={14} />
                        Download App
                      </a>
                    </div>
                  </li>
                </>
              )}
            </ol>
          </div>

          {/* 3. Session details */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-sm font-semibold text-brand-text mb-4">Session Details</h2>
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <Calendar size={16} className="text-brand-primary flex-shrink-0" />
                <span key={formattedDate} className="text-brand-text">{formattedDate}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Clock size={16} className="text-brand-primary flex-shrink-0" />
                <span key={formattedTime} className="text-brand-text">{formattedTime}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Building2 size={16} className="text-brand-primary flex-shrink-0" />
                {(booking.meetingLink || booking.locationDetails || '').startsWith('http') ? (
                  <a
                    href={booking.meetingLink || booking.locationDetails}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors text-sm font-medium"
                  >
                    <Video size={16} />
                    Join Meeting
                    <ExternalLink size={14} />
                  </a>
                ) : (
                  <span className="text-brand-text">{locationDisplay}</span>
                )}
              </div>
            </div>
          </div>

          {/* 4. Add to Calendar */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-sm font-semibold text-brand-text mb-3">Add to Calendar</h2>
            <div className="flex flex-wrap gap-2">
              <a
                href={getGoogleCalendarUrl(calendarEvent)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-brand-text hover:bg-gray-50 transition-colors"
              >
                <img src="https://upload.wikimedia.org/wikipedia/commons/a/a5/Google_Calendar_icon_%282020%29.svg" alt="" className="w-4 h-4" />
                Google Calendar
              </a>
              <button
                onClick={() => {
                  const ics = generateICS(calendarEvent);
                  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'session.ics';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-brand-text hover:bg-gray-50 transition-colors"
              >
                <Calendar size={16} />
                Apple / Outlook (.ics)
              </button>
            </div>
          </div>

          {/* 5. Where did you hear about us? — optional; says "Thanks!" after an answer */}
          {showHearAboutUs && (
            <HearAboutUsCard
              optional
              kind="booking"
              id={booking.id}
              alreadyAnswered={false}
              onComplete={() => setHearAboutUsKeptOpen(true)}
            />
          )}

          {/* 6. Payment receipt — hidden for free bookings and until the payment is confirmed */}
          {isConfirmed && !isBookingFree && booking.amountPaid && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-sm font-semibold text-brand-text mb-4">Payment Receipt</h2>
              <div className="space-y-2 text-sm">
                {booking.couponCode && typeof booking.originalPriceInCents === 'number' && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-brand-textLight">Subtotal</span>
                      <span className="text-brand-text">${(booking.originalPriceInCents / 100).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-green-600">
                      <span>Discount ({booking.couponCode})</span>
                      <span>−${((booking.discountInCents || 0) / 100).toFixed(2)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between">
                  <span className="text-brand-textLight">Amount</span>
                  <span className="font-medium text-brand-text">{formatPaymentAmount()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-textLight">Date</span>
                  <span key={paymentDate} className="text-brand-text">{paymentDate}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-brand-textLight">Session</span>
                  <span key={eventTitle} className="text-brand-text text-right">{eventTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-textLight">Status</span>
                  <span className="text-green-600 font-medium">Paid</span>
                </div>
              </div>
            </div>
          )}

          {/* Free session indicator — covers free events + 100%-coupon paths */}
          {isConfirmed && isBookingFree && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              {booking.couponCode && typeof booking.originalPriceInCents === 'number' ? (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-brand-textLight">Subtotal</span>
                    <span className="text-brand-text">${(booking.originalPriceInCents / 100).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-green-600">
                    <span>Discount ({booking.couponCode})</span>
                    <span>−${((booking.discountInCents || 0) / 100).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-gray-100">
                    <span className="text-brand-textLight">Total</span>
                    <span className="font-semibold text-green-600">Free</span>
                  </div>
                </div>
              ) : (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-brand-textLight">Session Fee</span>
                  <span className="font-semibold text-green-600">Free</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      {pageFooter}
    </div>
  );
}
