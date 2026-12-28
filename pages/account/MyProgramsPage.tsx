import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { GraduationCap, Calendar, ArrowRight, Loader, AlertCircle, CheckCircle, XCircle, Clock, Package, Smartphone, CreditCard, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { decryptPhone } from '../../services/encryption';
import { firestoreEnrollmentsApi } from '../../services/firestoreEnrollments';
import { firestoreProgramsApi } from '../../services/firestorePrograms';
import { ProgramEnrollment } from '../../types/programEnrollment';
import { Program } from '../../types/program';

interface EnrollmentWithProgram extends ProgramEnrollment {
    program?: Program;
}

const MyProgramsPage: React.FC = () => {
    const { user, userProfile } = useAuth();
    const [enrollments, setEnrollments] = useState<EnrollmentWithProgram[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [expandedId, setExpandedId] = useState<string | null>(null);

    useEffect(() => {
        const fetchEnrollments = async () => {
            if (!user) return;

            try {
                setLoading(true);
                setError(null);

                // Get user's phone (primary) and email (secondary)
                const phone = decryptPhone(userProfile?.phone) || user.phoneNumber;
                const email = user.email;

                // Fetch user's enrollments by userId, phone, or email
                const userEnrollments = await firestoreEnrollmentsApi.getByUserOrPhoneOrEmail(
                    user.uid,
                    phone,
                    email
                );

                // Fetch program details for each enrollment
                const enrollmentsWithPrograms: EnrollmentWithProgram[] = await Promise.all(
                    userEnrollments.map(async (enrollment) => {
                        try {
                            const program = await firestoreProgramsApi.get(enrollment.programId);
                            return { ...enrollment, program };
                        } catch {
                            // If program not found, try by slug
                            try {
                                const program = await firestoreProgramsApi.getBySlug(enrollment.programSlug);
                                return { ...enrollment, program: program || undefined };
                            } catch {
                                return enrollment;
                            }
                        }
                    })
                );

                setEnrollments(enrollmentsWithPrograms);
            } catch (err) {
                console.error('Error fetching enrollments:', err);
                setError('Failed to load your programs. Please try again.');
            } finally {
                setLoading(false);
            }
        };

        fetchEnrollments();
    }, [user, userProfile]);

    const getStatusBadge = (status: ProgramEnrollment['status']) => {
        switch (status) {
            case 'active':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                        <CheckCircle className="w-3 h-3" />
                        Active
                    </span>
                );
            case 'expired':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                        <Clock className="w-3 h-3" />
                        Expired
                    </span>
                );
            case 'cancelled':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400">
                        <XCircle className="w-3 h-3" />
                        Cancelled
                    </span>
                );
            default:
                return null;
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    };

    const formatCurrency = (amount: number, currency: string) => {
        const curr = (currency || 'usd').toLowerCase();
        const majorAmount = amount / 100;
        if (curr === 'inr') return `₹${majorAmount.toLocaleString('en-IN')}`;
        return `$${majorAmount.toFixed(2)}`;
    };

    const toggleExpanded = (id: string) => {
        setExpandedId(expandedId === id ? null : id);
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

    if (enrollments.length === 0) {
        return (
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">
                    My Programs
                </h1>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-8 text-center"
                >
                    <div className="w-16 h-16 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-full flex items-center justify-center mx-auto mb-4">
                        <GraduationCap className="w-8 h-8 text-brand-primary" />
                    </div>
                    <h2 className="text-xl font-semibold text-brand-text dark:text-dark-text mb-2">
                        No programs yet
                    </h2>
                    <p className="text-brand-textLight dark:text-dark-textLight mb-6 max-w-md mx-auto">
                        You haven't enrolled in any programs yet. Explore our wellness programs and start your health journey today.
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
                    My Programs
                </h1>
                <Link
                    to="/programs"
                    className="text-brand-primary hover:underline text-sm font-medium"
                >
                    Browse more programs
                </Link>
            </div>

            <div className="grid gap-4">
                {enrollments.map((enrollment, index) => {
                    const isExpanded = expandedId === enrollment.id;
                    return (
                        <motion.div
                            key={enrollment.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden"
                        >
                            <div className="flex flex-col sm:flex-row">
                                {/* Program Image */}
                                <div className="sm:w-48 h-32 sm:h-auto flex-shrink-0">
                                    {enrollment.program?.heroImage ? (
                                        <img
                                            src={enrollment.program.heroImage}
                                            alt={enrollment.program?.name || 'Program'}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full bg-gradient-to-br from-brand-primary to-brand-primaryDark flex items-center justify-center">
                                            <GraduationCap className="w-12 h-12 text-white/50" />
                                        </div>
                                    )}
                                </div>

                                {/* Program Details */}
                                <div className="flex-1 p-5">
                                    <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                                        <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text">
                                            {enrollment.program?.name || enrollment.programSlug}
                                        </h3>
                                        {getStatusBadge(enrollment.status)}
                                    </div>

                                    {enrollment.program?.tagline && (
                                        <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-3 line-clamp-2">
                                            {enrollment.program.tagline}
                                        </p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-4 text-sm text-brand-textLight dark:text-dark-textLight">
                                        <span className="flex items-center gap-1">
                                            <Calendar className="w-4 h-4" />
                                            Enrolled: {formatDate(enrollment.enrolledAt)}
                                        </span>
                                        {enrollment.program?.duration && (
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-4 h-4" />
                                                {enrollment.program.duration}
                                            </span>
                                        )}
                                        <span className="flex items-center gap-1">
                                            <CreditCard className="w-4 h-4" />
                                            Paid: {formatCurrency(
                                                enrollment.currencyPaid === 'inr' && enrollment.amountPaidLocal
                                                    ? enrollment.amountPaidLocal : enrollment.amountPaid,
                                                enrollment.currencyPaid || enrollment.currency
                                            )}
                                        </span>
                                    </div>

                                    <div className="mt-4 flex flex-wrap items-center gap-3">
                                        {enrollment.program && (
                                            <Link
                                                to={`/programs/${enrollment.program.slug || enrollment.program.id}`}
                                                className="inline-flex items-center gap-1 text-brand-primary hover:underline text-sm font-medium"
                                            >
                                                View Program Details
                                                <ArrowRight className="w-4 h-4" />
                                            </Link>
                                        )}
                                        <button
                                            onClick={() => toggleExpanded(enrollment.id)}
                                            className="inline-flex items-center gap-1 text-brand-textLight dark:text-dark-textLight hover:text-brand-primary text-sm font-medium transition-colors"
                                        >
                                            {isExpanded ? 'Hide Details' : 'Show Details'}
                                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Expanded Details Section */}
                            {isExpanded && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="border-t border-gray-100 dark:border-gray-700"
                                >
                                    {/* Next Steps Section */}
                                    {enrollment.status === 'active' && (
                                        <div className="p-5 bg-green-50 dark:bg-green-900/10">
                                            <h4 className="text-sm font-semibold text-green-800 dark:text-green-400 mb-3 flex items-center gap-2">
                                                <CheckCircle className="w-4 h-4" />
                                                Next Steps
                                            </h4>
                                            <div className="space-y-3">
                                                <div className="flex items-start gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                                                        <Package className="w-4 h-4 text-green-600 dark:text-green-400" />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-medium text-brand-text dark:text-dark-text">
                                                            Your Detox Kit is on the way!
                                                        </p>
                                                        <p className="text-xs text-brand-textLight dark:text-dark-textLight">
                                                            We're preparing your kit and will ship it within 2-3 business days.
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-start gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                                                        <Smartphone className="w-4 h-4 text-green-600 dark:text-green-400" />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-medium text-brand-text dark:text-dark-text">
                                                            Download the Lifeline App
                                                        </p>
                                                        <p className="text-xs text-brand-textLight dark:text-dark-textLight mb-2">
                                                            Track your progress and access guided content while you wait.
                                                        </p>
                                                        <div className="flex gap-2">
                                                            <a
                                                                href="https://apps.apple.com/in/app/lifeline-wellness/id6741750886"
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-xs text-brand-primary hover:underline"
                                                            >
                                                                App Store
                                                            </a>
                                                            <span className="text-gray-300">|</span>
                                                            <a
                                                                href="https://play.google.com/store/apps/details?id=com.wellm.lifeline"
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-xs text-brand-primary hover:underline"
                                                            >
                                                                Google Play
                                                            </a>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Payment Details */}
                                    <div className="p-5">
                                        <h4 className="text-sm font-semibold text-brand-text dark:text-dark-text mb-3 flex items-center gap-2">
                                            <CreditCard className="w-4 h-4" />
                                            Payment Details
                                        </h4>
                                        <div className="bg-gray-50 dark:bg-dark-bg rounded-lg p-4 space-y-2">
                                            <div className="flex justify-between text-sm">
                                                <span className="text-brand-textLight dark:text-dark-textLight">Amount Paid</span>
                                                <span className="font-medium text-brand-text dark:text-dark-text">
                                                    {formatCurrency(
                                                        enrollment.currencyPaid === 'inr' && enrollment.amountPaidLocal
                                                            ? enrollment.amountPaidLocal : enrollment.amountPaid,
                                                        enrollment.currencyPaid || enrollment.currency
                                                    )}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-brand-textLight dark:text-dark-textLight">Payment Date</span>
                                                <span className="font-medium text-brand-text dark:text-dark-text">
                                                    {formatDate(enrollment.enrolledAt)}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-brand-textLight dark:text-dark-textLight">Status</span>
                                                <span className="font-medium text-green-600 dark:text-green-400">
                                                    Payment Successful
                                                </span>
                                            </div>
                                            {enrollment.stripeSessionId && (
                                                <div className="flex justify-between text-sm pt-2 border-t border-gray-200 dark:border-gray-700">
                                                    <span className="text-brand-textLight dark:text-dark-textLight">Transaction ID</span>
                                                    <span className="font-mono text-xs text-brand-textLight dark:text-dark-textLight">
                                                        {enrollment.stripeSessionId.slice(-12)}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Shipping Address if available */}
                                    {enrollment.shippingAddress && (
                                        <div className="p-5 border-t border-gray-100 dark:border-gray-700">
                                            <h4 className="text-sm font-semibold text-brand-text dark:text-dark-text mb-3 flex items-center gap-2">
                                                <Package className="w-4 h-4" />
                                                Shipping Address
                                            </h4>
                                            <div className="bg-gray-50 dark:bg-dark-bg rounded-lg p-4 text-sm text-brand-text dark:text-dark-text">
                                                <p>{enrollment.shippingAddress.street}</p>
                                                <p>
                                                    {enrollment.shippingAddress.city}, {enrollment.shippingAddress.state} {enrollment.shippingAddress.zipCode}
                                                </p>
                                                <p>{enrollment.shippingAddress.country}</p>
                                            </div>
                                        </div>
                                    )}
                                </motion.div>
                            )}
                        </motion.div>
                    );
                })}
            </div>
        </div>
    );
};

export default MyProgramsPage;
