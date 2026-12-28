/**
 * CRM contact payments API client (Phase 1) — talks to /api/payments/crm/*.
 * Bearer auth + x-staging-mode header are injected automatically by services/api.ts.
 */
import { apiRequest } from "@/services/api";

export interface CatalogLink {
  id: string;
  label: string;
  url: string;
  programId?: string;
  amountCents?: number | null;
  active?: boolean;
  stripePaymentLinkId?: string;
}

export interface CardBilling {
  name?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface CardOnFile {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
  funding?: string;
  billing?: CardBilling;
}

export interface ConsentPayload {
  agreed: boolean;
  mandateText: string;
  consentedBy: "customer" | "rep";
}

export interface SubscriptionRow {
  id: string;
  name: string;
  status: string;
  contactEmail?: string;
  nextChargeAmountCents?: number | null;
  nextChargeDate?: string | null;
  dateLastModified?: string | null;
}

export const paymentsCrmApi = {
  ensureCustomer: (leadId: string) =>
    apiRequest<{ stripeCustomerId: string }>("/payments/crm/ensure-customer", { method: "POST", body: { leadId }, requireAuth: true }),

  createIntent: (body: { leadId: string; attemptId: string; amountCents: number; note?: string; saveCard: boolean; consent?: ConsentPayload }) =>
    apiRequest<{ clientSecret: string; paymentId: string; paymentIntentId: string }>("/payments/crm/create-intent", { method: "POST", body, requireAuth: true }),

  confirm: (body: { attemptId: string; paymentIntentId: string }) =>
    apiRequest<{ status: string }>("/payments/crm/confirm", { method: "POST", body, requireAuth: true }),

  prepareLink: (body: { leadId: string; attemptId: string; source: "catalog" | "custom"; linkId?: string; amountCents?: number; note?: string; channel: "copy" | "whatsapp" | "email" }) =>
    apiRequest<{ url: string; paymentId: string; emailed?: boolean; reason?: string }>("/payments/crm/link", { method: "POST", body, requireAuth: true }),

  cards: (leadId: string) =>
    apiRequest<{ cards: CardOnFile[] }>(`/payments/crm/cards?leadId=${encodeURIComponent(leadId)}`, { requireAuth: true }),

  // Card vaulting
  setupIntent: (leadId: string) =>
    apiRequest<{ clientSecret: string; stripeCustomerId: string }>("/payments/crm/setup-intent", { method: "POST", body: { leadId }, requireAuth: true }),
  setDefaultCard: (leadId: string, pmId: string) =>
    apiRequest<{ ok: boolean }>(`/payments/crm/cards/${pmId}/default`, { method: "POST", body: { leadId }, requireAuth: true }),
  updateCard: (pmId: string, billing: CardBilling) =>
    apiRequest<{ ok: boolean }>(`/payments/crm/cards/${pmId}`, { method: "PUT", body: { billing }, requireAuth: true }),
  deleteCard: (pmId: string) =>
    apiRequest<{ ok: boolean }>(`/payments/crm/cards/${pmId}`, { method: "DELETE", requireAuth: true }),
  chargeSaved: (body: { leadId: string; attemptId: string; amountCents: number; paymentMethodId: string; note?: string; invoiceId?: string }) =>
    apiRequest<{ status: "applied" | "processing" | "declined" | "requires_action"; needsAuth?: boolean; duplicate?: boolean; paymentId: string; error?: string }>("/payments/crm/charge-saved", { method: "POST", body, requireAuth: true }),

  // Subscriptions & payment plans for the contact
  subscriptions: (leadId: string) =>
    apiRequest<{ items: SubscriptionRow[] }>(`/payments/crm/subscriptions?leadId=${encodeURIComponent(leadId)}`, { requireAuth: true }),

  listCatalog: () => apiRequest<{ items: CatalogLink[] }>("/payments/crm/link-catalog", { requireAuth: true }),
  createCatalog: (body: { label: string; url: string; programId?: string; amountCents?: number | null }) =>
    apiRequest<{ id: string }>("/payments/crm/link-catalog", { method: "POST", body, requireAuth: true }),
  updateCatalog: (id: string, body: Partial<Omit<CatalogLink, "id">>) =>
    apiRequest<{ ok: boolean }>(`/payments/crm/link-catalog/${id}`, { method: "PUT", body, requireAuth: true }),
  deleteCatalog: (id: string) =>
    apiRequest<{ ok: boolean }>(`/payments/crm/link-catalog/${id}`, { method: "DELETE", requireAuth: true }),
};

/** A row in the lifeline_payments ledger (read directly from Firestore by the panel). */
export interface PaymentLedgerRow {
  id: string;
  number?: number; // sequential payment #
  leadId?: string | null;
  customerEmail?: string;
  amountCents?: number | null;
  currency?: string;
  status:
    | "attempted"
    | "link_sent"
    | "applied"
    | "declined"
    | "refunded"
    | "partially_refunded"
    | "processing" // a bank transfer that has not cleared yet
    | "unattributed";
  /** True when this money should not have been taken (paid twice, or paid a void invoice). */
  duplicate?: boolean;
  duplicateReason?: "paid_twice" | "paid_void_invoice";
  method: "card" | "link";
  type?: "Payment" | "Refund";
  channel?: string;
  cardBrand?: string;
  cardLast4?: string;
  note?: string;
  label?: string;
  linkUrl?: string;
  invoiceId?: string;
  billingSnapshot?: CardBilling;
  createdBy?: string;
  createdAt?: { toDate?: () => Date } | string | null;
}
