import React, { useState } from "react";
import { motion } from "framer-motion";
import { CreditCard, Plus, Lock, AlertCircle, ShieldCheck } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";

export default function PaymentMethodsPage() {
    const { user } = useAuth();
    const [showAddCard, setShowAddCard] = useState(false);

    // This is a placeholder - actual payment method storage would use Stripe or similar
    const savedCards: any[] = [];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/20 rounded-xl flex items-center justify-center">
                            <CreditCard className="w-6 h-6 text-purple-500" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">Payment Methods</h1>
                            <p className="text-brand-textLight dark:text-dark-textLight">
                                Manage your saved payment methods
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Security Notice */}
            <div className="flex items-start gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-700 dark:text-blue-300">
                <ShieldCheck className="w-5 h-5 mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                    <p className="font-medium">Secure Payment Processing</p>
                    <p className="text-blue-600 dark:text-blue-400">
                        Your payment information is encrypted and securely stored. We never store your full card details.
                    </p>
                </div>
            </div>

            {/* Cards List */}
            {savedCards.length === 0 ? (
                <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-12 shadow-sm text-center">
                    <div className="w-20 h-20 bg-gray-100 dark:bg-dark-bg rounded-full flex items-center justify-center mx-auto mb-4">
                        <CreditCard className="w-10 h-10 text-gray-400 dark:text-gray-500" />
                    </div>
                    <h2 className="text-xl font-semibold text-brand-text dark:text-dark-text mb-2">
                        No saved payment methods
                    </h2>
                    <p className="text-brand-textLight dark:text-dark-textLight mb-6 max-w-md mx-auto">
                        You can add a payment method during checkout. Your card details will be securely saved for faster checkout next time.
                    </p>

                    {/* Feature Coming Soon */}
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-dark-bg rounded-lg text-brand-textLight dark:text-dark-textLight">
                        <Lock className="w-4 h-4" />
                        <span className="text-sm">Card management coming soon</span>
                    </div>
                </div>
            ) : (
                <div className="grid gap-4">
                    {savedCards.map((card, index) => (
                        <motion.div
                            key={card.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-xl p-5 shadow-sm"
                        >
                            {/* Card details would go here */}
                        </motion.div>
                    ))}
                </div>
            )}

            {/* Info Section */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm">
                <h3 className="font-semibold text-brand-text dark:text-dark-text mb-4">
                    Accepted Payment Methods
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <PaymentMethodCard
                        name="Visa"
                        icon="/visa.svg"
                        fallbackIcon="💳"
                    />
                    <PaymentMethodCard
                        name="Mastercard"
                        icon="/mastercard.svg"
                        fallbackIcon="💳"
                    />
                    <PaymentMethodCard
                        name="American Express"
                        icon="/amex.svg"
                        fallbackIcon="💳"
                    />
                    <PaymentMethodCard
                        name="Discover"
                        icon="/discover.svg"
                        fallbackIcon="💳"
                    />
                </div>

                <div className="mt-6 pt-6 border-t border-gray-100 dark:border-dark-border">
                    <h4 className="font-medium text-brand-text dark:text-dark-text mb-2">
                        Also Accepted
                    </h4>
                    <div className="flex flex-wrap gap-2">
                        <span className="px-3 py-1 bg-gray-100 dark:bg-dark-bg rounded-full text-sm text-brand-textLight dark:text-dark-textLight">
                            Cash (In-store)
                        </span>
                        <span className="px-3 py-1 bg-gray-100 dark:bg-dark-bg rounded-full text-sm text-brand-textLight dark:text-dark-textLight">
                            Debit Cards
                        </span>
                        <span className="px-3 py-1 bg-gray-100 dark:bg-dark-bg rounded-full text-sm text-brand-textLight dark:text-dark-textLight">
                            Apple Pay
                        </span>
                        <span className="px-3 py-1 bg-gray-100 dark:bg-dark-bg rounded-full text-sm text-brand-textLight dark:text-dark-textLight">
                            Google Pay
                        </span>
                    </div>
                </div>
            </div>

            {/* Help Section */}
            <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-6">
                <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5" />
                    <div>
                        <h4 className="font-medium text-amber-800 dark:text-amber-300 mb-1">
                            Need help with a payment?
                        </h4>
                        <p className="text-sm text-amber-700 dark:text-amber-400">
                            If you have any issues with payments or need to dispute a charge, please contact our support team at{" "}
                            <a href="mailto:support@lifelinewellness.com" className="underline">
                                support@lifelinewellness.com
                            </a>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

function PaymentMethodCard({
    name,
    icon,
    fallbackIcon,
}: {
    name: string;
    icon: string;
    fallbackIcon: string;
}) {
    const [imgError, setImgError] = useState(false);

    return (
        <div className="flex flex-col items-center p-4 bg-gray-50 dark:bg-dark-bg rounded-xl">
            {!imgError ? (
                <img
                    src={icon}
                    alt={name}
                    className="h-8 w-auto mb-2"
                    onError={() => setImgError(true)}
                />
            ) : (
                <span className="text-2xl mb-2">{fallbackIcon}</span>
            )}
            <span className="text-sm text-brand-textLight dark:text-dark-textLight">{name}</span>
        </div>
    );
}
