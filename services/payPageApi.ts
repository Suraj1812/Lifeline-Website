/**
 * Public invoice pay page API (no sign-in). The link in the invoice email holds an opaque token;
 * the server turns it into a fresh Stripe Checkout session on each "Pay securely" click.
 * services/api.ts adds `x-staging-mode` on staging builds, so staging reads staging invoices.
 */
import { apiRequest } from "@/services/api";

export type PayInvoiceStatus = "open" | "processing" | "paid" | "void";

export interface PayProgram {
  name: string;
  /** YYYY-MM-DD: a calendar day, not a moment. Read with parseDateKey. */
  startDate?: string;
  endDate?: string;
}

export interface PayInvoiceItem {
  name: string;
  quantity: number;
  totalCents: number;
}

export interface PayInvoice {
  number: number;
  firstName: string;
  items: PayInvoiceItem[];
  subtotalCents: number;
  taxCents: number;
  discountCents: number;
  totalCents: number;
  balanceDueCents: number;
  currency: "usd";
  note: string;
  status: PayInvoiceStatus;
  program?: PayProgram;
}

export type PayState = "paid" | "processing" | "unpaid" | "unknown";

export interface PayStatus {
  state: PayState;
  firstName?: string;
  amountCents?: number;
  invoiceNumber?: number;
  program?: PayProgram;
  token?: string;
}

const enc = encodeURIComponent;

export const payPageApi = {
  /** 404 when the token is unknown, 429 when rate-limited. */
  invoice: (token: string) => apiRequest<{ invoice: PayInvoice }>(`/pay/invoice/${enc(token)}`),
  /** A Stripe Checkout URL. 409 `{ error, status }` when the invoice is no longer payable. */
  startCheckout: (token: string) =>
    apiRequest<{ url: string }>(`/pay/invoice/${enc(token)}/session`, { method: "POST" }),
  /** What happened to a Checkout session Stripe sent the payer back from. 404 = unknown. */
  status: (sessionId: string) => apiRequest<PayStatus>(`/pay/status/${enc(sessionId)}`),
};
