import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { XCircle, Clock, Calendar } from 'lucide-react';
import { formatInTimeZone } from 'date-fns-tz';
import { apiRequest } from '@/services/api';
import BookingLayout from '@/components/booking/BookingLayout';
import type { Booking, EventType } from '@/types/scheduling';

export default function BookingCancelPage() {
  const { token } = useParams<{ token: string }>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!token) return;
    loadBooking();
  }, [token]);

  const loadBooking = async () => {
    if (!token) return;
    setLoading(true);
    try {
      // Use the reschedule endpoint to get booking info (same token validation pattern)
      const data = await apiRequest<{ booking: Booking; eventType: EventType }>(
        `/scheduling/bookings/reschedule/${token}`
      );
      setBooking(data.booking);
      setEventType(data.eventType);
    } catch (err: any) {
      setError('This cancellation link is invalid or the booking has already been cancelled.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!token) return;
    setSubmitting(true);
    try {
      await apiRequest(`/scheduling/bookings/cancel/${token}`, {
        method: 'POST',
        body: { reason: reason.trim() || undefined },
      });
      setSuccess(true);
    } catch (err: any) {
      setError(err.data?.error || 'Failed to cancel booking.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <BookingLayout>
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </BookingLayout>
    );
  }

  if (success) {
    return (
      <BookingLayout maxWidth="md">
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-8 shadow-sm text-center">
          <div className="w-14 h-14 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center mx-auto mb-4">
            <XCircle size={24} className="text-red-600 dark:text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-1">Booking Cancelled</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Your booking has been cancelled. The host has been notified.
          </p>
        </div>
      </BookingLayout>
    );
  }

  if (error && !booking) {
    return (
      <BookingLayout>
        <div className="text-center py-20">
          <p className="text-gray-500 dark:text-gray-400">{error}</p>
        </div>
      </BookingLayout>
    );
  }

  if (!booking) return null;

  const formattedDate = (() => {
    try { return formatInTimeZone(new Date(booking.startTime), booking.timezone, 'EEEE, MMMM d, yyyy'); }
    catch { return ''; }
  })();

  const formattedTime = (() => {
    try {
      const start = formatInTimeZone(new Date(booking.startTime), booking.timezone, 'h:mm a');
      const end = formatInTimeZone(new Date(booking.endTime), booking.timezone, 'h:mm a');
      return `${start} - ${end}`;
    } catch { return ''; }
  })();

  return (
    <BookingLayout maxWidth="md">
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-4">Cancel Booking</h2>

        {/* Booking info */}
        <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg mb-5 space-y-2">
          {eventType && (
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">{eventType.name}</h3>
          )}
          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <Calendar size={14} className="text-gray-400" />
            <span>{formattedDate}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <Clock size={14} className="text-gray-400" />
            <span>{formattedTime}</span>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          </div>
        )}

        {/* Reason */}
        <div className="mb-5">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Reason for cancellation (optional)
          </label>
          <textarea
            value={reason}
            onChange={e => setReason(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 resize-none"
            placeholder="Let us know why you're cancelling..."
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleCancel}
            disabled={submitting}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
          >
            {submitting ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </BookingLayout>
  );
}
