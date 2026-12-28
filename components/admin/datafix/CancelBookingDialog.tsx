import { useState } from "react";
import type { C360Booking } from "@/types/dataFix";
import { dataFixApi } from "@/services/dataFixApi";
import { useToast } from "@/contexts/ToastContext";
import FixModal, { fixBtn, inputCls } from "./FixModal";

interface Props {
  booking: C360Booking;
  onClose: () => void;
  onDone: () => void;
}

export default function CancelBookingDialog({ booking, onClose, onDone }: Props) {
  const { success, error } = useToast();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!reason.trim()) {
      error("Reason required", "Explain why this booking is being cancelled (audited).");
      return;
    }
    setSubmitting(true);
    try {
      await dataFixApi.applyFix({
        op: "cancel-booking",
        idempotencyKey: crypto.randomUUID(),
        payload: { bookingId: booking.id, reason: reason.trim() },
      });
      success("Booking cancelled", "It will drop off KYH counts and fee revenue automatically.");
      onDone();
    } catch (err: unknown) {
      error("Cancel failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FixModal
      title="Cancel KYH booking"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={fixBtn("ghost")} onClick={onClose}>Keep booking</button>
          <button type="button" className={fixBtn("danger")} onClick={() => void submit()} disabled={submitting}>
            {submitting ? "Cancelling…" : "Cancel booking"}
          </button>
        </>
      }
    >
      <div className="text-gray-600 dark:text-gray-300">
        <div className="font-medium text-brand-text dark:text-dark-text">{booking.eventTypeName || "KYH booking"}</div>
        <div className="text-xs mt-1">
          {booking.inviteeName} · {booking.startTime ? new Date(booking.startTime).toLocaleString() : "—"} · CP: {booking.associateName || "Direct"}
        </div>
      </div>
      <div className="rounded-lg bg-gray-50 dark:bg-dark-bg p-3 text-xs text-gray-600 dark:text-gray-300">
        The booking record stays (status → cancelled) so history is auditable, but it stops counting in KYH
        bookings and fee revenue on the Status page. This does not refund any payment.
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">Reason (required, audited)</label>
        <textarea className={inputCls} rows={2} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Test booking / duplicate / recorded by mistake" />
      </div>
    </FixModal>
  );
}
