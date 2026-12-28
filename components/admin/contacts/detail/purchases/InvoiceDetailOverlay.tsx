/** Full-screen read view of a single invoice with charge / void / copy-link actions. */
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Copy, CreditCard, Ban, Mail } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { useInvoiceLinkActions } from "@/hooks/useInvoiceLinkActions";
import { invoicesApi } from "@/services/invoicesApi";
import type { Invoice, InvoiceStatus } from "@/types/invoice";
import { formatDateRange } from "@/utils/payPage";
import { PAYMENT_STARTED, POSSIBLE_DUPLICATE } from "@/components/admin/contacts/detail/purchases/paymentLabels";

interface Props {
  invoiceId: string;
  onClose: () => void;
  onChanged: () => void;
}

const fmt = (c: number) => `$${(c / 100).toFixed(2)}`;

const STATUS_LABEL: Record<InvoiceStatus, string> = {
  open: "Open",
  processing: "Bank transfer clearing",
  paid: "Paid",
  partially_paid: "Partially paid",
  void: "Void",
};

const STATUS_CLS: Record<InvoiceStatus, string> = {
  open: "bg-[var(--on-blue-soft)] text-[var(--on-blue)]",
  processing: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  paid: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  partially_paid: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  void: "bg-gray-100 text-[var(--on-text-muted)] dark:bg-white/5",
};

function formatDate(value: Invoice["dateCreated"]): string {
  if (!value) return "—";
  if (typeof value === "string") return new Date(value).toLocaleString();
  if (typeof value.toDate === "function") return value.toDate().toLocaleString();
  return "—";
}

export default function InvoiceDetailOverlay({ invoiceId, onClose, onChanged }: Props) {
  const { success, error, info, warning } = useToast();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { invoice: inv } = await invoicesApi.get(invoiceId);
      setInvoice(inv);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Could not load invoice.";
      error("Failed to load invoice", msg);
    } finally {
      setLoading(false);
    }
  }, [invoiceId, error]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCharge = useCallback(async () => {
    if (!invoice || busy) return;
    setBusy(true);
    try {
      const res = await invoicesApi.pay(invoice.id);
      if (res.duplicate) warning(POSSIBLE_DUPLICATE.title, POSSIBLE_DUPLICATE.body);
      if (res.error) {
        error("Charge failed", res.error);
      } else if (res.status === "applied" || res.status === "paid") {
        success("Payment applied", `Invoice #${invoice.number} charged.`);
        onChanged();
        await load();
      } else if (res.status === "processing") {
        success(PAYMENT_STARTED.title, PAYMENT_STARTED.body);
        onChanged();
        await load();
      } else if (res.needsAuth || res.status === "requires_action") {
        info("Card needs authentication", "This card requires customer authentication.");
      } else {
        error("Card declined", "The saved card was declined.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      error("Charge failed", msg);
    } finally {
      setBusy(false);
    }
  }, [invoice, busy, error, success, info, warning, onChanged, load]);

  const handleVoid = useCallback(async () => {
    if (!invoice || busy) return;
    setBusy(true);
    try {
      const res = await invoicesApi.void(invoice.id);
      if (res.ok) {
        success("Invoice voided", `Invoice #${invoice.number} is now void.`);
        onChanged();
        await load();
      } else {
        error("Could not void invoice", "Please try again.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      error("Could not void invoice", msg);
    } finally {
      setBusy(false);
    }
  }, [invoice, busy, error, success, onChanged, load]);

  const reloadAfterChange = useCallback(() => {
    onChanged();
    void load();
  }, [onChanged, load]);
  const { busyKey, copyLink, resendEmail } = useInvoiceLinkActions(reloadAfterChange);

  const isOpen = invoice?.status === "open" || invoice?.status === "partially_paid";

  return (
    <div className="fixed inset-0 z-50 bg-[var(--on-page-bg)] overflow-auto">
      <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-3 bg-[var(--on-nav-bg)] border-b border-[var(--on-border)]">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)]"
        >
          <ArrowLeft className="w-4 h-4" /> BACK
        </button>
        <h1 className="text-base font-semibold text-[var(--on-text)] tracking-wide">
          {invoice ? `Invoice #${invoice.number}` : "Invoice"}
        </h1>
        <div className="w-16" />
      </div>

      <div className="max-w-3xl mx-auto p-6">
        {loading ? (
          <div className="text-sm text-[var(--on-text-muted)]">Loading…</div>
        ) : !invoice ? (
          <div className="text-sm text-[var(--on-text-muted)]">Invoice not found.</div>
        ) : (
          <div className="bg-[var(--on-surface)] border border-[var(--on-border)] rounded">
            {/* Header row */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--on-border)]">
              <div>
                <div className="text-sm text-[var(--on-text-muted)]">{invoice.customerEmail}</div>
                <div className="text-xs text-[var(--on-text-muted)] mt-1">
                  Created {formatDate(invoice.dateCreated)}
                </div>
                {invoice.program?.name && (
                  <div className="text-sm text-[var(--on-text)] mt-2">
                    {invoice.program.name}
                    {invoice.program.startDate && (
                      <span className="text-[var(--on-text-muted)]"> · {formatDateRange(invoice.program.startDate, invoice.program.endDate)}</span>
                    )}
                  </div>
                )}
              </div>
              <span
                className={`px-2 py-1 rounded text-xs font-medium ${STATUS_CLS[invoice.status]}`}
              >
                {STATUS_LABEL[invoice.status]}
              </span>
            </div>

            {/* Line items */}
            <div className="px-5 py-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-[var(--on-text)]">
                  <thead>
                    <tr className="border-b border-[var(--on-border)]">
                      <th className="px-2 py-2 text-left font-medium text-[var(--on-header-text)]">ITEM</th>
                      <th className="px-2 py-2 text-right font-medium text-[var(--on-header-text)] w-16">QTY</th>
                      <th className="px-2 py-2 text-right font-medium text-[var(--on-header-text)] w-28">PRICE</th>
                      <th className="px-2 py-2 text-right font-medium text-[var(--on-header-text)] w-28">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items.map((item, i) => (
                      <tr key={`${item.name}-${i}`} className="border-b border-[var(--on-border)] last:border-0">
                        <td className="px-2 py-2">{item.name}</td>
                        <td className="px-2 py-2 text-right">{item.quantity}</td>
                        <td className="px-2 py-2 text-right">{fmt(item.unitAmountCents)}</td>
                        <td className="px-2 py-2 text-right font-medium">{fmt(item.totalCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="mt-4 ml-auto max-w-xs space-y-1 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--on-text-muted)]">Subtotal</span>
                  <span className="text-[var(--on-text)]">{fmt(invoice.subtotalCents)}</span>
                </div>
                {invoice.taxCents > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--on-text-muted)]">Tax</span>
                    <span className="text-[var(--on-text)]">{fmt(invoice.taxCents)}</span>
                  </div>
                )}
                {invoice.discountCents > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--on-text-muted)]">
                      Discount{invoice.couponCode ? ` (${invoice.couponCode})` : ""}
                    </span>
                    <span className="text-[var(--on-text)]">−{fmt(invoice.discountCents)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1 border-t border-[var(--on-border)] font-semibold">
                  <span className="text-[var(--on-text)]">Total</span>
                  <span className="text-[var(--on-text)]">{fmt(invoice.totalCents)}</span>
                </div>
                {invoice.amountPaidCents > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--on-text-muted)]">Paid</span>
                    <span className="text-[var(--on-text)]">{fmt(invoice.amountPaidCents)}</span>
                  </div>
                )}
                {invoice.balanceDueCents > 0 && (
                  <div className="flex items-center justify-between font-medium">
                    <span className="text-[var(--on-text-muted)]">Balance due</span>
                    <span className="text-[var(--on-text)]">{fmt(invoice.balanceDueCents)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Notes */}
            {(invoice.customerNote || invoice.internalNote) && (
              <div className="px-5 py-4 border-t border-[var(--on-border)] space-y-3 text-sm">
                {invoice.customerNote && (
                  <div>
                    <div className="text-xs font-medium text-[var(--on-text-muted)] mb-1">Customer note</div>
                    <div className="text-[var(--on-text)]">{invoice.customerNote}</div>
                  </div>
                )}
                {invoice.internalNote && (
                  <div>
                    <div className="text-xs font-medium text-[var(--on-text-muted)] mb-1">Internal note</div>
                    <div className="text-[var(--on-text)]">{invoice.internalNote}</div>
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="px-5 py-4 border-t border-[var(--on-border)] flex flex-wrap items-center gap-3">
              {isOpen && (
                <button
                  type="button"
                  onClick={handleCharge}
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-semibold text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] disabled:opacity-60"
                >
                  <CreditCard className="w-4 h-4" /> Charge saved card
                </button>
              )}
              {isOpen && (
                <>
                  <button
                    type="button"
                    onClick={() => void resendEmail(invoice)}
                    disabled={busyKey !== null}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-medium text-[var(--on-text)] border border-[var(--on-border)] hover:bg-[var(--on-row-hover)] disabled:opacity-60"
                  >
                    <Mail className="w-4 h-4" /> {busyKey === `${invoice.id}:email` ? "Sending…" : "Resend link"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyLink(invoice)}
                    disabled={busyKey !== null}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-medium text-[var(--on-text)] border border-[var(--on-border)] hover:bg-[var(--on-row-hover)] disabled:opacity-60"
                  >
                    <Copy className="w-4 h-4" /> {busyKey === `${invoice.id}:copy` ? "Copying…" : "Copy link"}
                  </button>
                </>
              )}
              {isOpen && (
                <button
                  type="button"
                  onClick={handleVoid}
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-medium text-red-600 border border-[var(--on-border)] hover:bg-[var(--on-row-hover)] disabled:opacity-60"
                >
                  <Ban className="w-4 h-4" /> Void
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
