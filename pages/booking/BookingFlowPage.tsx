import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, Video, Phone, Building2 } from 'lucide-react';
import { addDays, addMinutes } from 'date-fns';
import { apiRequest } from '@/services/api';
import { useTimezone } from '@/hooks/useTimezone';
import { useAvailableSlots } from '@/hooks/useAvailableSlots';
import { useBookingFlow } from '@/hooks/useBookingFlow';
import BookingLayout from '@/components/booking/BookingLayout';
import CalendarPicker from '@/components/booking/CalendarPicker';
import TimeSlotPicker from '@/components/booking/TimeSlotPicker';
import TimezoneSelector from '@/components/booking/TimezoneSelector';
import BookingForm from '@/components/booking/BookingForm';
import BookingConfirmation from '@/components/booking/BookingConfirmation';
import type { SchedulingProfile, EventType } from '@/types/scheduling';
import { DAYS_OF_WEEK } from '@/types/scheduling';
import { ga4, clarity, isAnalyticsEnabled } from '@/services/analytics';

export default function BookingFlowPage() {
  const { username, eventSlug } = useParams<{ username: string; eventSlug: string }>();
  const navigate = useNavigate();
  const { timezone, setTimezone } = useTimezone();

  const [profile, setProfile] = useState<SchedulingProfile | null>(null);
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const flow = useBookingFlow();
  const hasTrackedStartRef = useRef(false);
  const hasTrackedCompleteRef = useRef(false);

  const { slots, loading: slotsLoading, error: slotsError } = useAvailableSlots({
    eventTypeId: eventType?.id || '',
    date: flow.selectedDate || '',
    timezone,
    enabled: !!eventType && !!flow.selectedDate,
  });

  useEffect(() => {
    if (!username || !eventSlug) return;
    loadEventType();
  }, [username, eventSlug]);

  const loadEventType = async () => {
    if (!username || !eventSlug) return;
    setPageLoading(true);
    try {
      const p = await apiRequest<SchedulingProfile>(`/scheduling/profiles/${username}`);
      setProfile(p);
      const { eventTypes } = await apiRequest<{ eventTypes: EventType[] }>(`/scheduling/profiles/${username}/event-types`);
      const et = eventTypes.find(e => e.slug === eventSlug);
      if (!et) {
        setPageError('Event type not found.');
        return;
      }
      setEventType(et);

      // Track booking_started event
      if (!hasTrackedStartRef.current && isAnalyticsEnabled()) {
        hasTrackedStartRef.current = true;
        ga4.bookingStarted({
          event_type_name: et.name,
          event_type_id: et.id,
          duration: et.duration,
        });
        clarity.startBookingFlow();
      }
    } catch (err: any) {
      setPageError('Failed to load booking page.');
    } finally {
      setPageLoading(false);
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
      .filter(day => eventType.availability[day].length > 0)
      .map(day => dayIndexMap[day]);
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

  const handleBookingSubmit = async (formData: { name: string; email: string; phone?: string; notes?: string; answers?: Record<string, any> }) => {
    if (!eventType || !flow.selectedSlot) return;
    await flow.submitBooking({
      eventTypeId: eventType.id,
      startTime: flow.selectedSlot.startTime,
      timezone,
      invitee: {
        ...formData,
        answers: formData.answers,
      },
      source: 'booking-page',
    });
  };

  if (pageLoading) {
    return (
      <BookingLayout>
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </BookingLayout>
    );
  }

  if (pageError || !eventType || !profile) {
    return (
      <BookingLayout>
        <div className="text-center py-20">
          <p className="text-gray-500 dark:text-gray-400">{pageError || 'Not found.'}</p>
          <button onClick={() => navigate(`/book/${username}`)} className="mt-3 text-sm text-blue-600 hover:text-blue-700">
            Back to booking page
          </button>
        </div>
      </BookingLayout>
    );
  }

  const primaryColor = profile.branding?.primaryColor || '#3B82F6';
  const LocationIcon = eventType.locationType === 'google-meet' ? Video :
    eventType.locationType === 'in-person' ? Building2 :
      eventType.locationType === 'phone' ? Phone : MapPin;

  // Track booking completed
  useEffect(() => {
    if (flow.step === 'success' && flow.booking && !hasTrackedCompleteRef.current && isAnalyticsEnabled() && eventType) {
      hasTrackedCompleteRef.current = true;
      ga4.bookingCompleted({
        event_type_name: eventType.name,
        event_type_id: eventType.id,
        booking_id: flow.booking.id,
        duration: eventType.duration,
        scheduled_date: flow.booking.startTime,
      });
      clarity.event('booking_completed');
    }
  }, [flow.step, flow.booking, eventType]);

  // Success state
  if (flow.step === 'success' && flow.booking) {
    return (
      <BookingLayout profile={profile} maxWidth="md">
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-8 shadow-sm">
          <BookingConfirmation
            booking={flow.booking}
            eventType={eventType}
            confirmationMessage={eventType.confirmationMessage}
            primaryColor={primaryColor}
          />
        </div>
      </BookingLayout>
    );
  }

  return (
    <BookingLayout profile={profile} maxWidth="xl">
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] lg:grid-cols-[300px_1fr]">
          {/* Left: Event info */}
          <div className="p-6 border-b md:border-b-0 md:border-r border-gray-200 dark:border-gray-700">
            <button
              onClick={() => navigate(`/book/${username}`)}
              className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 mb-4"
            >
              <ArrowLeft size={12} />
              {profile.displayName}
            </button>

            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">{eventType.name}</h2>

            <div className="mt-3 space-y-2 text-sm text-gray-600 dark:text-gray-400">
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
              {eventType.requiresPayment && eventType.price && (
                <div className="text-green-600 dark:text-green-400 font-medium">
                  ${(eventType.price / 100).toFixed(2)}
                </div>
              )}
            </div>

            {eventType.description && (
              <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">{eventType.description}</p>
            )}
          </div>

          {/* Right: Booking flow */}
          <div className="p-6">
            {/* Step: Date selection */}
            {(flow.step === 'date' || flow.step === 'time') && (
              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-4">
                  Select a Date & Time
                </h3>

                <div className="grid grid-cols-1 lg:grid-cols-[1fr_200px] gap-6">
                  <div>
                    <CalendarPicker
                      selectedDate={flow.selectedDate}
                      onSelectDate={flow.selectDate}
                      minDate={minDate}
                      maxDate={maxDate}
                      availableDays={availableDays}
                      primaryColor={primaryColor}
                    />
                    <div className="mt-3">
                      <TimezoneSelector value={timezone} onChange={setTimezone} />
                    </div>
                  </div>

                  {/* Time slots */}
                  {flow.selectedDate && (
                    <div>
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
                        {new Date(flow.selectedDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                      </p>
                      <TimeSlotPicker
                        slots={slots}
                        selectedSlot={flow.selectedSlot}
                        onSelectSlot={flow.selectSlot}
                        loading={slotsLoading}
                        error={slotsError}
                        primaryColor={primaryColor}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step: Form */}
            {flow.step === 'form' && flow.selectedSlot && (
              <div>
                <button
                  onClick={flow.goBack}
                  className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 mb-4"
                >
                  <ArrowLeft size={12} />
                  Back
                </button>

                <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-1">
                  Enter Your Details
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                  {flow.selectedSlot.displayTime}
                </p>

                <BookingForm
                  customQuestions={eventType.customQuestions}
                  onSubmit={handleBookingSubmit}
                  submitting={flow.submitting}
                  error={flow.error}
                  primaryColor={primaryColor}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </BookingLayout>
  );
}
