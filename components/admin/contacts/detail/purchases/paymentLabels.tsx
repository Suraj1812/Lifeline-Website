/**
 * Shared words for CRM payment states: ledger status labels, the "Paid twice" badge, and the
 * toasts for a bank debit that has started but not cleared, or a payment the server flags as a duplicate.
 */
import type { PaymentLedgerRow } from "@/services/paymentsCrmApi";

const STATUS_LABELS: Record<string, string> = {
  processing: "Clearing",
  partially_refunded: "Partly refunded",
  unattributed: "Unmatched",
};

/** "applied" → "Applied", "link_sent" → "Link sent"; new states get plain words. */
export function paymentStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Toast for a charge that returned "processing" (a bank debit): not a failure. */
export const PAYMENT_STARTED = { title: "Payment started", body: "It clears in 3–5 business days." } as const;

/** Toast for a charge the server flags `duplicate: true`. */
export const POSSIBLE_DUPLICATE = {
  title: "Possible double payment",
  body: "This looks like a second payment for the same invoice. Check Payments for this contact.",
} as const;

const DUPLICATE_LABELS: Record<NonNullable<PaymentLedgerRow["duplicateReason"]>, { label: string; hint: string }> = {
  paid_twice: { label: "Paid twice", hint: "This invoice was already paid when this payment came in." },
  paid_void_invoice: { label: "Paid void invoice", hint: "This payment came in for an invoice that was void." },
};

/** Red badge for a ledger row the server marked `duplicate: true`. Nothing otherwise. */
export function DuplicateBadge({ payment }: { payment: Pick<PaymentLedgerRow, "duplicate" | "duplicateReason"> }) {
  if (!payment.duplicate) return null;
  const d = DUPLICATE_LABELS[payment.duplicateReason ?? "paid_twice"] ?? DUPLICATE_LABELS.paid_twice;
  return (
    <span
      title={d.hint}
      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
    >
      {d.label}
    </span>
  );
}
