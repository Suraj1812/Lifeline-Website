import { auth } from "./firebase";
import type { SchedulingProfile, EventType, Booking } from '@/types/scheduling';
import type { OrderShipment } from '@/types/shipstation';
import type { AdminEnrollmentRequest, AdminEnrollmentResponse, ProgramEnrollment, Reach } from '@/types/programEnrollment';
import type { WorkshopHtmlSignature } from '@/types/workshopSection';
import type { AttributionSnapshot } from '@/functions/src/shared/attributionRules';
import type { MetaMatchFields } from '@/services/analytics/metaMatch';
import { isStagingMode } from "./collectionNames";
import { readPreview } from "@/utils/salePreview";
import { getShopperZone, localDateIn } from "@/utils/localDateWindow";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

/**
 * Staging builds only: the day a sale preview link chose (`?sale_preview=YYYY-MM-DD`, read as
 * useAutoSale reads it), so the server prices the order for that day. Null in production builds.
 */
function salePreviewDate(): string | null {
  if (!isStagingMode) return null;
  try {
    const storage = typeof window !== "undefined" ? window.localStorage : null;
    const preview = readPreview(storage, localDateIn(getShopperZone()));
    return preview.isOn && preview.date ? preview.date : null;
  } catch {
    return null;
  }
}

// Region management for admin context
type ActiveRegion = 'india' | 'global' | 'all';
let _activeRegion: ActiveRegion = 'global';

export function setActiveRegion(region: ActiveRegion): void {
  _activeRegion = region;
}

export function getActiveRegion(): ActiveRegion {
  return _activeRegion;
}

interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: any;
  headers?: Record<string, string>;
  requireAuth?: boolean;
}

class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function getAuthToken(): Promise<string | null> {
  if (!auth) return null;
  const user = auth.currentUser;
  if (!user) return null;
  return user.getIdToken();
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiOptions = {}
): Promise<T> {
  const { method = "GET", body, headers = {}, requireAuth = false } = options;

  const requestHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...headers,
  };

  // Add staging header if in staging mode (tells backend to use test Stripe keys)
  if (import.meta.env.VITE_STAGING_MODE === 'true') {
    requestHeaders['x-staging-mode'] = 'true';
  }

  // Staging only: a previewed sale day moves the server's sale clock (production ignores it too).
  const previewDate = salePreviewDate();
  if (previewDate) requestHeaders['x-sale-preview-date'] = previewDate;

  // Add region header for admin context
  requestHeaders['x-region'] = _activeRegion;

  // Always include auth token if available
  const token = await getAuthToken();
  if (token) {
    requestHeaders["Authorization"] = `Bearer ${token}`;
  } else if (requireAuth) {
    throw new ApiError("Authentication required", 401);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: requestHeaders,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      data?.error || `API request failed: ${response.statusText}`,
      response.status,
      data
    );
  }

  return data as T;
}

// Products API
export const productsApi = {
  list: (params?: { category?: string; search?: string; inStock?: boolean; featured?: boolean }) => {
    const searchParams = new URLSearchParams();
    if (params?.category) searchParams.set("category", params.category);
    if (params?.search) searchParams.set("search", params.search);
    if (params?.inStock !== undefined) searchParams.set("inStock", String(params.inStock));
    if (params?.featured !== undefined) searchParams.set("featured", String(params.featured));
    const query = searchParams.toString();
    return apiRequest<{ products: Product[]; total: number }>(`/products${query ? `?${query}` : ""}`);
  },

  get: (id: string) => apiRequest<Product>(`/products/${id}`),

  getByBarcode: (barcode: string) => apiRequest<Product>(`/products/barcode/${barcode}`),

  create: (product: Omit<Product, "id" | "createdAt" | "updatedAt">) =>
    apiRequest<Product>("/products", { method: "POST", body: product, requireAuth: true }),

  update: (id: string, updates: Partial<Product>) =>
    apiRequest<Product>(`/products/${id}`, { method: "PUT", body: updates, requireAuth: true }),

  delete: (id: string) =>
    apiRequest<{ message: string }>(`/products/${id}`, { method: "DELETE", requireAuth: true }),

  getCategories: () => apiRequest<{ categories: string[] }>("/products/meta/categories"),

  bulkImport: (products: Array<Omit<Product, "id" | "createdAt" | "updatedAt">>) =>
    apiRequest<{ imported: number; errors: Array<{ row: number; error: string }> }>("/products/bulk-import", {
      method: "POST",
      body: { products },
      requireAuth: true,
    }),

  toggleFeatured: (id: string, featured: boolean) =>
    apiRequest<Product>(`/products/${id}`, { method: "PUT", body: { isFeatured: featured }, requireAuth: true }),
};

// Orders API
export const ordersApi = {
  create: (order: CreateOrderData) =>
    apiRequest<Order>("/orders", { method: "POST", body: order }),

  list: (params?: { paymentStatus?: string; fulfillmentStatus?: string; orderType?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.paymentStatus) searchParams.set("paymentStatus", params.paymentStatus);
    if (params?.fulfillmentStatus) searchParams.set("fulfillmentStatus", params.fulfillmentStatus);
    if (params?.orderType) searchParams.set("orderType", params.orderType);
    const query = searchParams.toString();
    return apiRequest<{ orders: Order[]; total: number }>(`/orders${query ? `?${query}` : ""}`, { requireAuth: true });
  },

  get: (id: string) => apiRequest<Order>(`/orders/${id}`, { requireAuth: true }),

  updateStatus: (id: string, status: string, trackingNumber?: string, trackingUrl?: string, cancellationReason?: string) =>
    apiRequest<{ message: string }>(`/orders/${id}/status`, {
      method: "PUT",
      body: { fulfillmentStatus: status, trackingNumber, trackingUrl, cancellationReason },
      requireAuth: true,
    }),

  scanItem: (id: string, barcode: string, staffId: string) =>
    apiRequest<{ message: string; scannedCount: number; totalRequired: number; allScanned: boolean }>(
      `/orders/${id}/scan`,
      { method: "POST", body: { barcode, staffId }, requireAuth: true }
    ),

  editItems: (id: string, data: { items: OrderItem[]; editReason: string; expectedUpdatedAt: number }) =>
    apiRequest<{
      message: string;
      previousTotal: number;
      newTotal: number;
      priceDifference: number;
      editId: string;
      shipStationWarning?: string;
      paymentStatus?: string;
      balanceDue?: number;
      additionalPaymentCreated?: boolean;
    }>(`/orders/${id}/items`, { method: "PUT", body: data, requireAuth: true }),

  getPaymentLink: (id: string) =>
    apiRequest<{ url: string; sessionId: string }>(`/orders/${id}/payment-link`, { method: "POST", requireAuth: true }),

  updateCustomer: (
    id: string,
    data: { customerName?: string; customerEmail?: string; customerPhone?: string; reason?: string }
  ) =>
    apiRequest<{ id: string; message: string; changeSummary: string[]; editId?: string }>(
      `/orders/${id}/customer`,
      { method: "PUT", body: data, requireAuth: true }
    ),

  getStats: () => apiRequest<{ todayOrderCount: number; todayRevenue: number; pendingFulfillment: number }>(
    "/orders/stats/summary",
    { requireAuth: true }
  ),
};

// Payments API
export const paymentsApi = {
  createIntent: (orderId: string, amount: number, customerEmail?: string, sessionId?: string) =>
    apiRequest<{ clientSecret: string; paymentIntentId: string }>("/payments/create-intent", {
      method: "POST",
      body: { orderId, amount, customerEmail, sessionId },
    }),

  confirm: (orderId: string, paymentIntentId: string) =>
    apiRequest<{ message: string }>("/payments/confirm", {
      method: "POST",
      body: { orderId, paymentIntentId },
    }),

  recordCash: (orderId: string, amountReceived: number, staffId: string) =>
    apiRequest<{ message: string; total: number; change: number }>("/payments/cash", {
      method: "POST",
      body: { orderId, amountReceived, staffId },
      requireAuth: true,
    }),

  openCashRegister: (staffId: string, openingBalance: number) =>
    apiRequest<{ id: string; message: string }>("/payments/cash-register/open", {
      method: "POST",
      body: { staffId, openingBalance },
      requireAuth: true,
    }),

  closeCashRegister: (staffId: string, closingBalance: number) =>
    apiRequest<{
      message: string;
      openingBalance: number;
      salesTotal: number;
      refundsTotal: number;
      expectedBalance: number;
      closingBalance: number;
      discrepancy: number;
    }>("/payments/cash-register/close", {
      method: "POST",
      body: { staffId, closingBalance },
      requireAuth: true,
    }),

  markPickupPaid: (orderId: string) =>
    apiRequest<{ message: string }>("/payments/mark-pickup-paid", {
      method: "POST",
      body: { orderId },
      requireAuth: true,
    }),

  resolveBalance: (orderId: string, resolution: "paid_cash" | "paid_other" | "waived", note?: string) =>
    apiRequest<{ message: string; paymentStatus: string }>("/payments/resolve-balance", {
      method: "POST",
      body: { orderId, resolution, note },
      requireAuth: true,
    }),
};

// Inventory API
export const inventoryApi = {
  list: (params?: { lowStockOnly?: boolean; category?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.lowStockOnly) searchParams.set("lowStockOnly", "true");
    if (params?.category) searchParams.set("category", params.category);
    const query = searchParams.toString();
    return apiRequest<{ inventory: InventoryItem[]; total: number; lowStockCount: number }>(
      `/inventory${query ? `?${query}` : ""}`,
      { requireAuth: true }
    );
  },

  adjust: (productId: string, quantity: number, reason: string, userId: string, notes?: string) =>
    apiRequest<{ message: string; previousStock: number; newStock: number }>("/inventory/adjust", {
      method: "POST",
      body: { productId, quantity, reason, userId, notes },
      requireAuth: true,
    }),

  restock: (productId: string, quantity: number, userId: string, supplier?: string, invoiceNumber?: string) =>
    apiRequest<{ message: string; previousStock: number; newStock: number }>("/inventory/restock", {
      method: "POST",
      body: { productId, quantity, userId, supplier, invoiceNumber },
      requireAuth: true,
    }),

  recordInternalUse: (productId: string, quantity: number, reason: string, userId: string, notes?: string) =>
    apiRequest<{ message: string; previousStock: number; newStock: number }>("/inventory/internal-use", {
      method: "POST",
      body: { productId, quantity, reason, userId, notes },
      requireAuth: true,
    }),

  getTransactions: (params?: { productId?: string; type?: string; limit?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.productId) searchParams.set("productId", params.productId);
    if (params?.type) searchParams.set("type", params.type);
    if (params?.limit) searchParams.set("limit", String(params.limit));
    const query = searchParams.toString();
    return apiRequest<{ transactions: InventoryTransaction[]; total: number }>(
      `/inventory/transactions${query ? `?${query}` : ""}`,
      { requireAuth: true }
    );
  },

  getLowStock: () =>
    apiRequest<{ alerts: LowStockAlert[]; total: number; criticalCount: number; warningCount: number }>(
      "/inventory/low-stock",
      { requireAuth: true }
    ),

  getReport: () =>
    apiRequest<{
      summary: { totalProducts: number; totalStockValue: number; outOfStock: number; lowStock: number; healthyStock: number };
      categoryBreakdown: Record<string, { count: number; stockValue: number; units: number }>;
    }>("/inventory/report", { requireAuth: true }),
};

// Refunds API
export const refundsApi = {
  create: (data: CreateRefundData) =>
    apiRequest<Refund>("/refunds", { method: "POST", body: data, requireAuth: true }),

  process: (id: string, staffId: string) =>
    apiRequest<{ message: string; stripeRefundId?: string; amount: number }>(`/refunds/${id}/process`, {
      method: "PUT",
      body: { staffId },
      requireAuth: true,
    }),

  getForOrder: (orderId: string) =>
    apiRequest<{ refunds: Refund[]; totalRefunded: number }>(`/refunds/order/${orderId}`, { requireAuth: true }),

  list: (params?: { status?: string; limit?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.set("status", params.status);
    if (params?.limit) searchParams.set("limit", String(params.limit));
    const query = searchParams.toString();
    return apiRequest<{ refunds: Refund[]; total: number }>(`/refunds${query ? `?${query}` : ""}`, { requireAuth: true });
  },

  get: (id: string) => apiRequest<Refund>(`/refunds/${id}`, { requireAuth: true }),
};

// Users API
export const usersApi = {
  createOrUpdate: (uid: string, data: { email: string; name?: string; phone?: string }) =>
    apiRequest<User>("/users", { method: "POST", body: { uid, ...data }, requireAuth: true }),

  get: (id: string) => apiRequest<User>(`/users/${id}`, { requireAuth: true }),

  update: (id: string, updates: Partial<User>) =>
    apiRequest<User>(`/users/${id}`, { method: "PUT", body: updates, requireAuth: true }),

  updateRole: (id: string, role: string, adminId: string) =>
    apiRequest<{ message: string }>(`/users/${id}/role`, { method: "PUT", body: { role, adminId }, requireAuth: true }),

  list: (params?: { role?: string; search?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.role) searchParams.set("role", params.role);
    if (params?.search) searchParams.set("search", params.search);
    const query = searchParams.toString();
    return apiRequest<{ users: User[]; total: number }>(`/users${query ? `?${query}` : ""}`, { requireAuth: true });
  },

  syncToFGFunnels: (userId: string, orderId?: string) =>
    apiRequest<{ message: string; synced: boolean; fgfunnelsContactId?: string }>("/users/sync-fgfunnels", {
      method: "POST",
      body: { userId, orderId },
      requireAuth: true,
    }),

  getOrders: (userId: string) =>
    apiRequest<{ orders: Order[]; totalOrders: number; totalSpent: number }>(`/users/${userId}/orders`, {
      requireAuth: true,
    }),

  linkGuestOrders: (userId: string) =>
    apiRequest<{ linkedOrders: number; message: string }>(
      `/users/${userId}/link-guest-orders`,
      { method: "POST", requireAuth: true }
    ),
};

// Types
export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  barcode: string;
  sku: string;
  images: string[];
  stockQuantity: number;
  lowStockThreshold: number;
  isActive: boolean;
  isFeatured: boolean;
  weight?: number;
  sortOrder?: number;
  isBundle?: boolean;
  bundleItems?: Array<{
    productId: string;
    quantity: number;
    name: string;
    price: number;
    image: string;
  }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
  barcode: string;
  isBundle?: boolean;
  bundleComponents?: Array<{
    productId: string;
    name: string;
    quantity: number;
  }>;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  /** Saved by the order route (the shipping the checkout quoted). */
  shippingCost?: number;
  total: number;
  couponCode?: string;
  discount?: number;
  /** Automatic sale applied to this order (no coupon code). */
  saleId?: string;
  saleLabel?: string;
  saleRate?: number;
  saleDiscount?: number;
  paymentMethod: "card" | "cash" | "cash_on_pickup" | "zelle";
  paymentStatus: "pending" | "paid" | "failed" | "refunded" | "partially_paid";
  stripePaymentId?: string;
  orderType: "online" | "in_person" | "internal_use";
  fulfillmentStatus: "pending" | "processing" | "packed" | "shipped" | "delivered" | "handed_over" | "cancelled";
  shippingMethod?: "standard" | "pickup";
  shippingAddress?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  trackingNumber?: string;
  trackingUrl?: string;
  cancellationReason?: string;
  staffId?: string;
  scannedItems?: Array<{ barcode: string; scannedAt: Date; scannedBy: string }>;
  notes?: string;
  // ShipStation integration
  shipStationOrderId?: number;
  shipStationOrderKey?: string;
  shipStationStatus?: string;
  shipStationPushedAt?: string;
  shipments?: OrderShipment[];
  carrierName?: string;
  // Additional payment fields (for partially_paid orders)
  amountPaid?: number;
  balanceDue?: number;
  additionalPaymentUrl?: string;
  additionalPaymentSessionId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CouponValidateItem {
  productId: string;
  price: number;
  quantity: number;
  /** Bundles: the products inside (a bundle holding an excluded product gets no discount). */
  bundleComponents?: Array<{ productId: string }>;
}

export interface CouponValidateOptions {
  programId?: string;
  /** The shopper's zone (utils/localDateWindow.ts); America/Chicago for staff-entered orders. */
  timeZone?: string;
  items?: CouponValidateItem[];
}

export interface CouponValidateResult {
  valid: boolean;
  code: string;
  type: string;
  value: number;
  discount: number;
  cpAssociateId?: string;
  cpAssociateName?: string;
  codeType?: "cp_code" | "user_referral" | "marketing";
  referrerUserId?: string;
  referrerDepth?: number;
  // Store sale codes only
  excludedProductIds?: string[];
  codeCategory?: string;
  startsOn?: string;
  endsOn?: string;
}

export interface CreateOrderData {
  items: OrderItem[];
  customerEmail?: string;
  customerName?: string;
  customerPhone?: string;
  customerId?: string;
  paymentMethod?: "card" | "cash" | "cash_on_pickup" | "zelle";
  orderType?: "online" | "in_person" | "internal_use";
  shippingAddress?: Order["shippingAddress"];
  shippingMethod?: "standard" | "pickup";
  shippingCost?: number;
  staffId?: string;
  notes?: string;
  couponCode?: string;
  sessionId?: string;
  // Referral / CP code metadata
  codeUsed?: string;
  codeType?: string;
  cpAssociateId?: string;
  referrerUserId?: string;
  // Staff entry (One Record B1): asks the server to record this order as entered by the
  // signed-in staff member for a customer. The server re-checks the admin role.
  enteredForCustomer?: true;
  /** Where the buyer came from (G1b-1): services/attributionSnapshot.ts. Not sent for staff entry. */
  attribution?: AttributionSnapshot;
  /** The shopper's zone for dated sale codes; America/Chicago for staff entry (server forces it too). */
  timeZone?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: "customer" | "staff" | "admin";
  phone?: string;
  fgfunnelsContactId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InventoryItem {
  productId: string;
  name: string;
  barcode: string;
  sku: string;
  category: string;
  stockQuantity: number;
  lowStockThreshold: number;
  isLowStock: boolean;
}

export interface InventoryTransaction {
  id: string;
  productId: string;
  productName?: string;
  type: "sale" | "restock" | "internal_use" | "adjustment" | "return" | "order_edit_restore" | "order_edit_deduct";
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  userId: string;
  orderId?: string;
  notes?: string;
  createdAt?: string;
}

export interface LowStockAlert {
  productId: string;
  name: string;
  barcode: string;
  category: string;
  stockQuantity: number;
  lowStockThreshold: number;
  severity: "critical" | "warning" | "low";
}

export interface Refund {
  id: string;
  orderId: string;
  orderNumber?: string;
  items: Array<{ productId: string; quantity: number; amount: number }>;
  totalAmount: number;
  reason: string;
  type: "full" | "partial";
  restockItems: boolean;
  stripeRefundId?: string;
  processedBy: string;
  status: "pending" | "processed" | "failed";
  notes?: string;
  createdAt?: string;
  processedAt?: string;
}

export interface CreateRefundData {
  orderId: string;
  items: Array<{ productId: string; quantity: number }>;
  reason: string;
  restockItems: boolean;
  processedBy: string;
  notes?: string;
}

// ShipStation API
export interface ShipStationBackfillSummary {
  dryRun: boolean;
  environment: "production" | "staging";
  ordersScanned: number;
  ordersCandidates: number;
  ordersBackfilled: number;
  enrollmentsScanned: number;
  enrollmentsCandidates: number;
  enrollmentsBackfilled: number;
  partnerKitsCandidates: number;
  partnerKitsBackfilled: number;
  shipmentsRecorded: number;
  statusOnlyShipped: number;
  statusOnlyCancelled: number;
  errors: Array<{ kind: string; id: string; message: string }>;
}

export const shipstationApi = {
  push: (orderId: string) =>
    apiRequest<{ message: string; shipStationOrderId?: number }>(`/orders/${orderId}/shipstation/push`, { method: "POST", requireAuth: true }),
  refresh: (orderId: string) =>
    apiRequest<{ message: string; shipments?: OrderShipment[] }>(`/orders/${orderId}/shipstation/refresh`, { method: "POST", requireAuth: true }),
  backfill: (dryRun: boolean) =>
    apiRequest<ShipStationBackfillSummary>(`/orders/admin/shipstation-backfill`, {
      method: "POST",
      requireAuth: true,
      body: { dryRun },
    }),
};

// Subscriptions API
export const subscriptionsApi = {
  create: (data: {
    productId: string;
    variantId?: string;
    productName: string;
    interval: "weekly" | "biweekly" | "monthly";
    quantity: number;
    pricePerUnit: number;
    customerEmail: string;
    customerId?: string;
    shippingAddress: { street: string; city: string; state: string; zipCode: string; country: string };
  }) =>
    apiRequest<{ clientSecret: string; stripeCustomerId: string; stripePriceId: string; stripeSubscriptionId: string }>("/subscriptions/create", {
      method: "POST",
      body: data,
      requireAuth: true,
    }),

  activate: (data: {
    stripeCustomerId: string;
    stripePriceId: string;
    stripeSubscriptionId: string;
    productId: string;
    variantId?: string;
    productName: string;
    interval: "weekly" | "biweekly" | "monthly";
    quantity: number;
    pricePerUnit: number;
    customerId?: string;
    customerEmail: string;
    customerName?: string;
    shippingAddress: { street: string; city: string; state: string; zipCode: string; country: string };
  }) =>
    apiRequest<{ id: string; stripeSubscriptionId: string }>("/subscriptions/activate", {
      method: "POST",
      body: data,
      requireAuth: true,
    }),

  skip: (id: string) =>
    apiRequest<{ message: string; nextDeliveryDate: string }>(`/subscriptions/${id}/skip`, {
      method: "PUT",
      requireAuth: true,
    }),

  getOrders: (id: string) =>
    apiRequest<{ orders: any[] }>(`/subscriptions/${id}/orders`, {
      method: "GET",
      requireAuth: true,
    }),

  getForecast: (days?: number) =>
    apiRequest<{ upcoming: any[]; stockAlerts: any[]; totalSubscriptions: number }>(
      `/subscriptions/forecast${days ? `?days=${days}` : ""}`,
      { method: "GET", requireAuth: true }
    ),
};

// Coupons API
export const couponsApi = {
  list: () =>
    apiRequest<{ coupons: import("@/types/coupon").Coupon[] }>("/coupons", { requireAuth: true }),

  create: (data: { code: string; type: "percentage" | "fixed"; value: number; minOrderAmount?: number; maxUses?: number; expiresAt?: string; programId?: string; programName?: string; scope?: string; regionLock?: string; gateway?: string; currencyMode?: string; removePartnerOffer?: boolean; removeShipping?: boolean }) =>
    apiRequest<import("@/types/coupon").Coupon>("/coupons", { method: "POST", body: data, requireAuth: true }),

  update: (id: string, data: Partial<import("@/types/coupon").Coupon>) =>
    apiRequest<import("@/types/coupon").Coupon>(`/coupons/${id}`, { method: "PUT", body: data, requireAuth: true }),

  remove: (id: string) =>
    apiRequest<{ message: string }>(`/coupons/${id}`, { method: "DELETE", requireAuth: true }),

  // Store checkout sends the shopper's zone and its one-time items (dated sale codes, excluded
  // products). The admin enrollment form sends programId. The server refuses with 400 { error, reason }.
  validate: (code: string, subtotal: number, options: CouponValidateOptions = {}) =>
    apiRequest<CouponValidateResult>("/coupons/validate", {
      method: "POST",
      body: {
        code,
        subtotal,
        ...(options.programId ? { programId: options.programId } : {}),
        ...(options.timeZone ? { timeZone: options.timeZone } : {}),
        ...(options.items ? { items: options.items } : {}),
      },
      // Public: guests apply coupons at storefront checkout. Token is still
      // attached automatically when logged in (admin enrollment form, etc.).
      requireAuth: false,
    }),

  // Public, no-auth variant for the CP/KYH booking flow.
  // Returns discount + final price in cents; rejects region-locked coupons and
  // user-referral codes (see functions/src/api/couponValidation.ts).
  validateForBooking: (args: { code: string; priceInCents: number; programSlug: string; eventTypeId?: string }) =>
    apiRequest<{
      valid: boolean;
      code: string;
      type: "percentage" | "fixed";
      value: number;
      discountInCents: number;
      finalPriceInCents: number;
      codeType?: "cp_code";
      cpAssociateId?: string;
      cpAssociateName?: string;
    }>("/coupons/validate-booking", {
      method: "POST",
      body: args,
    }),
};

// Invite page (atlifeline.org/invite/CODE): the referrer's first name and the friend's offer.
export type InviteOffer =
  | { kind: "percentage" | "fixed"; value: number }
  | { kind: "partner" }
  | { kind: "none" };

export interface InviteInfo {
  valid: boolean;
  /** True when the server's rate limit answered instead of the code check. */
  limited?: boolean;
  code?: string;
  codeType?: string;
  firstName?: string;
  offer?: InviteOffer;
}

export const invitesApi = {
  get: (code: string) =>
    apiRequest<InviteInfo>(`/referrals/invite/${encodeURIComponent(code)}`),
};

// Enrollment API
export const enrollmentApi = {
  createCheckoutSession: (data: {
    programId: string;
    programSlug: string;
    programName: string;
    stripePriceId?: string;
    priceInCents: number;
    userEmail?: string;
    userName?: string;
    userPhone?: string;
    userId?: string;
    // Schedule info for scheduled programs
    scheduleId?: string;
    scheduleStartDate?: string;
    scheduleEndDate?: string;
    scheduleLocation?: string;
    // Two-phase enrollment flags (details collected post-payment)
    isPartnerOffer?: boolean;
    requiresShipping?: boolean;
    successUrl: string;
    cancelUrl: string;
    // Journey tracking
    sessionId?: string;
    userTimezone?: string;
    /** The shopper's sale zone (utils/localDateWindow.ts getShopperZone), sent on a program sale day. */
    timeZone?: string;
    // Referral / CP code metadata
    codeUsed?: string;
    codeType?: string;
    cpAssociateId?: string;
    referrerUserId?: string;
    // Voucher redemption metadata (when user opted in to apply a referral voucher)
    voucherIdRequested?: string;
    voucherUserId?: string;
    voucherDiscountCents?: number;
    // Landing-page attribution (set when checkout originates from /lp/*)
    landingPageSlug?: string;
    kwVariant?: string;
    campaignSource?: string;
    utm?: {
      source?: string;
      medium?: string;
      campaign?: string;
      term?: string;
      content?: string;
    };
    /** Where the buyer came from (G1b-1): services/attributionSnapshot.ts */
    attribution?: AttributionSnapshot;
    /** Residential stay: the two choices. The server works out the price from them. */
    stayOccupancy?: 'solo' | 'pair';
    stayPlan?: 'full' | 'deposit';
    /** Meta Purchase matching and opt-out (services/analytics/metaMatch.ts); the server decides "staff" itself. */
    adMatch?: MetaMatchFields;
  }) =>
    apiRequest<{ sessionId: string; url: string; voucherReserved?: boolean; voucherApplied?: boolean; voucherCents?: number }>("/payments/program-enrollment/create-checkout-session", {
      method: "POST",
      body: data,
    }),

  /**
   * Complete enrollment details post-payment (two-phase enrollment)
   * Updates shipping address and/or partner details
   */
  completeDetails: (enrollmentId: string, data: {
    sessionId?: string;
    shippingAddress?: {
      street: string;
      city: string;
      state: string;
      zipCode: string;
      country: string;
    };
    partnerEnrollee?: {
      name: string;
      email: string;
      phone: string;
      shippingAddress?: {
        street: string;
        city: string;
        state: string;
        zipCode: string;
        country: string;
      };
      usePrimaryAddress?: boolean;
    };
  }) =>
    apiRequest<{ message: string; partnerEmailSent?: boolean }>(`/payments/enrollments/${enrollmentId}/complete-details`, {
      method: "PUT",
      body: data,
    }),
  /**
   * Fix the mobile number the app account is attached to (buyer or partner).
   * Server enforces: paid session, once per role, 24 h window, never signed in.
   */
  updateAppPhone: (enrollmentId: string, data: {
    sessionId: string;
    role: "buyer" | "partner";
    phone: string;
  }) =>
    apiRequest<{ state: string; maskedPhone: string }>(`/payments/enrollments/${enrollmentId}/app-phone`, {
      method: "PUT",
      body: data,
    }),
  /**
   * Admin: Create a counter enrollment (cash/UPI/card at counter)
   */
  adminEnroll: (data: AdminEnrollmentRequest) =>
    apiRequest<AdminEnrollmentResponse>("/payments/admin-enrollment", {
      method: "POST",
      body: data,
      requireAuth: true,
    }),

  /**
   * Admin: Refund a counter enrollment
   */
  adminRefund: (enrollmentId: string) =>
    apiRequest<{ message: string }>(`/payments/admin-enrollment/${enrollmentId}/refund`, {
      method: "POST",
      requireAuth: true,
    }),
};

// Post-enrollment self-reported attribution ("Where did you hear about us?").
// Public — the server derives the trusted email from the enrollment/booking id.
export const attributionApi = {
  submitHearAboutUs: (data: {
    kind: "enrollment" | "booking";
    id: string;
    value: string;
    valueDetail?: string;
  }) =>
    apiRequest<{ ok: boolean }>("/attribution/hear-about-us", {
      method: "POST",
      body: data,
    }),
};

// Enrollment Admin API (list/manage enrollments)
export const enrollmentAdminApi = {
  list: (params?: { paymentGateway?: string; programId?: string; status?: string; shippingProblems?: boolean; limit?: number; startAfterDoc?: string }) => {
    const sp = new URLSearchParams();
    if (params?.paymentGateway) sp.set("paymentGateway", params.paymentGateway);
    if (params?.programId) sp.set("programId", params.programId);
    if (params?.status) sp.set("status", params.status);
    // Paid enrolments whose kit was never queued — either no address was ever collected,
    // or we hold one and the ShipStation push failed silently.
    if (params?.shippingProblems) sp.set("shippingProblems", "true");
    if (params?.limit) sp.set("limit", String(params.limit));
    if (params?.startAfterDoc) sp.set("startAfterDoc", params.startAfterDoc);
    return apiRequest<{ enrollments: ProgramEnrollment[]; total: number; lastId: string | null; hasMore: boolean }>(
      `/payments/enrollments?${sp.toString()}`,
      { requireAuth: true }
    );
  },

  /** Care Partner vs Organic for up to 100 enrollment ids and 100 booking ids. Read-only. */
  reach: (params: { enrollmentIds?: string[]; bookingIds?: string[] }) => {
    const sp = new URLSearchParams();
    if (params.enrollmentIds?.length) sp.set("enrollmentIds", params.enrollmentIds.join(","));
    if (params.bookingIds?.length) sp.set("bookingIds", params.bookingIds.join(","));
    return apiRequest<{ enrollments: Record<string, Reach>; bookings: Record<string, Reach> }>(
      `/payments/enrollments/reach?${sp.toString()}`,
      { requireAuth: true }
    );
  },

  /**
   * Queue a kit that never reached ShipStation.
   *
   * Safe to call twice: ShipStation keys on the enrolment's orderKey, so a repeat updates
   * the existing order rather than creating a second kit.
   */
  pushKit: (id: string) =>
    apiRequest<{ id: string; message: string; shipStationOrderId: string }>(
      `/payments/enrollments/${id}/push-kit`,
      { method: "POST", requireAuth: true }
    ),

  // Inline-edit a single enrollment (displayName, scheduleStartDate, etc).
  patch: (id: string, patch: { displayName?: string; scheduleStartDate?: string | null; userEmail?: string; userPhone?: string; userName?: string }) =>
    apiRequest<{ id: string; enrollment: ProgramEnrollment }>(`/payments/enrollments/${id}`, {
      method: "PATCH",
      body: patch,
      requireAuth: true,
    }),

  // Residential stay: staff mark the balance as paid at the institute. Charges nothing.
  collectBalance: (id: string, method: 'cash' | 'card' | 'zelle') =>
    apiRequest<{ id: string; collectedCents: number; enrollment: ProgramEnrollment }>(`/payments/enrollments/${id}/collect-balance`, {
      method: "POST",
      body: { method },
      requireAuth: true,
    }),

  // Capture a previously-authorized (awaitingCapture=true) PaymentIntent.
  capture: (id: string) =>
    apiRequest<{ id: string; message: string; amount: number }>(`/payments/enrollments/${id}/capture`, {
      method: "POST",
      requireAuth: true,
    }),

  // Void an authorized-but-not-captured PaymentIntent.
  voidPI: (id: string) =>
    apiRequest<{ id: string; message: string }>(`/payments/enrollments/${id}/void`, {
      method: "POST",
      requireAuth: true,
    }),

  // One-shot reconciliation: find users with programs.{slug}.purchased that
  // don't have a matching programEnrollments doc and (optionally) backfill.
  backfill: (params: { programSlug?: string; dryRun?: boolean }) =>
    apiRequest<{
      dryRun: boolean;
      slugs: string[];
      wouldCreate: number;
      created: number;
      scannedUsers: number;
      details: Array<{ userId: string; email: string; programSlug: string; purchaseDate?: string; action: string; reason?: string }>;
    }>(`/payments/backfill-enrollments`, { method: "POST", body: params, requireAuth: true }),

  // One-shot scanner for known email typos. Defaults to dry-run.
  fixEmailTypos: (params: { dryRun?: boolean }) =>
    apiRequest<{
      dryRun: boolean;
      count: number;
      hits: Array<{ collection: string; id: string; field: string; from: string; to: string; reason: string }>;
    }>(`/payments/fix-email-typos`, { method: "POST", body: params, requireAuth: true }),
};

// Scheduling API
export const schedulingApi = {
  // Care Partner days off (own profile only; the server finds the CP from the sign-in)
  getMyBlockedDays: () =>
    apiRequest<{ timezone: string; blockedDays: Array<{ from: string; to: string; note?: string }>; profileCount: number; bookings: Array<{ id: string; startTime: string }> }>(
      "/scheduling/cp/blocked-days", { requireAuth: true }),
  saveMyBlockedDays: (blockedDays: Array<{ from: string; to: string; note?: string }>) =>
    apiRequest<{ blockedDays: Array<{ from: string; to: string; note?: string }>; profileCount: number }>(
      "/scheduling/cp/blocked-days", { method: "PUT", body: { blockedDays }, requireAuth: true }),

  // Admin profile
  getProfile: () =>
    apiRequest<SchedulingProfile | null>("/scheduling/admin/profile", { requireAuth: true }),

  updateProfile: (data: Partial<SchedulingProfile>) =>
    apiRequest<SchedulingProfile>("/scheduling/admin/profile", { method: "PUT", body: data, requireAuth: true }),

  // Admin event types
  listEventTypes: () =>
    apiRequest<{ eventTypes: EventType[] }>("/scheduling/admin/event-types", { requireAuth: true }),

  createEventType: (data: Partial<EventType>) =>
    apiRequest<EventType>("/scheduling/admin/event-types", { method: "POST", body: data, requireAuth: true }),

  updateEventType: (id: string, data: Partial<EventType>) =>
    apiRequest<EventType>(`/scheduling/admin/event-types/${id}`, { method: "PUT", body: data, requireAuth: true }),

  deleteEventType: (id: string) =>
    apiRequest<{ message: string }>(`/scheduling/admin/event-types/${id}`, { method: "DELETE", requireAuth: true }),

  // Admin bookings
  listBookings: () =>
    apiRequest<{ bookings: Booking[] }>("/scheduling/admin/bookings", { requireAuth: true }),

  getBooking: (id: string) =>
    apiRequest<Booking>(`/scheduling/admin/bookings/${id}`, { requireAuth: true }),

  cancelBooking: (id: string) =>
    apiRequest<Booking>(`/scheduling/admin/bookings/${id}/cancel`, { method: "POST", requireAuth: true }),

  updateBookingStatus: (id: string, status: string) =>
    apiRequest<Booking>(`/scheduling/admin/bookings/${id}/status`, { method: "PUT", body: { status }, requireAuth: true }),

  // Public
  getPublicProfile: (username: string) =>
    apiRequest<SchedulingProfile>(`/scheduling/profiles/${username}`),

  getPublicEventTypes: (username: string) =>
    apiRequest<{ eventTypes: EventType[] }>(`/scheduling/profiles/${username}/event-types`),

  getAvailableSlots: (eventTypeId: string, date: string, timezone: string) => {
    const params = new URLSearchParams({ date, tz: timezone });
    return apiRequest<{ slots: string[] }>(`/scheduling/event-types/${eventTypeId}/slots?${params.toString()}`);
  },

  createBooking: (data: Partial<Booking>) =>
    apiRequest<Booking>("/scheduling/bookings", { method: "POST", body: data }),

  // Google OAuth
  getGoogleAuthUrl: () =>
    apiRequest<{ url: string }>("/scheduling/google/auth-url", { requireAuth: true }),

  disconnectGoogle: () =>
    apiRequest<{ success: boolean }>("/scheduling/google/disconnect", { method: "POST", requireAuth: true }),
};

// Referrals API
export const referralsApi = {
  resolve: (code: string, programSlug?: string) =>
    apiRequest<{ valid: boolean; codeType?: string; cpAssociateId?: string; cpAssociateName?: string; referrerUserId?: string; referrerDepth?: number; discount?: number; discountType?: string; discountValue?: number; message?: string }>(
      "/referrals/resolve", { method: "POST", body: { code, programSlug } }
    ),
  applyInApp: (code: string) =>
    apiRequest<{ success: boolean; cpName?: string; alreadyLinked?: boolean; message?: string }>(
      "/referrals/apply-in-app", { method: "POST", body: { code } }
    ),
  getTree: (cpAssociateId: string) =>
    apiRequest<{ nodes: unknown[]; events: unknown[]; summary: unknown }>(
      `/referrals/tree/${cpAssociateId}`
    ),
  getCodes: (cpAssociateId: string) =>
    apiRequest<{ codes: unknown[] }>(
      `/referrals/codes/${cpAssociateId}`
    ),
  createCode: (data: { code: string; cpAssociateId: string; cpAssociateName: string; type?: string; value?: number; applicablePrograms?: string[]; maxUses?: number; expiresAt?: string }) =>
    apiRequest<unknown>("/referrals/codes", { method: "POST", body: data, requireAuth: true }),
};

// Referral Settings API (admin)
export const referralSettingsApi = {
  get: () =>
    apiRequest<{
      mode: "tracking_only" | "discount_on_next_enrollment";
      discountPercentage: number;
      voucherExpiresInDays: number | null;
      cpOverrides: Record<string, {
        mode?: "tracking_only" | "discount_on_next_enrollment";
        discountPercentage?: number;
        voucherExpiresInDays?: number | null;
        enabled?: boolean;
      }>;
      applicablePrograms: string[] | null;
      version: number;
      updatedAt?: unknown;
      updatedBy?: string;
    }>("/referral-settings", { method: "GET", requireAuth: true }),

  update: (settings: {
    mode: "tracking_only" | "discount_on_next_enrollment";
    discountPercentage: number;
    voucherExpiresInDays?: number | null;
    cpOverrides?: Record<string, unknown>;
    applicablePrograms?: string[] | null;
  }) =>
    apiRequest<{ success: boolean; settings: unknown }>(
      "/referral-settings", { method: "PUT", body: settings, requireAuth: true }
    ),

  preview: (params: { cpAssociateId?: string; programSlug?: string }) =>
    apiRequest<{
      mode: "tracking_only" | "discount_on_next_enrollment";
      discountPercentage: number;
      voucherExpiresInDays: number | null;
      source: "global" | "cp_override" | "program_excluded";
    }>("/referral-settings/preview", { method: "POST", body: params, requireAuth: true }),
};

// Donations API
export interface DonationStatus {
  status: "pending" | "succeeded" | "failed";
  amountCents: number;
  mode: "one_time" | "monthly";
  donorName: string | null;
}

export const donationsApi = {
  createCheckoutSession: (data: { amountCents: number; mode: "one_time" | "monthly" }) =>
    apiRequest<{ sessionId: string; url: string }>(
      "/payments/donation/create-checkout-session",
      { method: "POST", body: data }
    ),

  getStatus: (sessionId: string) =>
    apiRequest<DonationStatus>(`/payments/donation/${encodeURIComponent(sessionId)}`),
};

// User Rewards API
export const userRewardsApi = {
  getSummary: () =>
    apiRequest<{
      userId: string;
      availableVoucherCount: number;
      totalEarned: number;
      totalRedeemed: number;
      lastIssuedAt: string | null;
    }>("/user-rewards/summary", { method: "GET", requireAuth: true }),

  listVouchers: (status?: string) =>
    apiRequest<{ vouchers: Array<Record<string, unknown>> }>(
      `/user-rewards/vouchers${status ? `?status=${encodeURIComponent(status)}` : ""}`,
      { method: "GET", requireAuth: true }
    ),

  findApplicable: (programSlug?: string) =>
    apiRequest<{ voucher: { voucherId: string; discountPercentage: number; expiresAt: string | null } | null }>(
      `/user-rewards/find-applicable${programSlug ? `?programSlug=${encodeURIComponent(programSlug)}` : ""}`,
      { method: "GET", requireAuth: true }
    ),
};

// Workshops API
export const workshopsApi = {
  /**
   * Ask the server to sign pasted workshop HTML for the mobile app. At most 10 sections
   * per call. Only staff on the server's signer list get an answer; the server signs what
   * is sent here and stores nothing.
   */
  signSections: (workshopId: string, sections: Array<{ id: string; html: string }>) =>
    apiRequest<{ signatures: Array<{ id: string; signature: WorkshopHtmlSignature }> }>(
      `/workshops/${encodeURIComponent(workshopId)}/sign-sections`,
      { method: "POST", body: { sections }, requireAuth: true }
    ),

  /** `keyId -> public key` (base64 of the 65-byte P-256 point) to check stored signatures with. Public data. */
  getSigningPublicKeys: () =>
    apiRequest<{ keys: Record<string, string> }>("/workshops/signing-public-keys"),
};

// Public lead forms: Cloudflare Turnstile human check (functions/src/api/humanCheck.ts)
export const formsApi = {
  /** 200 = go ahead and save; 400/403/429 = blocked (ApiError carries the status). Saves nothing. */
  verifyHuman: (token: string | null, reason?: string) =>
    apiRequest<{ ok: true }>("/forms/verify-human", { method: "POST", body: { token, reason } }),

  /** Wakes the `api` function before Send. Plain fetch: no auth lookup, no JSON headers, errors ignored. */
  warmUp: (): void => {
    fetch(`${API_BASE_URL}/health`, { method: "GET", cache: "no-store" }).catch(() => undefined);
  },
};

export { ApiError };
