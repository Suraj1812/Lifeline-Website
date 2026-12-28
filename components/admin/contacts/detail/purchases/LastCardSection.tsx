/**
 * LastCardSection — Ontraport "Last credit card used" summary for a CRM contact.
 * Prefers the contact's default vaulted card; falls back to the card brand/last4 on the
 * most recent applied payment (in which case the expiry is unknown and shows "—").
 */
import { CreditCard } from "lucide-react";
import type { Lead } from "@/types/lead";
import type { CardOnFile, PaymentLedgerRow } from "@/services/paymentsCrmApi";
import OnSection from "@/components/admin/contacts/detail/purchases/OnSection";

interface Props {
  lead: Lead;
  cards: CardOnFile[];
  lastPayment?: PaymentLedgerRow;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function monthName(m?: number): string {
  if (!m || m < 1 || m > 12) return "—";
  return MONTH_NAMES[m - 1];
}

/** mm/lastDay/yyyy for the given expiry month+year (last calendar day of that month). */
function expirationDate(month?: number, year?: number): string {
  if (!month || month < 1 || month > 12 || !year) return "—";
  const lastDay = new Date(year, month, 0).getDate();
  return `${String(month).padStart(2, "0")}/${lastDay}/${year}`;
}

export default function LastCardSection({ cards, lastPayment }: Props) {
  const defaultCard = cards.find((c) => c.isDefault);

  // Prefer the default card (full details); else the card recorded on the last applied payment.
  const brand = defaultCard?.brand || lastPayment?.cardBrand;
  const last4 = defaultCard?.last4 || lastPayment?.cardLast4;
  const expMonth = defaultCard?.expMonth;
  const expYear = defaultCard?.expYear;

  const status = lastPayment ? (lastPayment.status === "applied" ? "Success" : humanize(lastPayment.status)) : undefined;

  const rows: { label: string; value: string }[] = [
    { label: "Last Card Type", value: brand || "—" },
    { label: "Last Card Number (Last 4)", value: last4 ? `••${last4}` : "—" },
    { label: "Last Card Expiration Month", value: monthName(expMonth) },
    { label: "Last Card Expiration Year", value: expYear ? String(expYear) : "—" },
    { label: "Last CC Status", value: status || "—" },
    { label: "Last Card Expiration Date", value: expirationDate(expMonth, expYear) },
  ];

  return (
    <OnSection title="LAST CREDIT CARD USED">
      {!brand && !last4 ? (
        <div className="flex items-center gap-2 text-sm text-[var(--on-text-muted)] py-2">
          <CreditCard className="w-4 h-4" /> No card has been used for this contact yet.
        </div>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
          {rows.map((r) => (
            <div key={r.label}>
              <dt className="text-xs font-medium text-[var(--on-text-muted)] mb-0.5">{r.label}</dt>
              <dd className="text-sm text-[var(--on-text)]">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </OnSection>
  );
}

function humanize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}
