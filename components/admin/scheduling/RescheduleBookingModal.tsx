import React, { useState, useEffect, useMemo } from 'react';
import { X, Calendar as CalendarIcon, ArrowRight, Loader2, Info } from 'lucide-react';
import { addDays } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { apiRequest } from '@/services/api';
import { getEventTypeById } from '@/services/firestoreEventTypes';
import { useAvailableSlots } from '@/hooks/useAvailableSlots';
import CalendarPicker from '@/components/booking/CalendarPicker';
import TimeSlotPicker from '@/components/booking/TimeSlotPicker';
import type { Booking, EventType, AvailableSlot } from '@/types/scheduling';
import { DAYS_OF_WEEK } from '@/types/scheduling';

interface Props {
  booking: Booking;
  onClose: () => void;
  onSuccess: () => void;
}

function friendlyError(raw: string): string {
  const msg = raw.toLowerCase();
  if (msg.includes('slot_taken') || msg.includes('slot_full')) {
    return 'That time slot is no longer available.';
  }
  if (msg.includes('past_time')) return 'The selected time is in the past.';
  if (msg.includes('same_time')) return 'The new time is the same as the current time.';
  if (msg.includes('invalid_status')) return 'This booking is no longer active.';
  if (msg.includes('event_type_inactive')) return 'This event type is no longer active.';
  if (msg.includes('unauthorized')) return 'You do not have permission to modify this booking.';
  if (msg.includes('too_close_to_reschedule')) return 'Too close to the session time to reschedule.';
  return raw;
}

function formatDual(iso: string, inviteeTz: string, adminTz: string) {
  const fmt = (tz: string) => {
    try {
      const d = formatInTimeZone(new Date(iso), tz, 'EEE, MMM d, yyyy');
      const t = formatInTimeZone(new Date(iso), tz, 'h:mm a zzz');
      return `${d} · ${t}`;
    } catch {
      return iso;
    }
  };
  return { invitee: fmt(inviteeTz), admin: fmt(adminTz) };
}

export default function RescheduleBookingModal({ booking, onClose, onSuccess }: Props) {
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [loadingEventType, setLoadingEventType] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inviteeTz = booking.timezone || 'UTC';
  const adminTz = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    []
  );
  const sameZone = inviteeTz === adminTz;
  const inviteeTzMissing = !booking.timezone;

  // Which timezone to render slots/labels in. Default to invitee so admin
  // sees what the invitee will see. Toggle is display-only.
  const [viewTz, setViewTz] = useState<string>(inviteeTz);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const et = await getEventTypeById(booking.eventTypeId);
        if (!cancelled) setEventType(et);
      } catch {
        if (!cancelled) setError('Failed to load event type');
      } finally {
        if (!cancelled) setLoadingEventType(false);
      }
    })();
    return () => { cancelled = true; };
  }, [booking.eventTypeId]);

  const { slots, loading: slotsLoading } = useAvailableSlots({
    eventTypeId: eventType?.id || '',
    date: selectedDate || '',
    timezone: viewTz,
    enabled: !!eventType && !!selectedDate,
  });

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

  const availableDates = useMemo(() => {
    if (!eventType?.dateOverrides?.length) return undefined;
    return eventType.dateOverrides
      .filter(o => o.available !== false)
      .map(o => o.date);
  }, [eventType]);

  const minDate = useMemo(() => {
    if (!eventType) return new Date();
    return new Date(Date.now() + (eventType.minNotice || 0) * 60 * 1000);
  }, [eventType]);

  const maxDate = useMemo(() => {
    if (!eventType) return addDays(new Date(), 60);
    return addDays(new Date(), eventType.maxAdvance || 60);
  }, [eventType]);

  const handleConfirm = async () => {
    if (!selectedSlot) return;
    setSubmitting(true);
    setError(null);
    try {
      // Always submit with the INVITEE'S timezone — that's what the email
      // and the invitee's records will reflect. The view toggle above is
      // purely cosmetic for the admin picking the slot.
      await apiRequest(`/scheduling/admin/bookings/${booking.id}/reschedule`, {
        method: 'PUT',
        body: { newStartTime: selectedSlot.startTime, timezone: inviteeTz },
        requireAuth: true,
      });
      onSuccess();
    } catch (err: any) {
      const raw = err.data?.error || err.message || 'Failed to reschedule';
      setError(friendlyError(String(raw)));
      setSubmitting(false);
    }
  };

  const currentDual = formatDual(booking.startTime, inviteeTz, adminTz);
  const newDual = selectedSlot ? formatDual(selectedSlot.startTime, inviteeTz, adminTz) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <CalendarIcon size={18} className="text-teal-600" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Reschedule Booking</h2>
          </div>
          <button
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Invitee + current time */}
          <div className="bg-gray-50 dark:bg-gray-900/50 rounded-lg p-3">
            <div className="text-sm font-medium text-gray-900 dark:text-gray-100">
              {booking.invitee.name}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {booking.invitee.email}
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-300 mt-2">
              <div>
                <span className="font-medium">Current (invitee, {inviteeTz}):</span>{' '}
                {currentDual.invitee}
              </div>
              {!sameZone && (
                <div className="text-gray-500 dark:text-gray-400 mt-0.5">
                  <span className="font-medium">Your time ({adminTz}):</span>{' '}
                  {currentDual.admin}
                </div>
              )}
            </div>
          </div>

          {/* Helper banner */}
          <div className="flex items-start gap-2 p-2.5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <Info size={14} className="text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
            <div className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
              Emails always use the invitee's timezone ({inviteeTz}
              {inviteeTzMissing ? ' — not set, fallback to UTC' : ''}).
              {!sameZone && ' You can preview times in either zone using the toggle below.'}
            </div>
          </div>

          {loadingEventType ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
            </div>
          ) : !eventType ? (
            <div className="text-center py-6 text-sm text-red-600">
              Could not load event type.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Calendar */}
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Select a new date
                </label>
                <CalendarPicker
                  selectedDate={selectedDate}
                  onSelectDate={(d) => { setSelectedDate(d); setSelectedSlot(null); setError(null); }}
                  minDate={minDate}
                  maxDate={maxDate}
                  availableDays={availableDays}
                  availableDates={availableDates}
                  primaryColor="#0D9488"
                />
              </div>

              {/* Time slots */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                    Select a time
                  </label>
                  {!sameZone && (
                    <div className="inline-flex rounded-md border border-gray-200 dark:border-gray-700 overflow-hidden text-[11px]">
                      <button
                        type="button"
                        onClick={() => setViewTz(inviteeTz)}
                        className={`px-2 py-1 ${
                          viewTz === inviteeTz
                            ? 'bg-teal-600 text-white'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                        }`}
                      >
                        Invitee
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewTz(adminTz)}
                        className={`px-2 py-1 border-l border-gray-200 dark:border-gray-700 ${
                          viewTz === adminTz
                            ? 'bg-teal-600 text-white'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                        }`}
                      >
                        Me
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-[10px] text-gray-500 dark:text-gray-400 mb-1.5">
                  Times shown in {viewTz}
                </div>
                {!selectedDate ? (
                  <div className="text-center py-8 text-sm text-gray-400 border border-dashed border-gray-200 dark:border-gray-700 rounded-lg">
                    Pick a date first
                  </div>
                ) : slotsLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
                  </div>
                ) : slots.length === 0 ? (
                  <div className="text-center py-8 text-sm text-gray-500 border border-dashed border-gray-200 dark:border-gray-700 rounded-lg">
                    No available times on this date
                  </div>
                ) : (
                  <TimeSlotPicker
                    slots={slots}
                    selectedSlot={selectedSlot}
                    onSelectSlot={(s) => { setSelectedSlot(s); setError(null); }}
                    primaryColor="#0D9488"
                  />
                )}
              </div>
            </div>
          )}

          {/* Preview */}
          {newDual && (
            <div className="flex items-start gap-2 p-3 bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800 rounded-lg">
              <ArrowRight size={16} className="text-teal-600 mt-0.5 shrink-0" />
              <div className="text-sm text-teal-900 dark:text-teal-200 space-y-0.5">
                <div className="font-medium">
                  New (invitee, {inviteeTz}): {newDual.invitee}
                </div>
                {!sameZone && (
                  <div className="text-teal-800/80 dark:text-teal-300/80 text-xs">
                    Your time ({adminTz}): {newDual.admin}
                  </div>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <div className="text-sm text-red-800 dark:text-red-300">{error}</div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
          <button
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selectedSlot || submitting}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            Confirm Reschedule
          </button>
        </div>
      </div>
    </div>
  );
}
