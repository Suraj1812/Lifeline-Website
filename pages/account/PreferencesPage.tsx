import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
    Bell,
    Shield,
    Save,
    Loader,
    CheckCircle,
    AlertCircle,
    Mail,
    MessageSquare,
    Megaphone,
    Key,
    Smartphone,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../services/firebase";

interface UserPreferences {
    emailNotifications: boolean;
    smsNotifications: boolean;
    marketingEmails: boolean;
    orderUpdates: boolean;
    promotionalAlerts: boolean;
}

type SectionType = "notifications" | "security";

const sections: { id: SectionType; label: string; icon: React.ElementType }[] = [
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "security", label: "Security", icon: Shield },
];

export default function PreferencesPage() {
    const { user, resetPassword } = useAuth();
    const [activeSection, setActiveSection] = useState<SectionType>("notifications");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [success, setSuccess] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Password change state
    const [showPasswordSection, setShowPasswordSection] = useState(false);
    const [passwordResetSent, setPasswordResetSent] = useState(false);

    const [preferences, setPreferences] = useState<UserPreferences>({
        emailNotifications: true,
        smsNotifications: false,
        marketingEmails: false,
        orderUpdates: true,
        promotionalAlerts: false,
    });

    useEffect(() => {
        loadPreferences();
    }, [user]);

    const loadPreferences = async () => {
        if (!user) return;
        try {
            setLoading(true);
            const prefsDoc = await getDoc(doc(db, "user_preferences", user.uid));
            if (prefsDoc.exists()) {
                const data = prefsDoc.data();
                setPreferences({
                    ...preferences,
                    ...data,
                });
            }
        } catch (err) {
            console.error("Failed to load preferences:", err);
        } finally {
            setLoading(false);
        }
    };

    const savePreferences = async () => {
        if (!user) return;
        try {
            setSaving(true);
            setError(null);
            setSuccess(null);

            await setDoc(doc(db, "user_preferences", user.uid), {
                ...preferences,
                updatedAt: new Date().toISOString(),
            });

            setSuccess("Preferences saved successfully!");
            setTimeout(() => setSuccess(null), 3000);
        } catch (err: any) {
            console.error("Failed to save preferences:", err);
            setError("Failed to save preferences. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    const handlePasswordReset = async () => {
        if (!user?.email) {
            setError("No email associated with this account. Please update your profile first.");
            return;
        }

        try {
            setSaving(true);
            await resetPassword(user.email);
            setPasswordResetSent(true);
            setSuccess("Password reset email sent! Check your inbox.");
            setTimeout(() => setSuccess(null), 5000);
        } catch (err: any) {
            setError("Failed to send password reset email. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-8 shadow-sm">
                <div className="flex items-center justify-center py-12">
                    <Loader className="w-8 h-8 text-brand-primary animate-spin" />
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">Preferences</h1>
                        <p className="text-brand-textLight dark:text-dark-textLight">Customize your experience</p>
                    </div>
                    <button
                        onClick={savePreferences}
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
            </div>

            {/* Success/Error Messages */}
            {success && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-4 bg-green-50 dark:bg-green-900/20 rounded-xl text-green-600 dark:text-green-400"
                >
                    <CheckCircle className="w-5 h-5" />
                    {success}
                </motion.div>
            )}

            {error && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-600 dark:text-red-400"
                >
                    <AlertCircle className="w-5 h-5" />
                    {error}
                </motion.div>
            )}

            {/* Section Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-2">
                {sections.map((section) => (
                    <button
                        key={section.id}
                        onClick={() => setActiveSection(section.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all ${
                            activeSection === section.id
                                ? "bg-brand-primary text-white"
                                : "bg-gray-100 dark:bg-dark-bgTertiary text-brand-textLight dark:text-dark-textLight hover:bg-gray-200 dark:hover:bg-dark-border"
                        }`}
                    >
                        <section.icon className="w-4 h-4" />
                        {section.label}
                    </button>
                ))}
            </div>

            {/* Section Content */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
                {activeSection === "notifications" && (
                    <div className="space-y-6">
                        <h2 className="text-lg font-semibold text-brand-text dark:text-dark-text flex items-center gap-2">
                            <Bell className="w-5 h-5 text-brand-primary" />
                            Notification Preferences
                        </h2>

                        <div className="space-y-1">
                            <ToggleSetting
                                icon={Mail}
                                label="Email Notifications"
                                description="Receive order updates and important alerts via email"
                                checked={preferences.emailNotifications}
                                onChange={(v) => setPreferences({ ...preferences, emailNotifications: v })}
                            />

                            <ToggleSetting
                                icon={MessageSquare}
                                label="SMS Notifications"
                                description="Get text messages for delivery updates"
                                checked={preferences.smsNotifications}
                                onChange={(v) => setPreferences({ ...preferences, smsNotifications: v })}
                            />
                        </div>

                        <div className="border-t border-gray-100 dark:border-dark-border pt-6">
                            <h3 className="text-md font-medium text-brand-text dark:text-dark-text mb-4">
                                Marketing Preferences
                            </h3>

                            <ToggleSetting
                                icon={Megaphone}
                                label="Marketing Emails"
                                description="Receive newsletters and special offers"
                                checked={preferences.marketingEmails}
                                onChange={(v) => setPreferences({ ...preferences, marketingEmails: v })}
                            />

                            <ToggleSetting
                                icon={Bell}
                                label="Promotional Alerts"
                                description="Get notified about sales and discounts"
                                checked={preferences.promotionalAlerts}
                                onChange={(v) => setPreferences({ ...preferences, promotionalAlerts: v })}
                            />
                        </div>

                        <div className="border-t border-gray-100 dark:border-dark-border pt-6">
                            <h3 className="text-md font-medium text-brand-text dark:text-dark-text mb-4">
                                Order Updates
                            </h3>

                            <ToggleSetting
                                icon={CheckCircle}
                                label="Order Status Updates"
                                description="Get notified when your order status changes"
                                checked={preferences.orderUpdates}
                                onChange={(v) => setPreferences({ ...preferences, orderUpdates: v })}
                            />
                        </div>
                    </div>
                )}

                {activeSection === "security" && (
                    <div className="space-y-6">
                        <h2 className="text-lg font-semibold text-brand-text dark:text-dark-text flex items-center gap-2">
                            <Shield className="w-5 h-5 text-brand-primary" />
                            Security Settings
                        </h2>

                        {/* Password Section */}
                        <div className="p-4 border border-gray-200 dark:border-dark-border rounded-xl">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-brand-primary/10 rounded-lg flex items-center justify-center">
                                        <Key className="w-5 h-5 text-brand-primary" />
                                    </div>
                                    <div>
                                        <p className="font-medium text-brand-text dark:text-dark-text">Password</p>
                                        <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                            {user?.email ? "Change your password via email" : "Set up a password for your account"}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={handlePasswordReset}
                                    disabled={saving || passwordResetSent || !user?.email}
                                    className="px-4 py-2 text-brand-primary border border-brand-primary rounded-lg
                                             hover:bg-brand-primary/10 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {passwordResetSent ? "Email Sent" : "Reset Password"}
                                </button>
                            </div>
                        </div>

                        {/* Connected Accounts */}
                        <div className="border-t border-gray-100 dark:border-dark-border pt-6">
                            <h3 className="text-md font-medium text-brand-text dark:text-dark-text mb-4">
                                Connected Accounts
                            </h3>

                            <div className="space-y-3">
                                {user?.email && (
                                    <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bg rounded-xl">
                                        <div className="flex items-center gap-3">
                                            <Mail className="w-5 h-5 text-gray-500" />
                                            <div>
                                                <p className="font-medium text-brand-text dark:text-dark-text">Email</p>
                                                <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                                    {user.email}
                                                </p>
                                            </div>
                                        </div>
                                        <span className="text-green-600 dark:text-green-400 text-sm flex items-center gap-1">
                                            <CheckCircle className="w-4 h-4" />
                                            Connected
                                        </span>
                                    </div>
                                )}

                                {user?.phoneNumber && (
                                    <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bg rounded-xl">
                                        <div className="flex items-center gap-3">
                                            <Smartphone className="w-5 h-5 text-gray-500" />
                                            <div>
                                                <p className="font-medium text-brand-text dark:text-dark-text">Phone</p>
                                                <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                                    {user.phoneNumber}
                                                </p>
                                            </div>
                                        </div>
                                        <span className="text-green-600 dark:text-green-400 text-sm flex items-center gap-1">
                                            <CheckCircle className="w-4 h-4" />
                                            Connected
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Login History Placeholder */}
                        <div className="border-t border-gray-100 dark:border-dark-border pt-6">
                            <h3 className="text-md font-medium text-brand-text dark:text-dark-text mb-4">
                                Recent Login Activity
                            </h3>
                            <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                Your account was last accessed from this device. If you notice any suspicious activity,
                                please change your password immediately.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// Toggle Setting Component
function ToggleSetting({
    icon: Icon,
    label,
    description,
    checked,
    onChange,
}: {
    icon: React.ElementType;
    label: string;
    description: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}) {
    return (
        <div className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-100 dark:bg-dark-bg rounded-lg flex items-center justify-center">
                    <Icon className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                </div>
                <div>
                    <p className="font-medium text-brand-text dark:text-dark-text">{label}</p>
                    <p className="text-sm text-brand-textLight dark:text-dark-textLight">{description}</p>
                </div>
            </div>
            <button
                type="button"
                onClick={() => onChange(!checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                           ${checked ? "bg-brand-primary" : "bg-gray-200 dark:bg-gray-600"}`}
            >
                <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                               ${checked ? "translate-x-6" : "translate-x-1"}`}
                />
            </button>
        </div>
    );
}
