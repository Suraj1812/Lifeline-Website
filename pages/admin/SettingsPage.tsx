import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
    Store,
    Bell,
    CreditCard,
    Truck,
    Shield,
    Save,
    Loader,
    CheckCircle,
    AlertCircle,
    MapPin,
    Phone,
    Mail as MailIcon,
    Globe,
    Percent,
    Lock,
    Clock,
    Image,
    ArrowUp,
    ArrowDown,
    Tag,
    FileSignature,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { firestoreProductsApi } from "../../services/firestoreProducts";
import ShippingZoneEditor from "../../components/admin/ShippingZoneEditor";
import NotificationRecipientsEditor from "../../components/admin/settings/NotificationRecipientsEditor";
import SingleImageUpload from "../../components/admin/SingleImageUpload";

const OrderEmailTemplateEditor = React.lazy(() => import("../../components/admin/settings/OrderEmailTemplateEditor"));
const CouponManager = React.lazy(() => import("../../components/admin/settings/CouponManager"));
const ConsentFormsManager = React.lazy(() => import("../../components/admin/settings/ConsentFormsManager"));

interface StoreSettings {
    storeName: string;
    storeTagline: string;
    storeEmail: string;
    storePhone: string;
    storeAddress: string;
    storeCity: string;
    storeState: string;
    storeZip: string;
    storeCountry: string;
    logoUrl: string;
}

interface NotificationSettings {
    emailOnNewOrder: boolean;
    emailOnLowStock: boolean;
    emailOnNewUser: boolean;
    lowStockThreshold: number;
    dailyReportEmail: boolean;
    weeklyReportEmail: boolean;
}

interface PaymentSettings {
    taxEnabled: boolean;
    taxRate: number;
    acceptCash: boolean;
    acceptCard: boolean;
    acceptUPI: boolean;
    currency: string;
    currencySymbol: string;
}

interface ShippingSettings {
    freeShippingEnabled: boolean;
    freeShippingThreshold: number;
    flatRateEnabled: boolean;
    flatRateAmount: number;
    localPickupEnabled: boolean;
    localPickupAddress: string;
}

interface SecuritySettings {
    sessionTimeoutMinutes: number;
    requireStrongPassword: boolean;
    twoFactorEnabled: boolean;
}

type TabType = "store" | "notifications" | "payment" | "shipping" | "orderEmails" | "coupons" | "consentForms" | "security";

const isStagingMode = import.meta.env.VITE_STAGING_MODE === 'true';

const allTabs: { id: TabType; label: string; icon: React.ElementType }[] = [
    { id: "store", label: "Store Info", icon: Store },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "payment", label: "Payment", icon: CreditCard },
    { id: "shipping", label: "Shipping", icon: Truck },
    { id: "orderEmails", label: "Order Emails", icon: MailIcon },
    { id: "coupons", label: "Coupons", icon: Percent },
    { id: "consentForms", label: "Consent forms", icon: FileSignature },
    { id: "security", label: "Security", icon: Shield },
];

const tabs = allTabs;

export default function SettingsPage() {
    const { user, isSuperAdmin } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const validTabs: TabType[] = ["store", "notifications", "payment", "shipping", "orderEmails", "coupons", "consentForms", "security"];
    const tabParam = searchParams.get("tab") as TabType | null;
    const [activeTab, setActiveTabState] = useState<TabType>(tabParam && validTabs.includes(tabParam) ? tabParam : "store");
    const setActiveTab = (tab: TabType) => {
      setActiveTabState(tab);
      setSearchParams({ tab }, { replace: true });
    };
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [success, setSuccess] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Settings state
    const [storeSettings, setStoreSettings] = useState<StoreSettings>({
        storeName: "Lifeline Wellness Institute",
        storeTagline: "Your Partner in Wellness",
        storeEmail: "store@lifelinewellness.com",
        storePhone: "+1 (865) 555-0123",
        storeAddress: "123 Wellness Way",
        storeCity: "Knoxville",
        storeState: "TN",
        storeZip: "37901",
        storeCountry: "United States",
        logoUrl: "/logo.png",
    });

    const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
        emailOnNewOrder: true,
        emailOnLowStock: true,
        emailOnNewUser: false,
        lowStockThreshold: 10,
        dailyReportEmail: false,
        weeklyReportEmail: true,
    });

    const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({
        taxEnabled: true,
        taxRate: 8.25,
        acceptCash: true,
        acceptCard: true,
        acceptUPI: false,
        currency: "USD",
        currencySymbol: "$",
    });

    const [shippingSettings, setShippingSettings] = useState<ShippingSettings>({
        freeShippingEnabled: true,
        freeShippingThreshold: 75, // must match services/storeSettings.ts DEFAULT_SHIPPING
        flatRateEnabled: true,
        flatRateAmount: 5.99,
        localPickupEnabled: true,
        localPickupAddress: "Lifeline Wellness Institute, 123 Wellness Way, Knoxville, TN",
    });

    const [securitySettings, setSecuritySettings] = useState<SecuritySettings>({
        sessionTimeoutMinutes: 60,
        requireStrongPassword: true,
        twoFactorEnabled: false,
    });

    const [categoryOrder, setCategoryOrder] = useState<string[]>([]);
    const [availableCategories, setAvailableCategories] = useState<string[]>([]);

    useEffect(() => {
        loadSettings();
        loadCategories();
    }, []);

    const loadSettings = async () => {
        try {
            setLoading(true);
            const settingsDoc = await getDoc(doc(db, isStagingMode ? "staging_settings" : "settings", "store"));
            if (settingsDoc.exists()) {
                const data = settingsDoc.data();
                if (data.store) setStoreSettings(data.store);
                if (data.notifications) setNotificationSettings(data.notifications);
                if (data.payment) setPaymentSettings(data.payment);
                if (data.shipping) setShippingSettings(data.shipping);
                if (data.security) setSecuritySettings(data.security);
                if (data.categoryOrder) setCategoryOrder(data.categoryOrder);
            }
        } catch (err) {
            console.error("Failed to load settings:", err);
        } finally {
            setLoading(false);
        }
    };

    const loadCategories = async () => {
        try {
            const data = await firestoreProductsApi.getCategories();
            setAvailableCategories(data.categories);
        } catch (err) {
            console.error("Failed to load categories:", err);
        }
    };

    const moveCategoryUp = (index: number) => {
        if (index <= 0) return;
        const newOrder = [...categoryOrder];
        [newOrder[index - 1], newOrder[index]] = [newOrder[index], newOrder[index - 1]];
        setCategoryOrder(newOrder);
    };

    const moveCategoryDown = (index: number) => {
        if (index >= categoryOrder.length - 1) return;
        const newOrder = [...categoryOrder];
        [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
        setCategoryOrder(newOrder);
    };

    const addCategoryToOrder = (cat: string) => {
        if (!categoryOrder.includes(cat)) {
            setCategoryOrder([...categoryOrder, cat]);
        }
    };

    const removeCategoryFromOrder = (cat: string) => {
        setCategoryOrder(categoryOrder.filter((c) => c !== cat));
    };

    const saveSettings = async () => {
        try {
            setSaving(true);
            setError(null);
            setSuccess(null);

            await setDoc(doc(db, isStagingMode ? "staging_settings" : "settings", "store"), {
                store: storeSettings,
                notifications: notificationSettings,
                payment: paymentSettings,
                shipping: shippingSettings,
                security: securitySettings,
                categoryOrder,
                updatedAt: new Date().toISOString(),
                updatedBy: user?.uid,
            });

            setSuccess("Settings saved successfully!");
            setTimeout(() => setSuccess(null), 3000);
        } catch (err: any) {
            console.error("Failed to save settings:", err);
            setError("Failed to save settings. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-16">
                <Loader className="w-8 h-8 text-brand-primary animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
                    <p className="text-gray-500 dark:text-gray-400">Manage your store configuration</p>
                </div>
                <button
                    onClick={saveSettings}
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
                        <>
                            <Save className="w-4 h-4" />
                            Save Changes
                        </>
                    )}
                </button>
            </div>

            {/* Success/Error Messages */}
            {success && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg text-green-600 dark:text-green-400"
                >
                    <CheckCircle className="w-5 h-5" />
                    {success}
                </motion.div>
            )}

            {error && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400"
                >
                    <AlertCircle className="w-5 h-5" />
                    {error}
                </motion.div>
            )}

            {/* Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-2">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all ${
                            activeTab === tab.id
                                ? "bg-brand-primary text-white"
                                : "bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-border"
                        }`}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
                {activeTab === "store" && (
                    <div className="space-y-6">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                            <Store className="w-5 h-5 text-brand-primary" />
                            Store Information
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    Store Name
                                </label>
                                <input
                                    type="text"
                                    value={storeSettings.storeName}
                                    onChange={(e) => setStoreSettings({ ...storeSettings, storeName: e.target.value })}
                                    className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                             focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    Tagline
                                </label>
                                <input
                                    type="text"
                                    value={storeSettings.storeTagline}
                                    onChange={(e) => setStoreSettings({ ...storeSettings, storeTagline: e.target.value })}
                                    className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                             focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    <MailIcon className="w-4 h-4 inline mr-1" />
                                    Email
                                </label>
                                <input
                                    type="email"
                                    value={storeSettings.storeEmail}
                                    onChange={(e) => setStoreSettings({ ...storeSettings, storeEmail: e.target.value })}
                                    className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                             focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    <Phone className="w-4 h-4 inline mr-1" />
                                    Phone
                                </label>
                                <input
                                    type="tel"
                                    value={storeSettings.storePhone}
                                    onChange={(e) => setStoreSettings({ ...storeSettings, storePhone: e.target.value })}
                                    className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                             focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                />
                            </div>
                        </div>

                        <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                            <h3 className="text-md font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                                <Image className="w-4 h-4" />
                                Store Branding
                            </h3>
                            <div>
                                <SingleImageUpload
                                    value={storeSettings.logoUrl || undefined}
                                    onChange={(url) => setStoreSettings({ ...storeSettings, logoUrl: url || "" })}
                                    folder="settings/logo"
                                    label="Store Logo"
                                    placeholder="Upload your store logo"
                                    aspectRatio="auto"
                                />
                            </div>
                        </div>

                        <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                            <h3 className="text-md font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                                <MapPin className="w-4 h-4" />
                                Store Address
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Street Address
                                    </label>
                                    <input
                                        type="text"
                                        value={storeSettings.storeAddress}
                                        onChange={(e) => setStoreSettings({ ...storeSettings, storeAddress: e.target.value })}
                                        className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">City</label>
                                    <input
                                        type="text"
                                        value={storeSettings.storeCity}
                                        onChange={(e) => setStoreSettings({ ...storeSettings, storeCity: e.target.value })}
                                        className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">State</label>
                                    <input
                                        type="text"
                                        value={storeSettings.storeState}
                                        onChange={(e) => setStoreSettings({ ...storeSettings, storeState: e.target.value })}
                                        className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">ZIP Code</label>
                                    <input
                                        type="text"
                                        value={storeSettings.storeZip}
                                        onChange={(e) => setStoreSettings({ ...storeSettings, storeZip: e.target.value })}
                                        className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Country</label>
                                    <input
                                        type="text"
                                        value={storeSettings.storeCountry}
                                        onChange={(e) => setStoreSettings({ ...storeSettings, storeCountry: e.target.value })}
                                        className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                            <h3 className="text-md font-medium text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                                <Tag className="w-4 h-4" />
                                Category Display Order
                            </h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                                Control the order categories appear in the store filter. Categories not added here will appear at the end alphabetically.
                            </p>

                            {/* Ordered categories */}
                            {categoryOrder.length > 0 && (
                                <div className="space-y-1 mb-4">
                                    {categoryOrder.map((cat, idx) => (
                                        <div
                                            key={cat}
                                            className="flex items-center gap-2 px-3 py-2 bg-gray-50 dark:bg-dark-bg rounded-lg"
                                        >
                                            <span className="text-xs text-gray-400 w-5 text-center">{idx + 1}</span>
                                            <span className="flex-1 text-sm text-gray-900 dark:text-white">{cat}</span>
                                            <button
                                                type="button"
                                                onClick={() => moveCategoryUp(idx)}
                                                disabled={idx === 0}
                                                className="p-1 hover:bg-gray-200 dark:hover:bg-dark-bgTertiary rounded disabled:opacity-30 disabled:cursor-not-allowed"
                                            >
                                                <ArrowUp className="w-3.5 h-3.5 text-gray-500" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => moveCategoryDown(idx)}
                                                disabled={idx === categoryOrder.length - 1}
                                                className="p-1 hover:bg-gray-200 dark:hover:bg-dark-bgTertiary rounded disabled:opacity-30 disabled:cursor-not-allowed"
                                            >
                                                <ArrowDown className="w-3.5 h-3.5 text-gray-500" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => removeCategoryFromOrder(cat)}
                                                className="p-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded text-red-500 text-xs font-medium"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Available categories not yet in the order */}
                            {(() => {
                                const unordered = availableCategories.filter((c) => !categoryOrder.includes(c));
                                if (unordered.length === 0) return null;
                                return (
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                                            Click to add to order:
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            {unordered.map((cat) => (
                                                <button
                                                    key={cat}
                                                    type="button"
                                                    onClick={() => addCategoryToOrder(cat)}
                                                    className="px-3 py-1 text-sm bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300
                                                             rounded-full hover:bg-brand-primary hover:text-white transition-colors"
                                                >
                                                    + {cat}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    </div>
                )}

                {activeTab === "notifications" && (
                    <div className="space-y-6">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                            <Bell className="w-5 h-5 text-brand-primary" />
                            Notification Preferences
                        </h2>

                        <div className="space-y-4">
                            <ToggleSetting
                                label="Email on New Order"
                                description="Receive an email notification when a new order is placed"
                                checked={notificationSettings.emailOnNewOrder}
                                onChange={(v) => setNotificationSettings({ ...notificationSettings, emailOnNewOrder: v })}
                            />

                            <ToggleSetting
                                label="Email on Low Stock"
                                description="Receive alerts when products fall below the stock threshold"
                                checked={notificationSettings.emailOnLowStock}
                                onChange={(v) => setNotificationSettings({ ...notificationSettings, emailOnLowStock: v })}
                            />

                            {notificationSettings.emailOnLowStock && (
                                <div className="ml-8">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Low Stock Threshold
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={notificationSettings.lowStockThreshold}
                                        onChange={(e) => setNotificationSettings({ ...notificationSettings, lowStockThreshold: parseInt(e.target.value) || 10 })}
                                        className="w-32 px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>
                            )}

                            <ToggleSetting
                                label="Email on New User Registration"
                                description="Receive an email when a new user creates an account"
                                checked={notificationSettings.emailOnNewUser}
                                onChange={(v) => setNotificationSettings({ ...notificationSettings, emailOnNewUser: v })}
                            />

                            <div className="border-t border-gray-200 dark:border-dark-border pt-4">
                                <h3 className="text-md font-medium text-gray-900 dark:text-white mb-4">Report Emails</h3>

                                <ToggleSetting
                                    label="Daily Sales Report"
                                    description="Receive a daily summary of sales and orders"
                                    checked={notificationSettings.dailyReportEmail}
                                    onChange={(v) => setNotificationSettings({ ...notificationSettings, dailyReportEmail: v })}
                                />

                                <ToggleSetting
                                    label="Weekly Summary Report"
                                    description="Receive a weekly overview of store performance"
                                    checked={notificationSettings.weeklyReportEmail}
                                    onChange={(v) => setNotificationSettings({ ...notificationSettings, weeklyReportEmail: v })}
                                />
                            </div>

                            {/* Notification Recipients Section */}
                            <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                                <NotificationRecipientsEditor />
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === "payment" && (
                    <div className="space-y-6">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                            <CreditCard className="w-5 h-5 text-brand-primary" />
                            Payment Configuration
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    <Globe className="w-4 h-4 inline mr-1" />
                                    Currency
                                </label>
                                <select
                                    value={paymentSettings.currency}
                                    onChange={(e) => {
                                        const currency = e.target.value;
                                        const symbols: Record<string, string> = { USD: "$", EUR: "\u20AC", GBP: "\u00A3", INR: "\u20B9" };
                                        setPaymentSettings({ ...paymentSettings, currency, currencySymbol: symbols[currency] || "$" });
                                    }}
                                    className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                             focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                >
                                    <option value="USD">USD - US Dollar</option>
                                    <option value="EUR">EUR - Euro</option>
                                    <option value="GBP">GBP - British Pound</option>
                                    <option value="INR">INR - Indian Rupee</option>
                                </select>
                            </div>
                        </div>

                        <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                            <h3 className="text-md font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                                <Percent className="w-4 h-4" />
                                Tax Settings
                            </h3>

                            <ToggleSetting
                                label="Enable Tax"
                                description="Apply tax to orders"
                                checked={paymentSettings.taxEnabled}
                                onChange={(v) => setPaymentSettings({ ...paymentSettings, taxEnabled: v })}
                            />

                            {paymentSettings.taxEnabled && (
                                <div className="mt-4">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Tax Rate (%)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="0.01"
                                        value={paymentSettings.taxRate}
                                        onChange={(e) => setPaymentSettings({ ...paymentSettings, taxRate: parseFloat(e.target.value) || 0 })}
                                        className="w-32 px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                            <h3 className="text-md font-medium text-gray-900 dark:text-white mb-4">Payment Methods</h3>

                            <ToggleSetting
                                label="Accept Cash"
                                description="Allow cash payments at POS"
                                checked={paymentSettings.acceptCash}
                                onChange={(v) => setPaymentSettings({ ...paymentSettings, acceptCash: v })}
                            />

                            <ToggleSetting
                                label="Accept Card"
                                description="Allow credit/debit card payments"
                                checked={paymentSettings.acceptCard}
                                onChange={(v) => setPaymentSettings({ ...paymentSettings, acceptCard: v })}
                            />

                            <ToggleSetting
                                label="Accept UPI"
                                description="Allow UPI payments (India)"
                                checked={paymentSettings.acceptUPI}
                                onChange={(v) => setPaymentSettings({ ...paymentSettings, acceptUPI: v })}
                            />
                        </div>
                    </div>
                )}

                {activeTab === "shipping" && (
                    <div className="space-y-6">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                            <Truck className="w-5 h-5 text-brand-primary" />
                            Shipping Options
                        </h2>

                        <div className="space-y-6">
                            <div>
                                <ToggleSetting
                                    label="Free Shipping"
                                    description="Offer free shipping above a certain order value"
                                    checked={shippingSettings.freeShippingEnabled}
                                    onChange={(v) => setShippingSettings({ ...shippingSettings, freeShippingEnabled: v })}
                                />

                                {shippingSettings.freeShippingEnabled && (
                                    <div className="mt-4 ml-8">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Minimum Order for Free Shipping
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <span className="text-gray-500">{paymentSettings.currencySymbol}</span>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={shippingSettings.freeShippingThreshold}
                                                onChange={(e) => setShippingSettings({ ...shippingSettings, freeShippingThreshold: parseFloat(e.target.value) || 0 })}
                                                className="w-32 px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                                <ToggleSetting
                                    label="Flat Rate Shipping"
                                    description="Charge a fixed shipping fee for all orders"
                                    checked={shippingSettings.flatRateEnabled}
                                    onChange={(v) => setShippingSettings({ ...shippingSettings, flatRateEnabled: v })}
                                />

                                {shippingSettings.flatRateEnabled && (
                                    <div className="mt-4 ml-8">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Flat Rate Amount
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <span className="text-gray-500">{paymentSettings.currencySymbol}</span>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={shippingSettings.flatRateAmount}
                                                onChange={(e) => setShippingSettings({ ...shippingSettings, flatRateAmount: parseFloat(e.target.value) || 0 })}
                                                className="w-32 px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                                <ToggleSetting
                                    label="Local Pickup"
                                    description="Allow customers to pick up orders from your store"
                                    checked={shippingSettings.localPickupEnabled}
                                    onChange={(v) => setShippingSettings({ ...shippingSettings, localPickupEnabled: v })}
                                />

                                {shippingSettings.localPickupEnabled && (
                                    <div className="mt-4 ml-8">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Pickup Address
                                        </label>
                                        <textarea
                                            value={shippingSettings.localPickupAddress}
                                            onChange={(e) => setShippingSettings({ ...shippingSettings, localPickupAddress: e.target.value })}
                                            rows={2}
                                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                     bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                                <h3 className="text-md font-semibold text-gray-900 dark:text-white flex items-center gap-2 mb-4">
                                    <MapPin className="w-4 h-4 text-brand-primary" />
                                    Zone-Based Shipping
                                </h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                                    Configure shipping rates by zone based on customer ZIP code distance from your facility.
                                </p>
                                <ShippingZoneEditor />
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === "orderEmails" && (
                    <React.Suspense fallback={<div className="flex justify-center py-8"><Loader className="w-6 h-6 animate-spin text-brand-primary" /></div>}>
                        <OrderEmailTemplateEditor />
                    </React.Suspense>
                )}

                {activeTab === "coupons" && (
                    <React.Suspense fallback={<div className="flex justify-center py-8"><Loader className="w-6 h-6 animate-spin text-brand-primary" /></div>}>
                        <CouponManager />
                    </React.Suspense>
                )}

                {activeTab === "consentForms" && (
                    <React.Suspense fallback={<div className="flex justify-center py-8"><Loader className="w-6 h-6 animate-spin text-brand-primary" /></div>}>
                        <ConsentFormsManager />
                    </React.Suspense>
                )}

                {activeTab === "security" && (
                    <div className="space-y-6">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                            <Shield className="w-5 h-5 text-brand-primary" />
                            Security Settings
                        </h2>

                        {!isSuperAdmin && (
                            <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-amber-700 dark:text-amber-400 flex items-center gap-2">
                                <Lock className="w-5 h-5" />
                                Only Super Admins can modify security settings.
                            </div>
                        )}

                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    <Clock className="w-4 h-4 inline mr-1" />
                                    Session Timeout (minutes)
                                </label>
                                <input
                                    type="number"
                                    min="15"
                                    max="480"
                                    value={securitySettings.sessionTimeoutMinutes}
                                    onChange={(e) => setSecuritySettings({ ...securitySettings, sessionTimeoutMinutes: parseInt(e.target.value) || 60 })}
                                    disabled={!isSuperAdmin}
                                    className="w-32 px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                             focus:outline-none focus:ring-2 focus:ring-brand-primary
                                             disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                    Automatically log out inactive users after this period
                                </p>
                            </div>

                            <div className="border-t border-gray-200 dark:border-dark-border pt-6">
                                <ToggleSetting
                                    label="Require Strong Passwords"
                                    description="Enforce minimum password requirements (8+ chars, mixed case, numbers)"
                                    checked={securitySettings.requireStrongPassword}
                                    onChange={(v) => isSuperAdmin && setSecuritySettings({ ...securitySettings, requireStrongPassword: v })}
                                    disabled={!isSuperAdmin}
                                />

                                <ToggleSetting
                                    label="Two-Factor Authentication"
                                    description="Require 2FA for admin accounts (Coming Soon)"
                                    checked={securitySettings.twoFactorEnabled}
                                    onChange={(v) => {}}
                                    disabled={true}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// Toggle Setting Component
function ToggleSetting({
    label,
    description,
    checked,
    onChange,
    disabled = false,
}: {
    label: string;
    description: string;
    checked: boolean;
    onChange: (value: boolean) => void;
    disabled?: boolean;
}) {
    return (
        <div className={`flex items-center justify-between py-3 ${disabled ? "opacity-50" : ""}`}>
            <div>
                <p className="font-medium text-gray-900 dark:text-white">{label}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">{description}</p>
            </div>
            <button
                type="button"
                onClick={() => !disabled && onChange(!checked)}
                disabled={disabled}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                           ${checked ? "bg-brand-primary" : "bg-gray-200 dark:bg-gray-600"}
                           ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
            >
                <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                               ${checked ? "translate-x-6" : "translate-x-1"}`}
                />
            </button>
        </div>
    );
}
