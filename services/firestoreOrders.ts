/**
 * Direct Firestore service for orders
 * This bypasses the API and talks directly to Firestore
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  Timestamp,
  limit,
  runTransaction,
} from "firebase/firestore";
import { db } from "./firebase";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";
import { posEnteredBy } from "./orderEntry";
import type { OrderShipment } from '@/types/shipstation';

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  barcode: string;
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
  total: number;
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
    zip: string;
    country: string;
  };
  trackingNumber?: string;
  trackingUrl?: string;
  cancellationReason?: string;
  staffId?: string;
  staffName?: string;
  notes?: string;
  internalUseReason?: string;
  // ShipStation integration
  shipStationOrderId?: number;
  shipStationOrderKey?: string;
  shipStationStatus?: string;
  shipStationPushedAt?: string;
  shipments: OrderShipment[];
  carrierName?: string;
  editHistory?: OrderEdit[];
  lastEditedAt?: string;
  lastEditedBy?: string;
  couponCode?: string;
  discount?: number;
  /** Automatic sale applied to this order (no coupon code). */
  saleLabel?: string;
  saleRate?: number;
  shippingCost?: number;
  inventoryDeducted?: boolean;
  // Additional payment fields (for partially_paid orders)
  amountPaid?: number;
  balanceDue?: number;
  additionalPaymentUrl?: string;
  additionalPaymentSessionId?: string;
  additionalPaymentRemindersSent?: number;
  unpaidBalanceFlagged?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * True when an order is fulfilled by local pickup / in-store handover rather than shipping.
 * `shippingMethod` is the customer's real choice at checkout; the paymentMethod terms preserve
 * legacy behavior for pay-at-pickup / Zelle orders that predate the shippingMethod field.
 */
export function isPickupOrder(o: { shippingMethod?: string | null; paymentMethod?: string | null }): boolean {
  return o.shippingMethod === "pickup"
    || o.paymentMethod === "cash_on_pickup"
    || o.paymentMethod === "zelle";
}

export interface OrderEditChange {
  type: "added" | "removed" | "quantity_changed";
  productId: string;
  productName: string;
  previousQuantity?: number;
  newQuantity?: number;
}

export interface OrderEdit {
  editId: string;
  editedAt: string;
  editedBy: string;
  editedByName: string;
  reason: string;
  previousTotal: number;
  newTotal: number;
  priceDifference: number;
  changes: OrderEditChange[];
}

export interface CreateOrderData {
  customerId?: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  paymentMethod: "card" | "cash" | "cash_on_pickup" | "zelle";
  paymentStatus: "pending" | "paid" | "failed" | "refunded" | "partially_paid";
  orderType: "online" | "in_person" | "internal_use";
  shippingAddress?: Order["shippingAddress"];
  staffId?: string;
  staffName?: string;
  notes?: string;
  internalUseReason?: string;
  /** Automatic sale stamp (till). `discount` = the winning discount. */
  discount?: number;
  saleId?: string;
  saleLabel?: string;
  saleRate?: number;
  saleDiscount?: number;
}

export interface OrderListParams {
  paymentStatus?: string;
  fulfillmentStatus?: string;
  orderType?: string;
  customerId?: string;
  unpaidBalanceFlaggedOnly?: boolean;
  limit?: number;
}

export interface DashboardStats {
  todayRevenue: number;
  todayOrders: number;
  pendingFulfillment: number;
  lowStockItems: number;
}

const getOrdersCollection = () => getRegionCollections(getActiveRegion()).orders;

// Check if Firestore is available
const isFirestoreAvailable = (): boolean => {
  return db !== null;
};

// Get Firestore orders collection reference
const getOrdersRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - orders will not be available");
    return null;
  }
  return collection(db, getOrdersCollection());
};

// Generate order number
const generateOrderNumber = (): string => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `LL-${timestamp}-${random}`;
};

// Convert Firestore doc to Order
const docToOrder = (doc: any): Order => {
  const data = doc.data();
  return {
    id: doc.id,
    orderNumber: data.orderNumber || "",
    customerId: data.customerId,
    customerEmail: data.customerEmail || "",
    customerName: data.customerName || "",
    customerPhone: data.customerPhone,
    items: data.items || [],
    subtotal: data.subtotal || 0,
    tax: data.tax || 0,
    total: data.total || 0,
    paymentMethod: data.paymentMethod || "cash",
    paymentStatus: data.paymentStatus || "pending",
    stripePaymentId: data.stripePaymentId,
    orderType: data.orderType || "in_person",
    fulfillmentStatus: data.fulfillmentStatus || "pending",
    shippingMethod: data.shippingMethod,
    shippingAddress: data.shippingAddress,
    staffId: data.staffId,
    staffName: data.staffName,
    notes: data.notes,
    internalUseReason: data.internalUseReason,
    shipStationOrderId: data.shipStationOrderId,
    shipStationOrderKey: data.shipStationOrderKey,
    shipStationStatus: data.shipStationStatus,
    shipStationPushedAt: data.shipStationPushedAt,
    shipments: data.shipments || [],
    carrierName: data.carrierName,
    editHistory: (data.editHistory || []).map((edit: any) => ({
      ...edit,
      editedAt: edit.editedAt?.toDate?.()?.toISOString() || edit.editedAt,
    })),
    lastEditedAt: data.lastEditedAt?.toDate?.()?.toISOString() || data.lastEditedAt,
    lastEditedBy: data.lastEditedBy,
    couponCode: data.couponCode,
    discount: data.discount,
    saleLabel: data.saleLabel,
    saleRate: data.saleRate,
    shippingCost: data.shippingCost,
    inventoryDeducted: data.inventoryDeducted,
    amountPaid: data.amountPaid,
    balanceDue: data.balanceDue,
    additionalPaymentUrl: data.additionalPaymentUrl,
    additionalPaymentRemindersSent: data.additionalPaymentRemindersSent,
    unpaidBalanceFlagged: data.unpaidBalanceFlagged === true,
    additionalPaymentSessionId: data.additionalPaymentSessionId,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
  };
};

export const firestoreOrdersApi = {
  // Create new order
  create: async (orderData: CreateOrderData): Promise<Order> => {
    const ordersRef = getOrdersRef();
    if (!ordersRef) {
      throw new Error("Firestore not initialized - cannot create order");
    }

    const now = Timestamp.now();
    const orderNumber = generateOrderNumber();

    const newOrder = {
      ...orderData,
      // One Record B1: who entered a POS order, in the same field website staff orders use.
      ...posEnteredBy(orderData.staffId),
      orderNumber,
      fulfillmentStatus: orderData.orderType === "internal_use" ? "delivered" : "pending",
      createdAt: now,
      updatedAt: now,
    };

    const docRef = await addDoc(ordersRef, newOrder);

    return {
      ...orderData,
      id: docRef.id,
      orderNumber,
      fulfillmentStatus: orderData.orderType === "internal_use" ? "delivered" : "pending",
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };
  },

  // List orders with filters
  list: async (params?: OrderListParams): Promise<{ orders: Order[]; total: number }> => {
    try {
      const ordersRef = getOrdersRef();
      if (!ordersRef) {
        console.warn("Firestore not available - returning empty orders list");
        return { orders: [], total: 0 };
      }

      let q = query(ordersRef, orderBy("createdAt", "desc"));

      if (params?.limit) {
        q = query(q, limit(params.limit));
      }

      const snapshot = await getDocs(q);
      let orders = snapshot.docs.map(docToOrder);

      // Apply filters client-side
      if (params?.paymentStatus) {
        orders = orders.filter((o) => o.paymentStatus === params.paymentStatus);
      }
      if (params?.fulfillmentStatus) {
        orders = orders.filter((o) => o.fulfillmentStatus === params.fulfillmentStatus);
      }
      if (params?.orderType) {
        orders = orders.filter((o) => o.orderType === params.orderType);
      }
      if (params?.customerId) {
        orders = orders.filter((o) => o.customerId === params.customerId);
      }
      if (params?.unpaidBalanceFlaggedOnly) {
        orders = orders.filter((o) => o.unpaidBalanceFlagged === true);
      }

      return { orders, total: orders.length };
    } catch (error) {
      console.error("Error fetching orders:", error);
      return { orders: [], total: 0 };
    }
  },

  // Get single order
  get: async (id: string): Promise<Order> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, getOrdersCollection(), id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) {
      throw new Error("Order not found");
    }
    return docToOrder(snapshot);
  },

  // Update order status
  updateStatus: async (
    id: string,
    status: Order["fulfillmentStatus"],
    trackingNumber?: string
  ): Promise<Order> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, getOrdersCollection(), id);
    const now = Timestamp.now();
    const updateData: Record<string, unknown> = {
      fulfillmentStatus: status,
      updatedAt: now,
    };
    if (trackingNumber) {
      updateData.trackingNumber = trackingNumber;
    }
    await updateDoc(docRef, updateData);
    const updated = await getDoc(docRef);
    return docToOrder(updated);
  },

  // Update payment status
  updatePaymentStatus: async (
    id: string,
    paymentStatus: Order["paymentStatus"],
    stripePaymentId?: string
  ): Promise<Order> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, getOrdersCollection(), id);
    const now = Timestamp.now();
    const updates: any = {
      paymentStatus,
      updatedAt: now,
    };
    if (stripePaymentId) {
      updates.stripePaymentId = stripePaymentId;
    }
    await updateDoc(docRef, updates);
    const updated = await getDoc(docRef);
    return docToOrder(updated);
  },

  // Get dashboard statistics
  getStats: async (): Promise<DashboardStats> => {
    try {
      const ordersRef = getOrdersRef();
      if (!ordersRef) {
        return {
          todayRevenue: 0,
          todayOrders: 0,
          pendingFulfillment: 0,
          lowStockItems: 0,
        };
      }

      // Get today's start timestamp
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayTimestamp = Timestamp.fromDate(today);

      // Get all orders (we'll filter client-side for simplicity)
      const snapshot = await getDocs(ordersRef);
      const orders = snapshot.docs.map(docToOrder);

      // Calculate today's stats
      const todayOrders = orders.filter((o) => {
        const orderDate = new Date(o.createdAt || 0);
        return orderDate >= today && o.paymentStatus === "paid";
      });

      const todayRevenue = todayOrders.reduce((sum, o) => sum + o.total, 0);

      // Count pending fulfillment
      const pendingFulfillment = orders.filter(
        (o) =>
          (o.paymentStatus === "paid" || o.paymentMethod === "cash_on_pickup" || o.paymentMethod === "zelle") &&
          ["pending", "processing"].includes(o.fulfillmentStatus) &&
          o.orderType !== "internal_use"
      ).length;

      return {
        todayRevenue,
        todayOrders: todayOrders.length,
        pendingFulfillment,
        lowStockItems: 0, // Will be populated from inventory service
      };
    } catch (error) {
      console.error("Error getting stats:", error);
      return {
        todayRevenue: 0,
        todayOrders: 0,
        pendingFulfillment: 0,
        lowStockItems: 0,
      };
    }
  },

  // Get recent orders
  getRecent: async (count: number = 5): Promise<Order[]> => {
    try {
      const ordersRef = getOrdersRef();
      if (!ordersRef) return [];

      const q = query(ordersRef, orderBy("createdAt", "desc"), limit(count));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToOrder);
    } catch (error) {
      console.error("Error getting recent orders:", error);
      return [];
    }
  },

  // Search orders
  search: async (searchTerm: string): Promise<Order[]> => {
    try {
      const { orders } = await firestoreOrdersApi.list();
      const term = searchTerm.toLowerCase();
      return orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(term) ||
          o.customerName.toLowerCase().includes(term) ||
          o.customerEmail.toLowerCase().includes(term)
      );
    } catch (error) {
      console.error("Error searching orders:", error);
      return [];
    }
  },
};

export default firestoreOrdersApi;
