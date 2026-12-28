/** Full-screen "Payment #NNNN" detail overlay — mirrors Ontraport's payment page. */
import type { ReactNode } from "react";
import { X } from "lucide-react";
import type { PaymentLedgerRow } from "@/services/paymentsCrmApi";
import type { Lead } from "@/types/lead";
import { DuplicateBadge, paymentStatusLabel } from "@/components/admin/contacts/detail/purchases/paymentLabels";

interface Props {
  payment: PaymentLedgerRow;
  lead: Lead;
  onClose: () => void;
}

function centsToUsd(c: unknown): string {
  return typeof c === "number" ? `$${(c / 100).toFixed(2)}` : "—";
}

function formatDate(value: unknown): string {
  if (!value) return "—";
  const raw =
    value && typeof (value as { toDate?: unknown }).toDate === "function"
      ? (value as { toDate: () => Date }).toDate()
      : value;
  const d = new Date(raw as string | number | Date);
  return isNaN(d.getTime()) ? "—" : d.toLocaleString();
}

const CHIP: Record<string, string> = {
  applied: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  declined: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  refunded: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  partially_refunded: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  link_sent: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  attempted: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  unattributed: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
};

function StatusChip({ status }: { status: string }) {
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${CHIP[status] || CHIP.attempted}`}>
      {paymentStatusLabel(status)}
    </span>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  if (value === null || value === undefined || value === "" || value === "—") return null;
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm border-b border-[var(--on-border)] last:border-0">
      <span className="text-[var(--on-text-muted)] shrink-0">{label}</span>
      <span className="text-[var(--on-text)] text-right break-words min-w-0">{value}</span>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="bg-[var(--on-surface)] border border-[var(--on-border)] rounded">
      <div className="px-4 py-2.5 border-b border-[var(--on-border)] font-semibold text-sm text-[var(--on-header-text)] tracking-wide">
        {title}
      </div>
      <div className="px-4 py-2">{children}</div>
    </div>
  );
}

export default function PaymentDetailOverlay({ payment, lead, onClose }: Props) {
  const leadName = `${lead.firstName || ""} ${lead.lastName || ""}`.trim() || lead.email;
  const b = payment.billingSnapshot;
  const billedName = b?.name || leadName;
  const addressLines = b
    ? [b.line1, b.line2, [b.city, b.state, b.postalCode].filter(Boolean).join(", "), b.country].filter(Boolean)
    : [];

  return (
    <div className="fixed inset-0 z-50 bg-[var(--on-page-bg)] overflow-auto">
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 border-b border-[var(--on-border)] bg-[var(--on-surface)]">
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded hover:bg-[var(--on-row-hover)] text-[var(--on-text-muted)]"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>
        <h2 className="font-semibold text-[var(--on-text)]">Payment #{payment.number ?? "—"}</h2>
      </div>

      <div className="max-w-3xl mx-auto p-4 space-y-4">
        <Card title="SUMMARY">
          <Row label="Total" value={<span className="font-semibold">{centsToUsd(payment.amountCents)}</span>} />
          <Row
            label="Status"
            value={
              <span className="inline-flex flex-wrap items-center justify-end gap-1">
                <StatusChip status={payment.status} />
                <DuplicateBadge payment={payment} />
              </span>
            }
          />
          <Row label="Date created" value={formatDate(payment.createdAt)} />
          <Row label="Payment ID" value={payment.number ?? "—"} />
        </Card>

        <Card title="BILLED TO">
          <Row label="Name" value={billedName} />
          {addressLines.length > 0 ? (
            <div className="py-1.5 text-sm text-[var(--on-text)] leading-relaxed">
              {addressLines.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          ) : (
            <Row label="Email" value={payment.customerEmail || lead.email} />
          )}
        </Card>

        <Card title="PAYMENT TYPE">
          <Row label="Type" value={payment.type ?? "Payment"} />
          <Row label="Payment method" value={payment.method === "card" ? "Card" : "Link"} />
          {payment.method === "card" && payment.cardLast4 && (
            <Row label="Card" value={`${payment.cardBrand || "Card"} ••${payment.cardLast4}`} />
          )}
          {payment.method === "link" && payment.channel && <Row label="Channel" value={payment.channel} />}
        </Card>

        {payment.invoiceId && (
          <Card title="INVOICE SUMMARY">
            <Row label="Invoice #" value={<span className="font-mono text-xs">{payment.invoiceId}</span>} />
            <Row label="Amount" value={centsToUsd(payment.amountCents)} />
            <Row
              label="Paid"
              value={
                payment.status === "applied" || payment.status === "partially_refunded"
                  ? "Yes"
                  : payment.status === "processing"
                  ? "Clearing"
                  : "No"
              }
            />
          </Card>
        )}
      </div>
    </div>
  );
}
