import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { apiRequest } from '@/services/api';
import { getBookingById } from '@/services/firestoreBookings';
import { getEventTypeById } from '@/services/firestoreEventTypes';
import BookingLayout from '@/components/booking/BookingLayout';
import BookingConfirmation from '@/components/booking/BookingConfirmation';
import type { Booking, EventType } from '@/types/scheduling';

export default function BookingConfirmationPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) return;
    loadBooking();
  }, [bookingId]);

  const loadBooking = async () => {
    if (!bookingId) return;
    setLoading(true);
    try {
      const b = await getBookingById(bookingId);
      if (!b) {
        setError('Booking not found.');
        return;
      }
      setBooking(b);
      if (b.eventTypeId) {
        const et = await getEventTypeById(b.eventTypeId);
        setEventType(et);
      }
    } catch (err) {
      setError('Failed to load booking.');
    } finally {
      setLoading(false);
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

  if (error || !booking) {
    return (
      <BookingLayout>
        <div className="text-center py-20">
          <p className="text-gray-500 dark:text-gray-400">{error || 'Not found.'}</p>
        </div>
      </BookingLayout>
    );
  }

  return (
    <BookingLayout maxWidth="md">
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-8 shadow-sm">
        <BookingConfirmation
          booking={booking}
          eventType={eventType}
          confirmationMessage={eventType?.confirmationMessage}
        />
      </div>
    </BookingLayout>
  );
}
