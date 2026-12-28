/** Ontraport-style invoice model (our own objects; sequential #; charge-now or send-link). */

export interface InvoiceItem {
  name: string;
  productId?: string;
  programId?: string;
  quantity: number;
  unitAmountCents: number; // per-unit price in cents
  taxCents: number; // tax for this line (already computed)
  totalCents: number; // quantity * unitAmount + tax
}

/** "processing": a bank transfer has started but not cleared (3–5 business days). */
export type InvoiceStatus = "open" | "processing" | "paid" | "partially_paid" | "void";

export interface BillingSnapshot {
  name?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

/** The program (and optional dates) an invoice is for. The server fills names and dates from the ids. */
export interface InvoiceProgram {
  id: string;
  name: string;
  scheduleId?: string;
  startDate?: string; // YYYY-MM-DD, a calendar day
  endDate?: string; // YYYY-MM-DD, a calendar day
}

export interface Invoice {
  id: string;
  number: number; // sequential
  leadId: string;
  customerEmail: string;
  stripeCustomerId?: string;
  items: InvoiceItem[];
  subtotalCents: number;
  taxCents: number;
  discountCents: number;
  couponCode?: string;
  totalCents: number;
  amountPaidCents: number;
  balanceDueCents: number;
  status: InvoiceStatus;
  paymentIntentId?: string;
  checkoutSessionId?: string;
  linkUrl?: string;
  /** The Lifeline pay page link (/pay/i/:token). It works until the invoice is paid or voided. */
  payUrl?: string;
  program?: InvoiceProgram;
  customerNote?: string;
  internalNote?: string;
  billingSnapshot?: BillingSnapshot;
  dateCreated?: { toDate?: () => Date } | string | null;
  dueDate?: string;
  createdBy?: string;
  updatedAt?: { toDate?: () => Date } | string | null;
}

/** A saved offer = a reusable set of invoice line items. */
export interface SavedOffer {
  id: string;
  label: string;
  items: Array<{ name: string; productId?: string; programId?: string; quantity: number; unitAmountCents: number }>;
}
