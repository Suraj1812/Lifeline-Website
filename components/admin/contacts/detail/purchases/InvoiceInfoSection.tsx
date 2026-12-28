/** Ontraport-style INVOICE INFO summary — last invoice #, amounts, unpaid balance. */
import { useMemo } from "react";
import OnSection from "@/components/admin/contacts/detail/purchases/OnSection";
import type { Invoice } from "@/types/invoice";
import type { Lead } from "@/types/lead";

interface Props {
  lead: Lead;
  invoices: Invoice[];
  lastChargeCents?: number;
}

const fmt = (c: number) => `$${(c / 100).toFixed(2)}`;

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-medium text-[var(--on-text-muted)] mb-1">{label}</div>
      <div className="text-sm text-[var(--on-text)]">{value}</div>
    </div>
  );
}

export default function InvoiceInfoSection({ invoices, lastChargeCents }: Props) {
  const lastInvoice = useMemo(() => {
    if (invoices.length === 0) return null;
    return invoices.reduce((max, inv) => (inv.number > max.number ? inv : max), invoices[0]);
  }, [invoices]);

  const unpaidTotalCents = useMemo(
    () =>
      invoices
        .filter((inv) => inv.status === "open" || inv.status === "partially_paid")
        .reduce((sum, inv) => sum + inv.balanceDueCents, 0),
    [invoices],
  );

  return (
    <OnSection title="INVOICE INFO">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field label="Last Invoice #" value={lastInvoice ? `#${lastInvoice.number}` : "—"} />
        <Field
          label="Last Total Invoice Amount"
          value={lastInvoice ? fmt(lastInvoice.totalCents) : "—"}
        />
        <Field
          label="Last Charge Amount"
          value={typeof lastChargeCents === "number" ? fmt(lastChargeCents) : "—"}
        />
        <Field label="Total Amount of Unpaid Transactions" value={fmt(unpaidTotalCents)} />
      </div>
    </OnSection>
  );
}
