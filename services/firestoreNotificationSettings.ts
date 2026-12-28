/**
 * Notification Settings Firestore Service
 * Manages staff notification recipients and enabled status per notification type
 */
import { doc, getDoc, setDoc, onSnapshot, collection, getDocs, query, where } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";

// Notification types
export type NotificationType =
  | 'order-created'
  | 'enrollment-created'
  | 'program-batches-low'
  | 'low-stock'
  | 'checkout-abandoned'
  | 'subscription-issue'
  | 'new-user-signup'
  | 'lead-program-inquiry'
  | 'lead-callback-request'
  | 'lead-health-inquiry';

export const NOTIFICATION_TYPES: { id: NotificationType; label: string; description: string; icon: string }[] = [
  { id: 'order-created', label: 'New Order', description: 'When a new order is placed', icon: 'ShoppingCart' },
  { id: 'enrollment-created', label: 'New Enrollment', description: 'When someone enrolls in a program', icon: 'GraduationCap' },
  { id: 'program-batches-low', label: 'Detox Batches Running Low', description: 'Weekly, when few Detox batches are left open for enrollment. With no recipients here, it goes to the New Enrollment recipients', icon: 'Calendar' },
  { id: 'low-stock', label: 'Low Stock Alert', description: 'When product stock falls below threshold', icon: 'Package' },
  { id: 'checkout-abandoned', label: 'Abandoned Checkout', description: 'When a checkout session expires', icon: 'ShoppingCart' },
  { id: 'subscription-issue', label: 'Subscription Issue', description: 'Failed renewals or cancellations', icon: 'CreditCard' },
  { id: 'new-user-signup', label: 'New User Signup', description: 'When a new account is created', icon: 'UserPlus' },
  { id: 'lead-program-inquiry', label: 'Program Inquiry', description: 'When someone inquires about a program', icon: 'BookOpen' },
  { id: 'lead-callback-request', label: 'Callback Request', description: 'When someone requests a callback', icon: 'Phone' },
  { id: 'lead-health-inquiry', label: 'Health Condition Inquiry', description: 'When someone inquires about a health condition', icon: 'Heart' },
];

// Settings schema
export interface NotificationSettings {
  recipients: Record<NotificationType, string[]>;
  enabled: Record<NotificationType, boolean>;
  updatedAt?: string;
  updatedBy?: string;
}

// Default settings structure
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  recipients: {
    'order-created': [],
    'enrollment-created': [],
    'program-batches-low': [],
    'low-stock': [],
    'checkout-abandoned': [],
    'subscription-issue': [],
    'new-user-signup': [],
    'lead-program-inquiry': [],
    'lead-callback-request': [],
    'lead-health-inquiry': [],
  },
  enabled: {
    'order-created': true,
    'enrollment-created': true,
    'program-batches-low': true,
    'low-stock': true,
    'checkout-abandoned': true,
    'subscription-issue': true,
    'new-user-signup': false,
    'lead-program-inquiry': true,
    'lead-callback-request': true,
    'lead-health-inquiry': true,
  },
};

const SETTINGS_DOC_PATH = import.meta.env.VITE_STAGING_MODE === 'true'
  ? "staging_settings/notifications"
  : "settings/notifications";

/**
 * Get notification settings from Firestore
 * If document doesn't exist, returns default settings with superadmins as recipients
 */
export async function getNotificationSettings(): Promise<NotificationSettings> {
  if (!isFirebaseConfigured || !db) return DEFAULT_NOTIFICATION_SETTINGS;

  try {
    const docRef = doc(db, SETTINGS_DOC_PATH);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        recipients: {
          ...DEFAULT_NOTIFICATION_SETTINGS.recipients,
          ...(data.recipients || {}),
        },
        enabled: {
          ...DEFAULT_NOTIFICATION_SETTINGS.enabled,
          ...(data.enabled || {}),
        },
        updatedAt: data.updatedAt,
        updatedBy: data.updatedBy,
      };
    }

    // Document doesn't exist - create with defaults and superadmins
    const superadminEmails = await getSuperadminEmails();
    const settingsWithSuperadmins = createDefaultSettingsWithRecipients(superadminEmails);
    await setDoc(docRef, {
      ...settingsWithSuperadmins,
      updatedAt: new Date().toISOString(),
      updatedBy: 'system',
    });

    return settingsWithSuperadmins;
  } catch (error) {
    console.error("Error getting notification settings:", error);
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
}

/**
 * Save notification settings to Firestore
 */
export async function saveNotificationSettings(
  settings: NotificationSettings,
  updatedBy: string
): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;

  try {
    const docRef = doc(db, SETTINGS_DOC_PATH);
    await setDoc(docRef, {
      recipients: settings.recipients,
      enabled: settings.enabled,
      updatedAt: new Date().toISOString(),
      updatedBy,
    });
    return true;
  } catch (error) {
    console.error("Error saving notification settings:", error);
    return false;
  }
}

/**
 * Update enabled status for a single notification type
 */
export async function updateNotificationEnabled(
  type: NotificationType,
  enabled: boolean,
  updatedBy: string
): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;

  try {
    const current = await getNotificationSettings();
    current.enabled[type] = enabled;
    return await saveNotificationSettings(current, updatedBy);
  } catch (error) {
    console.error("Error updating notification enabled:", error);
    return false;
  }
}

/**
 * Update recipients for a single notification type
 */
export async function updateNotificationRecipients(
  type: NotificationType,
  recipients: string[],
  updatedBy: string
): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;

  try {
    const current = await getNotificationSettings();
    current.recipients[type] = recipients;
    return await saveNotificationSettings(current, updatedBy);
  } catch (error) {
    console.error("Error updating notification recipients:", error);
    return false;
  }
}

/**
 * Subscribe to notification settings changes
 */
export function subscribeToNotificationSettings(
  callback: (settings: NotificationSettings) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    callback(DEFAULT_NOTIFICATION_SETTINGS);
    return () => {};
  }

  const docRef = doc(db, SETTINGS_DOC_PATH);
  return onSnapshot(
    docRef,
    async (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        callback({
          recipients: {
            ...DEFAULT_NOTIFICATION_SETTINGS.recipients,
            ...(data.recipients || {}),
          },
          enabled: {
            ...DEFAULT_NOTIFICATION_SETTINGS.enabled,
            ...(data.enabled || {}),
          },
          updatedAt: data.updatedAt,
          updatedBy: data.updatedBy,
        });
      } else {
        // Create default settings
        const superadminEmails = await getSuperadminEmails();
        const settings = createDefaultSettingsWithRecipients(superadminEmails);
        callback(settings);
      }
    },
    (error) => {
      console.error("Error subscribing to notification settings:", error);
      callback(DEFAULT_NOTIFICATION_SETTINGS);
    }
  );
}

/**
 * Get all superadmin emails from lifeline_website_admins collection
 */
async function getSuperadminEmails(): Promise<string[]> {
  if (!isFirebaseConfigured || !db) return [];

  try {
    const adminsRef = collection(db, "lifeline_website_admins");
    const snapshot = await getDocs(adminsRef);

    const superadminEmails: string[] = [];
    snapshot.docs.forEach((docSnap) => {
      const data = docSnap.data();
      const roles = data.roles || [];
      if (roles.includes('superadmin') && data.email) {
        superadminEmails.push(data.email);
      }
    });

    return superadminEmails;
  } catch (error) {
    console.error("Error getting superadmin emails:", error);
    return [];
  }
}

/**
 * Create default settings with provided recipient emails for all notification types
 */
function createDefaultSettingsWithRecipients(emails: string[]): NotificationSettings {
  return {
    recipients: {
      'order-created': [...emails],
      'enrollment-created': [...emails],
      'program-batches-low': [...emails],
      'low-stock': [...emails],
      'checkout-abandoned': [...emails],
      'subscription-issue': [...emails],
      'new-user-signup': [...emails],
      'lead-program-inquiry': [...emails],
      'lead-callback-request': [...emails],
      'lead-health-inquiry': [...emails],
    },
    enabled: { ...DEFAULT_NOTIFICATION_SETTINGS.enabled },
  };
}

/**
 * Get recipients for a specific notification type
 * Returns empty array if notifications are disabled for that type
 */
export async function getRecipientsForNotificationType(type: NotificationType): Promise<string[]> {
  const settings = await getNotificationSettings();

  if (!settings.enabled[type]) {
    return [];
  }

  return settings.recipients[type] || [];
}
