import { useState, useCallback, useRef } from 'react';
import { apiRequest } from '@/services/api';
import { getAttributionSnapshot } from '@/services/attributionSnapshot';
import { bufferEvent } from '@/services/journeyEventBuffer';
import type { Booking, CreateBookingData, AvailableSlot } from '@/types/scheduling';

export type BookingStep = 'date' | 'time' | 'form' | 'confirm' | 'success';

interface BookingFlowState {
  step: BookingStep;
  selectedDate: string | null; // YYYY-MM-DD
  selectedSlot: AvailableSlot | null;
  booking: Booking | null;
  submitting: boolean;
  error: string | null;
}

export function useBookingFlow() {
  const [state, setState] = useState<BookingFlowState>({
    step: 'date',
    selectedDate: null,
    selectedSlot: null,
    booking: null,
    submitting: false,
    error: null,
  });

  const setStep = useCallback((step: BookingStep) => {
    setState(prev => ({ ...prev, step, error: null }));
  }, []);

  const selectDate = useCallback((date: string) => {
    setState(prev => ({
      ...prev,
      selectedDate: date,
      selectedSlot: null,
      step: 'time',
      error: null,
    }));
  }, []);

  const hasSentBookingStartedRef = useRef(false);
  const selectSlot = useCallback((slot: AvailableSlot) => {
    // G1b-1: booking_started once per booking flow (a browser event; never counted as a sale)
    if (!hasSentBookingStartedRef.current) {
      hasSentBookingStartedRef.current = true;
      try { bufferEvent('booking_started', { pagePath: window.location.pathname }); } catch { /* tracking never blocks booking */ }
    }
    setState(prev => ({
      ...prev,
      selectedSlot: slot,
      step: 'form',
      error: null,
    }));
  }, []);

  const goBack = useCallback(() => {
    setState(prev => {
      switch (prev.step) {
        case 'time':
          return { ...prev, step: 'date', selectedSlot: null };
        case 'form':
          return { ...prev, step: 'time' };
        case 'confirm':
          return { ...prev, step: 'form' };
        default:
          return prev;
      }
    });
  }, []);

  const submitBooking = useCallback(async (data: CreateBookingData) => {
    setState(prev => ({ ...prev, submitting: true, error: null }));

    try {
      const booking = await apiRequest<Booking>('/scheduling/bookings', {
        method: 'POST',
        // Every booking page goes through here, so the source snapshot is added once (G1b-1)
        body: { ...data, attribution: data.attribution ?? getAttributionSnapshot() },
      });
      setState(prev => ({
        ...prev,
        booking,
        step: 'success',
        submitting: false,
      }));
      return booking;
    } catch (err: any) {
      const errorMessage = err.data?.error || err.message || 'Failed to create booking';
      setState(prev => ({ ...prev, submitting: false, error: errorMessage }));
      throw err;
    }
  }, []);

  const reset = useCallback(() => {
    setState({
      step: 'date',
      selectedDate: null,
      selectedSlot: null,
      booking: null,
      submitting: false,
      error: null,
    });
  }, []);

  return {
    ...state,
    setStep,
    selectDate,
    selectSlot,
    goBack,
    submitBooking,
    reset,
  };
}
