import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { addDays } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { apiRequest } from '@/services/api';
import { useTimezone } from '@/hooks/useTimezone';
import { useAvailableSlots } from '@/hooks/useAvailableSlots';
import BookingLayout from '@/components/booking/BookingLayout';
import CalendarPicker from '@/components/booking/CalendarPicker';
import TimeSlotPicker from '@/components/booking/TimeSlotPicker';
import TimezoneSelector from '@/components/booking/TimezoneSelector';
import GoogleTranslate from '@/components/GoogleTranslate';
import { LANGUAGES, useGoogleTranslate } from '@/contexts/GoogleTranslateContext';
import type { Booking, EventType, AvailableSlot, SchedulingProfile } from '@/types/scheduling';
import { DAYS_OF_WEEK } from '@/types/scheduling';
import { monthStartOf, toLocalDateKey } from '@/utils/campDates';
import { campMinDate, readRescheduleError, upcomingCampDates, usesCampDates } from '@/utils/bookingReschedule';

const BRAND_GREEN = '#2D8B6F';
// BookingLayout reads only branding.primaryColor (its top accent bar) from the profile it is given.
const BRAND_LAYOUT_PROFILE = { branding: { primaryColor: BRAND_GREEN } } as SchedulingProfile;

const CARD = 'bg-white rounded-2xl shadow-sm border border-gray-100';

function Shell({ children, maxWidth }: { children: React.ReactNode; maxWidth?: 'sm' | 'md' | 'lg' | 'xl' }) {
  return (
    <BookingLayout profile={BRAND_LAYOUT_PROFILE} maxWidth={maxWidth}>
      <div style={{ colorScheme: 'light' }}>
        <div className="flex justify-end mb-3">
          <GoogleTranslate variant="navbar" />
        </div>
        {children}
      </div>
    </BookingLayout>
  );
}

export default function BookingReschedulePage() {
  const { token } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();
  const { timezone, setTimezone } = useTimezone();
  const { currentLanguage, changeLanguage } = useGoogleTranslate();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const { slots, loading: slotsLoading, error: slotsError, refetch } = useAvailableSlots({
    eventTypeId: eventType?.id || '',
    date: selectedDate || '',
    timezone,
    enabled: !!eventType && !!selectedDate,
  });

  // Emails link here with ?lang=<booking language>. The provider reads it on a full page load;
  // this also covers in-app navigation.
  const langParam = searchParams.get('lang');
  useEffect(() => {
    if (langParam && langParam !== currentLanguage && LANGUAGES.some(l => l.code === langParam)) {
      changeLanguage(langParam);
    }
    // Only when the link's language changes; the guest may pick another language afterwards.
  }, [langParam]);

  useEffect(() => {
    if (!token) return;
    loadBooking();
  }, [token]);

  const loadBooking = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await apiRequest<{ booking: Booking; eventType: EventType | null }>(
        `/scheduling/bookings/reschedule/${token}`
      );
      setBooking(data.booking);
      setEventType(data.eventType);
      if (data.booking.timezone) {
        setTimezone(data.booking.timezone);
      }
    } catch (err: any) {
      setError(err.data?.error || 'This reschedule link is invalid or expired.');
    } finally {
      setLoading(false);
    }
  };

  const availableDays = useMemo(() => {
    if (!eventType) return undefined;
    const dayIndexMap: Record<string, number> = {
      sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
      thursday: 4, friday: 5, saturday: 6,
    };
    return DAYS_OF_WEEK
      .filter(day => (eventType.availability?.[day] || []).length > 0)
      .map(day => dayIndexMap[day]);
  }, [eventType]);

  // KYH camps: offer only the open camp dates (same rule as the CP booking page and the server).
  const isCamp = usesCampDates(eventType);
  const campDates = useMemo(() => {
    if (!isCamp || !eventType) return [];
    return upcomingCampDates(eventType.dateOverrides, toLocalDateKey(new Date()));
  }, [isCamp, eventType]);

  const handleSelectDate = (date: string) => {
    setSelectedDate(date);
    setSelectedSlot(null);
    setSubmitError(null);
  };

  const handleSelectSlot = (slot: AvailableSlot) => {
    setSelectedSlot(slot);
    setSubmitError(null);
  };

  const handleReschedule = async () => {
    if (!token || !selectedSlot) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await apiRequest(`/scheduling/bookings/reschedule/${token}`, {
        method: 'PUT',
        body: { newStartTime: selectedSlot.startTime, timezone },
      });
      setSuccess(true);
    } catch (err: unknown) {
      const { message, isConflict } = readRescheduleError(err);
      setSubmitError(message);
      if (isConflict) {
        // The time is gone or not offered: drop it and show the times that are left.
        setSelectedSlot(null);
        refetch();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Shell>
        <div key="loading" className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </Shell>
    );
  }

  if (error && !booking) {
    return (
      <Shell>
        <div key="load-error" className="text-center py-20">
          <p className="text-brand-textLight">{error}</p>
        </div>
      </Shell>
    );
  }

  if (success) {
    return (
      <Shell maxWidth="md">
        <div key="success" className={`${CARD} p-8 text-center`}>
          <div className="w-14 h-14 rounded-full bg-brand-primaryLight flex items-center justify-center mx-auto mb-4">
            <Clock size={24} className="text-brand-primary" />
          </div>
          <h2 className="text-xl font-bold text-brand-text mb-1">Rescheduled!</h2>
          <p className="text-sm text-brand-textLight">
            Your booking has been rescheduled. A confirmation email will be sent shortly.
          </p>
        </div>
      </Shell>
    );
  }

  if (!booking || !eventType) {
    return (
      <Shell>
        <div key="unavailable" className="text-center py-20">
          <p className="text-brand-textLight">
            This booking can't be rescheduled online. Please contact your care partner.
          </p>
        </div>
      </Shell>
    );
  }

  const currentTime = (() => {
    try {
      const date = formatInTimeZone(new Date(booking.startTime), booking.timezone, 'MMM d, yyyy');
      const time = formatInTimeZone(new Date(booking.startTime), booking.timezone, 'h:mm a');
      return `${date} at ${time}`;
    } catch { return ''; }
  })();

  const noCampDates = isCamp && campDates.length === 0;

  // The Google Translate widget swaps text nodes, so React would update a detached node and the
  // page would keep showing the first date's label and times. A new key per date, zone, error and
  // slot list gives fresh elements (TimeSlotPicker keys its buttons by position).
  const slotPanelKey = [selectedDate, timezone, slotsError ?? '', slots.map(s => s.startTime).join(',')].join('|');

  return (
    <Shell maxWidth="lg">
      <div key="picker" className={`${CARD} p-6`}>
        <h2 className="text-lg font-bold text-brand-text mb-1">Reschedule Booking</h2>
        <p className="text-sm text-brand-textLight mb-2">
          {eventType.name} - Currently: {currentTime}
        </p>

        {noCampDates ? (
          <p className="mt-4 p-4 text-sm text-brand-text bg-brand-primaryLight rounded-lg">
            No other camp dates are open right now. Your current appointment is still booked.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_200px] gap-6 mt-4">
            <div>
              {isCamp ? (
                <CalendarPicker
                  selectedDate={selectedDate}
                  onSelectDate={handleSelectDate}
                  minDate={campMinDate(new Date(), eventType.minNotice)}
                  maxDate={addDays(new Date(), eventType.maxAdvance)}
                  availableDays={availableDays}
                  availableDates={campDates}
                  initialMonth={monthStartOf(campDates[0])}
                  primaryColor={BRAND_GREEN}
                />
              ) : (
                <CalendarPicker
                  selectedDate={selectedDate}
                  onSelectDate={handleSelectDate}
                  minDate={addDays(new Date(), Math.ceil(eventType.minNotice / (60 * 24)) || 0)}
                  maxDate={addDays(new Date(), eventType.maxAdvance)}
                  availableDays={availableDays}
                  primaryColor={BRAND_GREEN}
                />
              )}
              <div className="mt-3">
                <TimezoneSelector value={timezone} onChange={setTimezone} />
              </div>
            </div>

            {selectedDate && (
              <div key={slotPanelKey}>
                <p className="text-xs font-medium text-brand-textLight mb-2">
                  {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </p>
                <TimeSlotPicker
                  slots={slots}
                  selectedSlot={selectedSlot}
                  onSelectSlot={handleSelectSlot}
                  loading={slotsLoading}
                  error={slotsError}
                  primaryColor={BRAND_GREEN}
                />
              </div>
            )}
          </div>
        )}

        {(selectedSlot || submitError) && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {selectedSlot && (
              <>
                <button
                  onClick={handleReschedule}
                  disabled={submitting}
                  className="px-4 py-2 text-sm bg-brand-primaryDark text-white rounded-lg hover:bg-brand-primary disabled:opacity-50"
                >
                  {submitting ? <span key="busy">Rescheduling...</span> : <span key="idle">Confirm Reschedule</span>}
                </button>
                <button
                  onClick={() => { setSelectedSlot(null); setSelectedDate(null); setSubmitError(null); }}
                  className="px-4 py-2 text-sm text-brand-textLight hover:text-brand-text"
                >
                  Cancel
                </button>
              </>
            )}
            {submitError && (
              <p key={submitError} role="alert" className="w-full text-sm text-red-700">
                {submitError}
              </p>
            )}
          </div>
        )}
      </div>
    </Shell>
  );
}
