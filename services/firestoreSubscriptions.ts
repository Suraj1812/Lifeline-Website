/**
 * Firestore service for product subscriptions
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
} from "firebase/firestore";
import { db } from "./firebase";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

export type SubscriptionInterval = "weekly" | "biweekly" | "monthly";
export type SubscriptionStatus = "active" | "paused" | "cancelled" | "past_due";

export interface Subscription {
  id: string;
  customerId: string;
  customerEmail: string;
  stripeSubscriptionId: string;
  stripeCustomerId: string;
  stripePriceId: string;
  productId: string;
  variantId?: string;
  productName: string;
  productImage?: string;
  interval: SubscriptionInterval;
  quantity: number;
  pricePerUnit: number;
  status: SubscriptionStatus;
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  nextDeliveryDate?: string;
  lastOrderId?: string;
  createdAt: string;
  updatedAt: string;
}

const getSubscriptionsCollection = () => getRegionCollections(getActiveRegion()).subscriptions;

const isFirestoreAvailable = (): boolean => {
  return db !== null && db !== undefined;
};

export const firestoreSubscriptionsApi = {
  async getByCustomer(customerId: string): Promise<Subscription[]> {
    if (!isFirestoreAvailable()) return [];
    try {
      const q = query(
        collection(db!, getSubscriptionsCollection()),
        where("customerId", "==", customerId),
        orderBy("createdAt", "desc")
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Subscription));
    } catch (err) {
      console.error("Error fetching subscriptions:", err);
      return [];
    }
  },

  async getById(subscriptionId: string): Promise<Subscription | null> {
    if (!isFirestoreAvailable()) return null;
    try {
      const docRef = doc(db!, getSubscriptionsCollection(), subscriptionId);
      const snap = await getDoc(docRef);
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as Subscription;
    } catch (err) {
      console.error("Error fetching subscription:", err);
      return null;
    }
  },

  async getActiveByProduct(customerId: string, productId: string, variantId?: string): Promise<Subscription | null> {
    if (!isFirestoreAvailable()) return null;
    try {
      const constraints = [
        where("customerId", "==", customerId),
        where("productId", "==", productId),
        where("status", "in", ["active", "paused"]),
      ];
      if (variantId) {
        constraints.push(where("variantId", "==", variantId));
      }
      const q = query(collection(db!, getSubscriptionsCollection()), ...constraints);
      const snapshot = await getDocs(q);
      if (snapshot.empty) return null;
      return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Subscription;
    } catch (err) {
      console.error("Error checking existing subscription:", err);
      return null;
    }
  },
};
