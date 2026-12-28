import React, { useState, useEffect } from "react";
import {
  Bell,
  Plus,
  X,
  Mail,
  ShoppingCart,
  GraduationCap,
  Package,
  CreditCard,
  UserPlus,
  Loader,
  CheckCircle,
  AlertCircle,
  BookOpen,
  Phone,
  Heart,
  Calendar,
} from "lucide-react";
import {
  NotificationType,
  NotificationSettings,
  NOTIFICATION_TYPES,
  getNotificationSettings,
  saveNotificationSettings,
} from "@/services/firestoreNotificationSettings";
import { getAllWebsiteAdmins, WebsiteAdmin } from "@/services/firestoreWebsiteAdmins";
import { useAuth } from "@/contexts/AuthContext";

// Icon map for notification types
const iconMap: Record<NotificationType, React.ElementType> = {
  'order-created': ShoppingCart,
  'enrollment-created': GraduationCap,
  'program-batches-low': Calendar,
  'low-stock': Package,
  'checkout-abandoned': ShoppingCart,
  'subscription-issue': CreditCard,
  'new-user-signup': UserPlus,
  'lead-program-inquiry': BookOpen,
  'lead-callback-request': Phone,
  'lead-health-inquiry': Heart,
};

export default function NotificationRecipientsEditor() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [admins, setAdmins] = useState<WebsiteAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customEmail, setCustomEmail] = useState<Record<NotificationType, string>>({
    'order-created': '',
    'enrollment-created': '',
    'program-batches-low': '',
    'low-stock': '',
    'checkout-abandoned': '',
    'subscription-issue': '',
    'new-user-signup': '',
    'lead-program-inquiry': '',
    'lead-callback-request': '',
    'lead-health-inquiry': '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [settingsData, adminsData] = await Promise.all([
        getNotificationSettings(),
        getAllWebsiteAdmins(),
      ]);
      setSettings(settingsData);
      setAdmins(adminsData.filter(a => a.email && a.roles.length > 0));
    } catch (err) {
      console.error("Error loading notification settings:", err);
      setError("Failed to load notification settings");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleEnabled = (type: NotificationType) => {
    if (!settings) return;
    setSettings({
      ...settings,
      enabled: {
        ...settings.enabled,
        [type]: !settings.enabled[type],
      },
    });
  };

  const handleAddRecipient = (type: NotificationType, email: string) => {
    if (!settings || !email) return;

    const currentRecipients = settings.recipients[type] || [];
    if (currentRecipients.includes(email)) return;

    setSettings({
      ...settings,
      recipients: {
        ...settings.recipients,
        [type]: [...currentRecipients, email],
      },
    });
  };

  const handleRemoveRecipient = (type: NotificationType, email: string) => {
    if (!settings) return;

    setSettings({
      ...settings,
      recipients: {
        ...settings.recipients,
        [type]: (settings.recipients[type] || []).filter(e => e !== email),
      },
    });
  };

  const handleAddCustomEmail = (type: NotificationType) => {
    const email = customEmail[type].trim().toLowerCase();
    if (!email) return;

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError("Please enter a valid email address");
      return;
    }

    handleAddRecipient(type, email);
    setCustomEmail({ ...customEmail, [type]: '' });
  };

  const handleSave = async () => {
    if (!settings || !user) return;

    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const saved = await saveNotificationSettings(settings, user.uid);
      if (saved) {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      } else {
        setError("Failed to save settings");
      }
    } catch (err) {
      console.error("Error saving notification settings:", err);
      setError("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader className="w-6 h-6 text-brand-primary animate-spin" />
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="p-4 text-red-500">
        Failed to load notification settings
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Mail className="w-5 h-5 text-brand-primary" />
            Notification Recipients
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Configure who receives email notifications for each event type
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg
                   hover:bg-opacity-90 disabled:opacity-50 transition-all"
        >
          {saving ? (
            <>
              <Loader className="w-4 h-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Changes"
          )}
        </button>
      </div>

      {/* Success/Error Messages */}
      {success && (
        <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg text-green-600 dark:text-green-400 text-sm">
          <CheckCircle className="w-4 h-4" />
          Settings saved successfully
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      {/* Notification Types */}
      <div className="space-y-4">
        {NOTIFICATION_TYPES.map((notifType) => {
          const Icon = iconMap[notifType.id] || Bell;
          const isEnabled = settings.enabled[notifType.id];
          const recipients = settings.recipients[notifType.id] || [];

          return (
            <div
              key={notifType.id}
              className={`p-4 rounded-lg border transition-colors ${
                isEnabled
                  ? 'border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary'
                  : 'border-gray-100 dark:border-dark-border/50 bg-gray-50 dark:bg-dark-bg opacity-60'
              }`}
            >
              {/* Header Row */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-brand-primary/10 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-brand-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{notifType.label}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{notifType.description}</p>
                  </div>
                </div>

                {/* Toggle */}
                <button
                  onClick={() => handleToggleEnabled(notifType.id)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                             ${isEnabled ? "bg-brand-primary" : "bg-gray-200 dark:bg-gray-600"}`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                               ${isEnabled ? "translate-x-6" : "translate-x-1"}`}
                  />
                </button>
              </div>

              {/* Recipients */}
              {isEnabled && (
                <div className="mt-3 space-y-2">
                  {/* Current Recipients */}
                  <div className="flex flex-wrap gap-2">
                    {recipients.map((email) => (
                      <span
                        key={email}
                        className="inline-flex items-center gap-1 px-2 py-1 text-sm bg-gray-100
                                 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-full"
                      >
                        <Mail className="w-3 h-3" />
                        {email}
                        <button
                          onClick={() => handleRemoveRecipient(notifType.id, email)}
                          className="ml-1 text-gray-400 hover:text-red-500 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    {recipients.length === 0 && (
                      <span className="text-sm text-gray-400 dark:text-gray-500 italic">
                        No recipients configured (will use superadmins by default)
                      </span>
                    )}
                  </div>

                  {/* Add Recipient */}
                  <div className="flex items-center gap-2 mt-2">
                    {/* Admin dropdown */}
                    <select
                      onChange={(e) => {
                        if (e.target.value) {
                          handleAddRecipient(notifType.id, e.target.value);
                          e.target.value = '';
                        }
                      }}
                      className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-dark-border
                               bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                               focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    >
                      <option value="">Add admin...</option>
                      {admins
                        .filter(a => !recipients.includes(a.email))
                        .map((admin) => (
                          <option key={admin.uid} value={admin.email}>
                            {admin.email}
                          </option>
                        ))}
                    </select>

                    {/* Custom email input */}
                    <div className="flex items-center gap-1">
                      <input
                        type="email"
                        placeholder="Custom email"
                        value={customEmail[notifType.id]}
                        onChange={(e) => setCustomEmail({ ...customEmail, [notifType.id]: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomEmail(notifType.id);
                          }
                        }}
                        className="w-40 px-3 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-dark-border
                                 bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                      <button
                        onClick={() => handleAddCustomEmail(notifType.id)}
                        disabled={!customEmail[notifType.id]}
                        className="p-1.5 text-brand-primary hover:bg-brand-primary/10 rounded-lg
                                 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
