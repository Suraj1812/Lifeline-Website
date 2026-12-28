/** Full-screen purchase detail overlay — Ontraport "Product Details" + "History" tabs. */
import { useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { PurchaseRow } from "@/components/admin/contacts/detail/purchases/PurchaseHistorySection";

interface Props {
  purchase: PurchaseRow;
  onClose: () => void;
}

type RailTab = "details" | "history";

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

function Row({ label, value }: { label: string; value: ReactNode }) {
  const shown = value === null || value === undefined || value === "" ? "—" : value;
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm border-b border-[var(--on-border)] last:border-0">
      <span className="text-[var(--on-text-muted)] shrink-0">{label}</span>
      <span className="text-[var(--on-text)] text-right break-words min-w-0">{shown}</span>
    </div>
  );
}

export default function PurchaseDetailOverlay({ purchase, onClose }: Props) {
  const [tab, setTab] = useState<RailTab>("details");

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
        <h2 className="font-semibold text-[var(--on-text)]">{purchase.name}</h2>
      </div>

      <div className="max-w-4xl mx-auto p-4 flex gap-4">
        {/* Mini rail */}
        <div className="w-48 shrink-0 space-y-1">
          <button
            type="button"
            onClick={() => setTab("details")}
            className={`block w-full text-left px-3 py-2 rounded text-sm font-medium ${
              tab === "details"
                ? "bg-[var(--on-row-hover)] text-[var(--on-text)]"
                : "text-[var(--on-text-muted)] hover:bg-[var(--on-row-hover)]"
            }`}
          >
            PRODUCT DETAILS
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`block w-full text-left px-3 py-2 rounded text-sm font-medium ${
              tab === "history"
                ? "bg-[var(--on-row-hover)] text-[var(--on-text)]"
                : "text-[var(--on-text-muted)] hover:bg-[var(--on-row-hover)]"
            }`}
          >
            HISTORY
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-w-0">
          {tab === "details" ? (
            <div className="bg-[var(--on-surface)] border border-[var(--on-border)] rounded">
              <div className="px-4 py-2.5 border-b border-[var(--on-border)] font-semibold text-sm text-[var(--on-header-text)] tracking-wide">
                PRODUCT DETAILS
              </div>
              <div className="px-4 py-2">
                <Row label="Order Number" value={purchase.orderNumber} />
                <Row
                  label="Stripe Transaction ID"
                  value={
                    purchase.stripeTxnId ? (
                      <span className="font-mono text-[12px] break-all">{purchase.stripeTxnId}</span>
                    ) : undefined
                  }
                />
                <Row label="Quantity" value={purchase.quantity} />
                <Row label="Name" value={purchase.name} />
                <Row label="Total Purchase" value={centsToUsd(purchase.totalCents)} />
                <Row label="Partner" value={purchase.partner} />
                <Row label="Date" value={formatDate(purchase.date)} />
                <Row label="Description" value={purchase.description} />
                <Row label="Price" value={centsToUsd(purchase.priceCents)} />
                <Row label="Coupon Name" value={purchase.couponName || purchase.couponCode} />
                <Row label="Coupon Code" value={purchase.couponCode} />
                <Row label="Discount" value={purchase.discountCents != null ? centsToUsd(purchase.discountCents) : undefined} />
                <Row label="Status" value={<span className="capitalize">{purchase.isPaid ? "Success" : purchase.status}</span>} />
                <Row label="Owner" value={purchase.owner} />
                <Row label="Date Modified" value={purchase.dateModified ? formatDate(purchase.dateModified) : undefined} />
                <Row label="Contact" value={purchase.contact} />
                <Row label="Invoice" value={purchase.invoice} />
              </div>
            </div>
          ) : (
            <div className="bg-[var(--on-surface)] border border-[var(--on-border)] rounded overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[var(--on-border)] font-semibold text-sm text-[var(--on-header-text)] tracking-wide">
                HISTORY
              </div>
              <table className="w-full text-sm text-[var(--on-text)]">
                <thead>
                  <tr className="border-b border-[var(--on-border)] text-left">
                    <th className="px-4 py-2 font-medium text-[var(--on-header-text)]">TIME</th>
                    <th className="px-4 py-2 font-medium text-[var(--on-header-text)]">WHO</th>
                    <th className="px-4 py-2 font-medium text-[var(--on-header-text)]">DETAILS</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[var(--on-border)] last:border-0">
                    <td className="px-4 py-2 whitespace-nowrap">{formatDate(purchase.date)}</td>
                    <td className="px-4 py-2">{purchase.owner || "—"}</td>
                    <td className="px-4 py-2 text-[var(--on-text-muted)]">Purchase Created.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
