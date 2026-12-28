/** Invoices API client (Ontraport-style). Talks to /api/invoices; auth injected by services/api.ts. */
import { apiRequest } from "@/services/api";
import type { Invoice } from "@/types/invoice";

export interface CreateInvoiceItem {
  name: string;
  productId?: string;
  programId?: string;
  quantity: number;
  unitAmountCents?: number; // for custom lines
}

export interface CreateInvoiceBody {
  leadId: string;
  items: CreateInvoiceItem[];
  couponCode?: string;
  action: "charge" | "send";
  paymentMethodId?: string;
  channel?: "copy" | "email";
  customerNote?: string;
  internalNote?: string;
  /** A `programs` doc id. The server resolves the name. */
  programId?: string;
  /** A `program_schedules` doc id. The server resolves the dates. */
  scheduleId?: string;
}

export interface CreateInvoiceResult {
  invoiceId: string;
  number: number;
  status: string; // paid|applied|processing|declined|requires_action|sent|open
  needsAuth?: boolean;
  /** Charge only: the server thinks this payment duplicates an earlier one. */
  duplicate?: boolean;
  url?: string;
  /** Send only: false when the invoice was saved but the email did not go (see `reason`). */
  emailed?: boolean;
  reason?: string;
  error?: string;
}

export interface ResendInvoiceResult {
  url: string;
  emailed: boolean;
  reason?: string;
}

export const invoicesApi = {
  create: (body: CreateInvoiceBody) =>
    apiRequest<CreateInvoiceResult>("/invoices", { method: "POST", body, requireAuth: true }),
  list: (leadId: string) =>
    apiRequest<{ items: Invoice[] }>(`/invoices?leadId=${encodeURIComponent(leadId)}`, { requireAuth: true }),
  get: (id: string) => apiRequest<{ invoice: Invoice }>(`/invoices/${id}`, { requireAuth: true }),
  pay: (id: string, paymentMethodId?: string) =>
    apiRequest<{ status: string; needsAuth?: boolean; duplicate?: boolean; error?: string }>(`/invoices/${id}/pay`, { method: "POST", body: { paymentMethodId }, requireAuth: true }),
  void: (id: string) => apiRequest<{ ok: boolean }>(`/invoices/${id}/void`, { method: "POST", requireAuth: true }),
  /** Email the pay page link again, or just return it to copy. 409 when the invoice is paid or void. */
  resend: (id: string, channel: "email" | "copy") =>
    apiRequest<ResendInvoiceResult>(`/invoices/${encodeURIComponent(id)}/resend`, { method: "POST", body: { channel }, requireAuth: true }),
};
