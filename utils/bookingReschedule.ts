/**
 * Pure rules for the guest reschedule page (pages/booking/BookingReschedulePage.tsx).
 * No React or Firebase imports, so `node --test` can run them.
 */

export const RESCHEDULE_FALLBACK_ERROR = 'Something went wrong. Please try again.';

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

interface OverrideLike {
  date: string;
  available?: boolean;
}

interface EventLike {
  programSlug?: string | null;
  dateOverrides?: OverrideLike[] | null;
}

/**
 * A KYH event runs on camp dates when it has at least one open "YYYY-MM-DD" override, past or
 * future. The server uses the same rule: with camp dates, a day without an override has no times.
 */
export function usesCampDates(eventType: EventLike | null | undefined): boolean {
  if (!eventType || eventType.programSlug !== 'kyh') return false;
  return (eventType.dateOverrides || []).some(o => o.available !== false && DAY_KEY.test(o.date || ''));
}

/** Open camp days from today on, sorted and without repeats (same rule as the CP booking page). */
export function upcomingCampDates(overrides: OverrideLike[] | null | undefined, todayKey: string): string[] {
  const days = (overrides || [])
    .filter(o => o.available !== false && DAY_KEY.test(o.date || '') && o.date >= todayKey)
    .map(o => o.date);
  return [...new Set(days)].sort();
}

/**
 * Earliest day the calendar may offer: now + minNotice, rounded down to that day's midnight.
 * The calendar compares each day at midnight, so this keeps today and tomorrow open when a slot
 * there is still far enough away. The server checks each slot.
 */
export function campMinDate(now: Date, minNoticeMinutes: number | null | undefined): Date {
  const m = new Date(now.getTime() + (minNoticeMinutes || 0) * 60 * 1000);
  m.setHours(0, 0, 0, 0);
  return m;
}

export interface RescheduleError {
  message: string;
  /** The picked time is gone or not offered: clear the pick and load the times again. */
  isConflict: boolean;
}

const CONFLICT_CODES = new Set(['slot_taken', 'slot_not_offered']);

/** Reads `{ error, code }` from a failed API call. Shows the server's sentence, never a raw code. */
export function readRescheduleError(err: unknown): RescheduleError {
  let status: number | null = null;
  let message: string | null = null;
  let code: string | null = null;
  if (err && typeof err === 'object') {
    if ('status' in err && typeof err.status === 'number') status = err.status;
    if ('data' in err && err.data && typeof err.data === 'object') {
      const d = err.data;
      if ('error' in d && typeof d.error === 'string' && d.error.trim()) message = d.error.trim();
      if ('code' in d && typeof d.code === 'string') code = d.code;
    }
  }
  return {
    message: message || RESCHEDULE_FALLBACK_ERROR,
    isConflict: status === 409 || (code !== null && CONFLICT_CODES.has(code)),
  };
}
