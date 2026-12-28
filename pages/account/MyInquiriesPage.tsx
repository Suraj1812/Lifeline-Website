import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Phone, MessageSquare, Mail, Clock, ArrowRight, Loader, AlertCircle, Calendar, BookOpen, Heart, GraduationCap, Bell, Upload, Store, UserCheck, Newspaper } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { firestoreLeadsApi } from '../../services/firestoreLeads';
import { Lead, LeadStage, LeadSource } from '../../types/lead';
import { decryptEmail, decryptPhone } from '../../services/encryption';

// Map CRM stages to user-friendly status labels
const STAGE_STATUS_MAP: Record<LeadStage, { label: string; color: string; bgColor: string }> = {
    'new': { label: 'Pending', color: 'text-yellow-700 dark:text-yellow-400', bgColor: 'bg-yellow-100 dark:bg-yellow-900/30' },
    'contacted': { label: "We've reached out", color: 'text-blue-700 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
    'qualified': { label: 'In discussion', color: 'text-blue-700 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
    'consultation-scheduled': { label: 'Consultation scheduled', color: 'text-purple-700 dark:text-purple-400', bgColor: 'bg-purple-100 dark:bg-purple-900/30' },
    'consultation-done': { label: 'Consultation completed', color: 'text-purple-700 dark:text-purple-400', bgColor: 'bg-purple-100 dark:bg-purple-900/30' },
    'proposal-sent': { label: 'Proposal sent', color: 'text-indigo-700 dark:text-indigo-400', bgColor: 'bg-indigo-100 dark:bg-indigo-900/30' },
    'enrolled': { label: 'Enrolled!', color: 'text-green-700 dark:text-green-400', bgColor: 'bg-green-100 dark:bg-green-900/30' },
    'lost': { label: 'Closed', color: 'text-gray-700 dark:text-gray-400', bgColor: 'bg-gray-100 dark:bg-gray-800' },
    // E-commerce stages (less likely but handle them)
    'cart-abandoned': { label: 'Pending', color: 'text-yellow-700 dark:text-yellow-400', bgColor: 'bg-yellow-100 dark:bg-yellow-900/30' },
    'purchased': { label: 'Completed', color: 'text-green-700 dark:text-green-400', bgColor: 'bg-green-100 dark:bg-green-900/30' },
    'repeat': { label: 'Active customer', color: 'text-green-700 dark:text-green-400', bgColor: 'bg-green-100 dark:bg-green-900/30' },
};

// Map source types to user-friendly labels and icons
const SOURCE_CONFIG: Record<LeadSource, { label: string; icon: React.ElementType }> = {
    'callback-request': { label: 'Requested Callback', icon: Phone },
    'program-interest': { label: 'Showed Interest', icon: BookOpen },
    'contact-form': { label: 'Contacted Us', icon: Mail },
    'health-condition': { label: 'Health Inquiry', icon: Heart },
    'program-enrollment': { label: 'Purchased Online', icon: GraduationCap },
    'selfcare-assessment': { label: 'Took Assessment', icon: Heart },
    'checkout': { label: 'Started Purchase', icon: MessageSquare },
    'subscription': { label: 'Subscription', icon: MessageSquare },
    'workshop-registration': { label: 'Workshop Sign-up', icon: Calendar },
    'workshop-subscription': { label: 'Workshop Subscriber', icon: Bell },
    'csv-import': { label: 'Imported', icon: Upload },
    'manual': { label: 'Added Manually', icon: MessageSquare },
    'counter-enrollment': { label: 'Manual Enrollment', icon: Store },
    'cp-booking': { label: 'Booked CP Session', icon: UserCheck },
    'landing-page-ads': { label: 'Paid Campaign Landing', icon: BookOpen },
    'whatsapp-inbound': { label: 'WhatsApp Message', icon: MessageSquare },
    'blog': { label: 'Blog', icon: Newspaper },
};

const MyInquiriesPage: React.FC = () => {
    const { user, userProfile } = useAuth();
    const [inquiries, setInquiries] = useState<Lead[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchInquiries = async () => {
            if (!user) return;

            try {
                setLoading(true);
                setError(null);

                // Get user's phone (primary) and email (secondary)
                const phone = decryptPhone(userProfile?.phone) || user.phoneNumber;
                const email = decryptEmail(userProfile?.email) || user.email;

                if (!phone && !email) {
                    setInquiries([]);
                    return;
                }

                // Fetch all leads for this user by phone OR email
                const leads = await firestoreLeadsApi.getByUserPhoneOrEmail(phone, email);
                setInquiries(leads);
            } catch (err) {
                console.error('Error fetching inquiries:', err);
                setError('Failed to load your inquiries. Please try again.');
            } finally {
                setLoading(false);
            }
        };

        fetchInquiries();
    }, [user, userProfile]);

    const getStatusBadge = (stage: LeadStage) => {
        const config = STAGE_STATUS_MAP[stage] || STAGE_STATUS_MAP['new'];
        return (
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bgColor} ${config.color}`}>
                {config.label}
            </span>
        );
    };

    const getSourceIcon = (source: LeadSource) => {
        const config = SOURCE_CONFIG[source] || SOURCE_CONFIG['manual'];
        const Icon = config.icon;
        return <Icon className="w-5 h-5" />;
    };

    const getSourceLabel = (source: LeadSource) => {
        return SOURCE_CONFIG[source]?.label || 'Inquiry';
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    };

    const getPreferredTime = (inquiry: Lead): string | null => {
        if (inquiry.customFields?.preferredCallbackTime) {
            const timeMap: Record<string, string> = {
                'morning': 'Morning (9 AM - 12 PM)',
                'afternoon': 'Afternoon (12 PM - 5 PM)',
                'evening': 'Evening (5 PM - 8 PM)',
                'anytime': 'Anytime',
            };
            return timeMap[inquiry.customFields.preferredCallbackTime] || inquiry.customFields.preferredCallbackTime;
        }
        return null;
    };

    const getInquiryTopic = (inquiry: Lead): string | null => {
        // Try various fields to determine what the inquiry was about
        if (inquiry.programInterest) return inquiry.programInterest;
        if (inquiry.healthCondition) return inquiry.healthCondition;
        if (inquiry.sourceDetail) return inquiry.sourceDetail;
        return null;
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-16">
                <Loader className="w-8 h-8 text-brand-primary animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-8 text-center">
                <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-brand-text dark:text-dark-text mb-2">
                    Something went wrong
                </h2>
                <p className="text-brand-textLight dark:text-dark-textLight mb-4">
                    {error}
                </p>
                <button
                    onClick={() => window.location.reload()}
                    className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 transition-colors"
                >
                    Try Again
                </button>
            </div>
        );
    }

    if (inquiries.length === 0) {
        return (
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">
                    My Inquiries
                </h1>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-8 text-center"
                >
                    <div className="w-16 h-16 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-full flex items-center justify-center mx-auto mb-4">
                        <Phone className="w-8 h-8 text-brand-primary" />
                    </div>
                    <h2 className="text-xl font-semibold text-brand-text dark:text-dark-text mb-2">
                        No inquiries yet
                    </h2>
                    <p className="text-brand-textLight dark:text-dark-textLight mb-6 max-w-md mx-auto">
                        When you request a callback, submit a contact form, or inquire about a program, your requests will appear here.
                    </p>
                    <Link
                        to="/programs"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-full font-semibold hover:bg-opacity-90 transition-colors"
                    >
                        Explore Programs
                        <ArrowRight className="w-4 h-4" />
                    </Link>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">
                    My Inquiries
                </h1>
                <span className="text-sm text-brand-textLight dark:text-dark-textLight">
                    {inquiries.length} {inquiries.length === 1 ? 'inquiry' : 'inquiries'}
                </span>
            </div>

            <div className="space-y-4">
                {inquiries.map((inquiry, index) => {
                    const topic = getInquiryTopic(inquiry);
                    const preferredTime = getPreferredTime(inquiry);

                    return (
                        <motion.div
                            key={inquiry.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden p-5"
                        >
                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 mb-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-full flex items-center justify-center text-brand-primary">
                                        {getSourceIcon(inquiry.source)}
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-brand-text dark:text-dark-text">
                                            {getSourceLabel(inquiry.source)}
                                        </h3>
                                        <div className="flex items-center gap-1 text-sm text-brand-textLight dark:text-dark-textLight">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {formatDate(inquiry.createdAt)}
                                        </div>
                                    </div>
                                </div>
                                {getStatusBadge(inquiry.stage)}
                            </div>

                            {/* Details */}
                            <div className="space-y-2 text-sm">
                                {topic && (
                                    <div className="flex items-start gap-2">
                                        <span className="text-brand-textLight dark:text-dark-textLight min-w-[80px]">Topic:</span>
                                        <span className="text-brand-text dark:text-dark-text font-medium">{topic}</span>
                                    </div>
                                )}

                                {preferredTime && (
                                    <div className="flex items-start gap-2">
                                        <span className="text-brand-textLight dark:text-dark-textLight min-w-[80px]">Preferred:</span>
                                        <span className="text-brand-text dark:text-dark-text flex items-center gap-1">
                                            <Clock className="w-3.5 h-3.5" />
                                            {preferredTime}
                                        </span>
                                    </div>
                                )}

                                {inquiry.message && (
                                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-dark-border">
                                        <p className="text-brand-textLight dark:text-dark-textLight italic line-clamp-2">
                                            "{inquiry.message}"
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Status Help Text */}
                            {inquiry.stage === 'new' && (
                                <div className="mt-4 pt-3 border-t border-gray-100 dark:border-dark-border">
                                    <p className="text-xs text-brand-textLight dark:text-dark-textLight">
                                        Our team has received your request and will reach out to you soon.
                                    </p>
                                </div>
                            )}
                        </motion.div>
                    );
                })}
            </div>
        </div>
    );
};

export default MyInquiriesPage;
