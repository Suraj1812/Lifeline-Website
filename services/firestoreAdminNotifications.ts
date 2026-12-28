/**
 * Admin Notifications Firestore Service
 * Manages in-app notifications for admin users (notification bell dropdown)
 */
import {
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";

// Notification types
export type AdminNotificationType =
  | 'order-created'
  | 'enrollment-created'
  | 'enrollment-kit-blocked'
  | 'program-batches-low'
  | 'low-stock'
  | 'checkout-abandoned'
  | 'subscription-issue'
  | 'new-user-signup';

export interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
  metadata?: Record<string, any>;
}

const COLLECTION_NAME = "admin_notifications";

/**
 * Create a new admin notification
 */
export async function createAdminNotification(data: {
  type: AdminNotificationType;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, any>;
}): Promise<string | null> {
  if (!isFirebaseConfigured || !db) return null;

  try {
    const collectionRef = collection(db, COLLECTION_NAME);
    const docRef = await addDoc(collectionRef, {
      ...data,
      read: false,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Error creating admin notification:", error);
    return null;
  }
}

/**
 * Get recent notifications
 */
export async function listRecentNotifications(count: number = 20): Promise<AdminNotification[]> {
  if (!isFirebaseConfigured || !db) return [];

  try {
    const collectionRef = collection(db, COLLECTION_NAME);
    const q = query(collectionRef, orderBy("createdAt", "desc"), limit(count));
    const snapshot = await getDocs(q);

    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        type: data.type,
        title: data.title,
        message: data.message,
        link: data.link,
        read: data.read || false,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
        metadata: data.metadata,
      };
    });
  } catch (error) {
    console.error("Error listing admin notifications:", error);
    return [];
  }
}

/**
 * Get unread notification count
 */
export async function getUnreadCount(): Promise<number> {
  if (!isFirebaseConfigured || !db) return 0;

  try {
    const collectionRef = collection(db, COLLECTION_NAME);
    const q = query(collectionRef, where("read", "==", false));
    const snapshot = await getDocs(q);
    return snapshot.size;
  } catch (error) {
    console.error("Error getting unread count:", error);
    return 0;
  }
}

/**
 * Mark a notification as read
 */
export async function markAsRead(id: string): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;

  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, { read: true });
    return true;
  } catch (error) {
    console.error("Error marking notification as read:", error);
    return false;
  }
}

/**
 * Mark all notifications as read
 */
export async function markAllAsRead(): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;

  try {
    const collectionRef = collection(db, COLLECTION_NAME);
    const q = query(collectionRef, where("read", "==", false));
    const snapshot = await getDocs(q);

    const promises = snapshot.docs.map((docSnap) =>
      updateDoc(docSnap.ref, { read: true })
    );
    await Promise.all(promises);
    return true;
  } catch (error) {
    console.error("Error marking all as read:", error);
    return false;
  }
}

/**
 * Delete a notification
 */
export async function deleteNotification(id: string): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;

  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await deleteDoc(docRef);
    return true;
  } catch (error) {
    console.error("Error deleting notification:", error);
    return false;
  }
}

/**
 * Delete old notifications (older than days specified)
 */
export async function deleteOldNotifications(daysOld: number = 30): Promise<number> {
  if (!isFirebaseConfigured || !db) return 0;

  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    const cutoffTimestamp = Timestamp.fromDate(cutoffDate);

    const collectionRef = collection(db, COLLECTION_NAME);
    const q = query(collectionRef, where("createdAt", "<", cutoffTimestamp));
    const snapshot = await getDocs(q);

    const promises = snapshot.docs.map((docSnap) => deleteDoc(docSnap.ref));
    await Promise.all(promises);
    return snapshot.size;
  } catch (error) {
    console.error("Error deleting old notifications:", error);
    return 0;
  }
}

/**
 * Subscribe to unread count changes (real-time listener)
 */
export function subscribeToUnreadCount(callback: (count: number) => void): () => void {
  if (!isFirebaseConfigured || !db) {
    callback(0);
    return () => {};
  }

  const collectionRef = collection(db, COLLECTION_NAME);
  const q = query(collectionRef, where("read", "==", false));

  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.size);
    },
    (error) => {
      console.error("Error subscribing to unread count:", error);
      callback(0);
    }
  );
}

/**
 * Subscribe to recent notifications (real-time listener)
 */
export function subscribeToRecentNotifications(
  count: number,
  callback: (notifications: AdminNotification[]) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }

  const collectionRef = collection(db, COLLECTION_NAME);
  const q = query(collectionRef, orderBy("createdAt", "desc"), limit(count));

  return onSnapshot(
    q,
    (snapshot) => {
      const notifications = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          type: data.type as AdminNotificationType,
          title: data.title,
          message: data.message,
          link: data.link,
          read: data.read || false,
          createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          metadata: data.metadata,
        };
      });
      callback(notifications);
    },
    (error) => {
      console.error("Error subscribing to notifications:", error);
      callback([]);
    }
  );
}

/**
 * Get icon name for notification type
 */
export function getNotificationIcon(type: AdminNotificationType): string {
  switch (type) {
    case 'order-created':
      return 'ShoppingCart';
    case 'enrollment-created':
      return 'GraduationCap';
    case 'low-stock':
      return 'Package';
    case 'checkout-abandoned':
      return 'ShoppingCart';
    case 'subscription-issue':
      return 'CreditCard';
    case 'new-user-signup':
      return 'UserPlus';
    default:
      return 'Bell';
  }
}

/**
 * Get color class for notification type
 */
export function getNotificationColor(type: AdminNotificationType): string {
  switch (type) {
    case 'order-created':
      return 'text-green-500';
    case 'enrollment-created':
      return 'text-blue-500';
    case 'low-stock':
      return 'text-amber-500';
    case 'checkout-abandoned':
      return 'text-red-500';
    case 'subscription-issue':
      return 'text-orange-500';
    case 'new-user-signup':
      return 'text-purple-500';
    default:
      return 'text-gray-500';
  }
}
