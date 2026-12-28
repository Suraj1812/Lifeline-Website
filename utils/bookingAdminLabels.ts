/**
 * Admin wording for booking cancellations, payment state and the KYH prep acknowledgement
 * (pages/admin/BookingDetailPage.tsx and BookingsPage.tsx). No React imports, so `node --test` runs it.
 */

/** System cancels of an unpaid hold whose checkout ran out (W1 expiry or the W7 sweep). */
const EXPIRED_REASONS = new Set(['expired', 'sweep_no_session', 'sweep_stale']);

interface CancelLike {
  status?: string | null;
  cancelledBy?: string | null;
  cancelReason?: string | null;
}

/** The "Cancelled by …" line on the booking detail page (without the date). */
export function cancellationLabel(booking: CancelLike): string {
  if (booking.cancelledBy === 'host') return 'Cancelled by host';
  if (booking.cancelledBy === 'system') {
    if (booking.cancelReason && EXPIRED_REASONS.has(booking.cancelReason)) return 'Expired (unpaid)';
    if (booking.cancelReason === 'released_on_return') return 'Released on return';
    return 'Cancelled by system';
  }
  return 'Cancelled by invitee';
}

/**
 * An unpaid hold the system let go: its checkout expired, or the guest came back from Stripe
 * without paying (released on return). An abandoned try, not a real cancellation.
 */
export function isSystemReleasedHold(booking: CancelLike): boolean {
  if (booking.cancelledBy !== 'system' || !booking.cancelReason) return false;
  return EXPIRED_REASONS.has(booking.cancelReason) || booking.cancelReason === 'released_on_return';
}

/** Bookings counted in the admin "Cancelled" stat. */
export function countCancelled(bookings: CancelLike[]): number {
  return bookings.filter(b => b.status === 'cancelled' && !isSystemReleasedHold(b)).length;
}

/** The Payment line. Only `paid` and `expired` get words; other states show as stored (today's behaviour). */
export function paymentStatusLabel(paymentStatus: string, amountPaidCents?: number | null): string {
  if (paymentStatus === 'paid') return `Paid $${((amountPaidCents || 0) / 100).toFixed(2)}`;
  if (paymentStatus === 'expired') return 'Expired (checkout not completed)';
  return paymentStatus;
}

interface PrepAckLike {
  version?: string | null;
  acceptedAt?: string | null;
  recordedAt?: string | null;
  language?: string | null;
  translated?: boolean | null;
}

export interface PrepAckRows {
  version: string;
  acceptedAt: string;
  language: string;
}

/** Rows for the "Prep acknowledgement" block. `formatTime` turns an ISO string into local text. */
export function prepAcknowledgementRows(ack: PrepAckLike, formatTime: (iso: string) => string): PrepAckRows {
  const when = ack.acceptedAt || ack.recordedAt || '';
  let acceptedAt = '—';
  if (when && !Number.isNaN(new Date(when).getTime())) acceptedAt = formatTime(when);
  const lang = ack.language || 'en';
  return {
    version: ack.version || '—',
    acceptedAt,
    language: ack.translated ? `${lang} (page translated)` : lang,
  };
}
