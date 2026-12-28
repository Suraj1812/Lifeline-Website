import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Phone, Clock, MessageSquare, Loader, Check, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { firestoreLeadsApi } from '../../services/firestoreLeads';
import { decryptName, decryptPhone } from '../../services/encryption';
import { captureUTMParams } from '@/services/journeySession';

interface RequestCallbackModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const preferredTimeOptions = [
    { value: 'morning', label: 'Morning (9 AM - 12 PM)' },
    { value: 'afternoon', label: 'Afternoon (12 PM - 5 PM)' },
    { value: 'evening', label: 'Evening (5 PM - 8 PM)' },
    { value: 'anytime', label: 'Anytime' },
];

const RequestCallbackModal: React.FC<RequestCallbackModalProps> = ({ isOpen, onClose }) => {
    const { user, userProfile } = useAuth();

    // Pre-fill from user profile
    const profileName = decryptName(userProfile?.name) || user?.displayName || '';
    const profilePhone = decryptPhone(userProfile?.phone) || user?.phoneNumber || '';

    const [name, setName] = useState(profileName);
    const [phone, setPhone] = useState(profilePhone);
    const [preferredTime, setPreferredTime] = useState('anytime');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Update form when profile loads
    React.useEffect(() => {
        if (profileName && !name) setName(profileName);
        if (profilePhone && !phone) setPhone(profilePhone);
    }, [profileName, profilePhone]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            // Extract first and last name
            const nameParts = name.trim().split(' ');
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ') || '';

            // Create or update lead in CRM (matches by phone first, then email)
            const utmParams = captureUTMParams();
            await firestoreLeadsApi.createOrUpdateByPhoneOrEmail({
                firstName,
                lastName,
                email: userProfile?.email || user?.email || '',
                phone,
                source: 'callback-request',
                sourceDetail: 'Customer Portal Request Callback',
                stage: 'new',
                message: message ? `Preferred Time: ${preferredTime}\n\n${message}` : `Preferred Time: ${preferredTime}`,
                customFields: {
                    preferredCallbackTime: preferredTime,
                },
                ...utmParams,
            }, { markInquiry: true });

            setSuccess(true);

            // Close modal after success
            setTimeout(() => {
                onClose();
                // Reset form state
                setSuccess(false);
                setMessage('');
                setPreferredTime('anytime');
            }, 2000);
        } catch (err) {
            console.error('Error creating callback request:', err);
            setError('Failed to submit your request. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (!loading) {
            onClose();
            // Reset error state on close
            setError(null);
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
                    onClick={handleClose}
                >
                    <motion.div
                        initial={{ scale: 0.95, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.95, opacity: 0 }}
                        className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-dark-border">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-full flex items-center justify-center">
                                    <Phone className="w-5 h-5 text-brand-primary" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-semibold text-brand-text dark:text-dark-text">
                                        Request a Callback
                                    </h2>
                                    <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                        Our wellness experts will call you
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={handleClose}
                                disabled={loading}
                                className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg transition-colors disabled:opacity-50"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-5">
                            {success ? (
                                <div className="text-center py-6">
                                    <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <Check className="w-8 h-8 text-green-600" />
                                    </div>
                                    <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-2">
                                        Request Submitted!
                                    </h3>
                                    <p className="text-brand-textLight dark:text-dark-textLight">
                                        Our team will call you soon.
                                    </p>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    {error && (
                                        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm">
                                            <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                            {error}
                                        </div>
                                    )}

                                    {/* Name */}
                                    <div>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1.5">
                                            Your Name
                                        </label>
                                        <input
                                            type="text"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            required
                                            className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-dark-border
                                                     bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                            placeholder="Enter your name"
                                        />
                                    </div>

                                    {/* Phone */}
                                    <div>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1.5">
                                            Phone Number
                                        </label>
                                        <div className="relative">
                                            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                            <input
                                                type="tel"
                                                value={phone}
                                                onChange={(e) => setPhone(e.target.value)}
                                                required
                                                className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-gray-200 dark:border-dark-border
                                                         bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                         focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                placeholder="Enter your phone number"
                                            />
                                        </div>
                                    </div>

                                    {/* Preferred Time */}
                                    <div>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1.5">
                                            <Clock className="w-4 h-4 inline-block mr-1" />
                                            Preferred Time
                                        </label>
                                        <select
                                            value={preferredTime}
                                            onChange={(e) => setPreferredTime(e.target.value)}
                                            className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-dark-border
                                                     bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        >
                                            {preferredTimeOptions.map((option) => (
                                                <option key={option.value} value={option.value}>
                                                    {option.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Message (Optional) */}
                                    <div>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1.5">
                                            <MessageSquare className="w-4 h-4 inline-block mr-1" />
                                            Message (Optional)
                                        </label>
                                        <textarea
                                            value={message}
                                            onChange={(e) => setMessage(e.target.value)}
                                            rows={3}
                                            className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-dark-border
                                                     bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none"
                                            placeholder="What would you like to discuss?"
                                        />
                                    </div>

                                    {/* Submit Button */}
                                    <button
                                        type="submit"
                                        disabled={loading || !name || !phone}
                                        className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-brand-primary text-white
                                                 rounded-xl font-semibold hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                                                 transition-all"
                                    >
                                        {loading ? (
                                            <>
                                                <Loader className="w-5 h-5 animate-spin" />
                                                Submitting...
                                            </>
                                        ) : (
                                            <>
                                                <Phone className="w-5 h-5" />
                                                Request Callback
                                            </>
                                        )}
                                    </button>
                                </form>
                            )}
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default RequestCallbackModal;
