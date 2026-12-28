/** Items, discount/tax (only when not zero) and the big amount for the public invoice pay page. */
import type { PayInvoice } from "@/services/payPageApi";
import { formatUsd } from "@/utils/payPage";

interface Props {
  invoice: PayInvoice;
}

function Row({ label, value, isMuted = false }: { label: string; value: string; isMuted?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 text-base ${isMuted ? "text-brand-textLight" : "text-brand-text"}`}>
      <span className="min-w-0 break-words">{label}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  );
}

export default function PayInvoiceSummary({ invoice }: Props) {
  const isOpen = invoice.status === "open";
  const dueCents = isOpen && invoice.balanceDueCents > 0 ? invoice.balanceDueCents : invoice.totalCents;
  const paidSoFarCents = isOpen ? invoice.totalCents - dueCents : 0;
  const hasAdjustments = invoice.discountCents > 0 || invoice.taxCents > 0;

  return (
    <div className="space-y-4">
      <ul className="space-y-2" aria-label="Invoice items">
        {invoice.items.map((item, i) => (
          <li key={`${item.name}-${i}`}>
            <Row label={item.quantity > 1 ? `${item.name} × ${item.quantity}` : item.name} value={formatUsd(item.totalCents)} />
          </li>
        ))}
      </ul>

      {(hasAdjustments || paidSoFarCents > 0) && (
        <div className="space-y-1 border-t border-brand-primaryLight pt-3">
          {hasAdjustments && <Row label="Subtotal" value={formatUsd(invoice.subtotalCents)} isMuted />}
          {invoice.discountCents > 0 && <Row label="Discount" value={`−${formatUsd(invoice.discountCents)}`} isMuted />}
          {invoice.taxCents > 0 && <Row label="Tax" value={formatUsd(invoice.taxCents)} isMuted />}
          {paidSoFarCents > 0 && <Row label="Already paid" value={`−${formatUsd(paidSoFarCents)}`} isMuted />}
        </div>
      )}

      <div className="border-t-2 border-brand-secondary pt-3">
        <div className="text-base font-semibold uppercase tracking-wide text-brand-textLight">{isOpen ? "Amount due" : "Total"}</div>
        <div className="font-serif text-4xl font-bold tabular-nums text-brand-primaryDark sm:text-5xl">{formatUsd(dueCents)}</div>
      </div>
    </div>
  );
}
