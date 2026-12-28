import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { GraduationCap, User, ArrowRight, Sparkles, Phone, Smartphone, Calendar, Loader, CheckCircle, Clock, AlertTriangle, ShoppingBag, Package } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { decryptName, decryptPhone } from '../../services/encryption';
import { firestoreEnrollmentsApi } from '../../services/firestoreEnrollments';
import { firestoreProgramsApi } from '../../services/firestorePrograms';
import { usersApi, Order } from '../../services/api';
import { ProgramEnrollment } from '../../types/programEnrollment';
import { Program } from '../../types/program';
import RequestCallbackModal from '../../components/account/RequestCallbackModal';
import MyReferralRewardsCard from '../../components/account/MyReferralRewardsCard';
import DyhPromoCard from '../../components/promos/DyhPromoCard';
import { DYH_PROGRAM_PATH, DYH_LP_PATH, buildDyhUrl } from '../../constants/dyhPromo';
import { trackDashboardView, trackDashboardActionClick, trackAppDownloadClick } from '@/services/analytics';

interface EnrollmentWithProgram extends ProgramEnrollment {
    program?: Program;
}

const DashboardPage: React.FC = () => {
    const { userProfile, user } = useAuth();
    const [enrollments, setEnrollments] = useState<EnrollmentWithProgram[]>([]);
    const [loadingEnrollments, setLoadingEnrollments] = useState(true);
    const [recentOrders, setRecentOrders] = useState<Order[]>([]);
    const [loadingOrders, setLoadingOrders] = useState(true);
    const [callbackModalOpen, setCallbackModalOpen] = useState(false);

    const displayName = decryptName(userProfile?.name) || user?.displayName || 'there';
    const firstName = displayName.split(' ')[0];

    // Track dashboard view once
    const hasTrackedView = useRef(false);
    useEffect(() => {
        if (!hasTrackedView.current && user) {
            hasTrackedView.current = true;
            trackDashboardView(user.uid);
        }
    }, [user]);

    // Fetch user's enrollments
    useEffect(() => {
        const fetchEnrollments = async () => {
            if (!user) return;

            try {
                setLoadingEnrollments(true);
                // Get user's phone (primary) and email (secondary)
                const phone = decryptPhone(userProfile?.phone) || user.phoneNumber;
                const email = user.email;

                // Fetch by userId, phone, or email to handle all enrollment scenarios
                const userEnrollments = await firestoreEnrollmentsApi.getByUserOrPhoneOrEmail(
                    user.uid,
                    phone,
                    email
                );

                // Fetch program details for each enrollment (max 3 for preview)
                const recentEnrollments = userEnrollments.slice(0, 3);
                const enrollmentsWithPrograms: EnrollmentWithProgram[] = await Promise.all(
                    recentEnrollments.map(async (enrollment) => {
                        try {
                            const program = await firestoreProgramsApi.get(enrollment.programId);
                            return { ...enrollment, program };
                        } catch {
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
            } finally {
                setLoadingEnrollments(false);
            }
        };

        fetchEnrollments();
    }, [user, userProfile]);

    // Fetch recent orders
    useEffect(() => {
        const fetchOrders = async () => {
            if (!user) return;
            try {
                setLoadingOrders(true);
                const data = await usersApi.getOrders(user.uid);
                setRecentOrders((data?.orders || []).slice(0, 3));
            } catch (err) {
                console.error('Error fetching orders:', err);
            } finally {
                setLoadingOrders(false);
            }
        };
        fetchOrders();
    }, [user]);

    const getOrderStatusColor = (status: string) => {
        switch (status) {
            case 'paid': return 'text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30';
            case 'pending': return 'text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30';
            case 'partially_paid': return 'text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-900/30';
            case 'refunded': return 'text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/30';
            default: return 'text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-800';
        }
    };

    const quickActions = [
        {
            icon: GraduationCap,
            label: 'My Programs',
            description: 'View your enrolled programs',
            href: '/account/programs',
            color: 'bg-brand-primary',
        },
        {
            icon: Phone,
            label: 'My Inquiries',
            description: 'Track your callback requests',
            href: '/account/inquiries',
            color: 'bg-green-500',
        },
        {
            icon: User,
            label: 'Profile',
            description: 'Update your details',
            href: '/account/profile',
            color: 'bg-purple-500',
        },
    ];

    // DYH dashboard promo: show only to store customers (have orders) who aren't
    // already enrolled in DYH, and only after data has loaded (avoids a flash).
    const isDyhEnrolled = enrollments.some((e) =>
        (e.program?.slug || e.programSlug || '').toLowerCase().includes('dyh')
    );
    const showDyhPromo =
        !loadingEnrollments && !loadingOrders && !isDyhEnrolled && recentOrders.length > 0;

    const getStatusBadge = (status: ProgramEnrollment['status']) => {
        switch (status) {
            case 'active':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                        <CheckCircle className="w-3 h-3" />
                        Active
                    </span>
                );
            case 'expired':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                        <Clock className="w-3 h-3" />
                        Expired
                    </span>
                );
            default:
                return null;
        }
    };

    return (
        <div className="space-y-8">
            {/* Welcome Section */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-gradient-to-r from-brand-primary to-brand-primaryDark rounded-2xl p-6 md:p-8 text-white"
            >
                <div className="flex items-start justify-between">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-bold mb-2">
                            Welcome back, {firstName}!
                        </h1>
                        <p className="text-white/80 text-lg">
                            Ready to continue your wellness journey?
                        </p>
                    </div>
                    <Sparkles className="w-10 h-10 text-white/50" />
                </div>
            </motion.div>

            {/* Referral Rewards */}
            <MyReferralRewardsCard />

            {/* Incomplete Enrollment Alert */}
            {enrollments.filter(e => e.detailsCompleted === false).length > 0 && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-5"
                >
                    <div className="flex items-start gap-4">
                        <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/40 rounded-full flex items-center justify-center flex-shrink-0">
                            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                        </div>
                        <div className="flex-1">
                            <h3 className="font-semibold text-amber-800 dark:text-amber-300 mb-1">
                                Complete Your Enrollment
                            </h3>
                            <p className="text-amber-700 dark:text-amber-400 text-sm mb-3">
                                You have enrollment(s) that need additional details like shipping address or partner information.
                            </p>
                            <div className="space-y-2">
                                {enrollments
                                    .filter(e => e.detailsCompleted === false)
                                    .map((enrollment) => (
                                        <Link
                                            key={enrollment.id}
                                            to={`/programs/${enrollment.programSlug}/enroll/success?session_id=${enrollment.stripeSessionId}`}
                                            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
                                        >
                                            Complete {enrollment.program?.name || enrollment.programSlug}
                                            <ArrowRight className="w-4 h-4" />
                                        </Link>
                                    ))}
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}

            {/* Quick Actions Grid */}
            <div>
                <h2 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-4">
                    Quick Actions
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {quickActions.map((action, index) => (
                        <motion.div
                            key={action.label}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.1 }}
                        >
                            <Link
                                to={action.href}
                                onClick={() => trackDashboardActionClick(action.label)}
                                className="block bg-white dark:bg-dark-bgSecondary rounded-xl p-5 shadow-sm hover:shadow-md transition-all group"
                            >
                                <div className={`w-12 h-12 ${action.color} rounded-xl flex items-center justify-center mb-4`}>
                                    <action.icon className="w-6 h-6 text-white" />
                                </div>
                                <h3 className="font-semibold text-brand-text dark:text-dark-text mb-1 group-hover:text-brand-primary transition-colors">
                                    {action.label}
                                </h3>
                                <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                    {action.description}
                                </p>
                            </Link>
                        </motion.div>
                    ))}
                </div>
            </div>

            {/* Enrolled Programs Preview */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm"
            >
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-brand-text dark:text-dark-text">
                        My Enrolled Programs
                    </h2>
                    {enrollments.length > 0 && (
                        <Link
                            to="/account/programs"
                            className="text-brand-primary hover:underline text-sm font-medium flex items-center gap-1"
                        >
                            View All
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    )}
                </div>

                {loadingEnrollments ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader className="w-6 h-6 text-brand-primary animate-spin" />
                    </div>
                ) : enrollments.length === 0 ? (
                    <div className="text-center py-8">
                        <div className="w-12 h-12 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-full flex items-center justify-center mx-auto mb-3">
                            <GraduationCap className="w-6 h-6 text-brand-primary" />
                        </div>
                        <p className="text-brand-textLight dark:text-dark-textLight mb-4">
                            You haven't enrolled in any programs yet
                        </p>
                        <Link
                            to="/programs"
                            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 transition-colors"
                        >
                            Explore Programs
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {enrollments.map((enrollment) => (
                            <Link
                                key={enrollment.id}
                                to={`/programs/${enrollment.program?.slug || enrollment.programSlug}`}
                                className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors group"
                            >
                                <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 bg-gray-100 dark:bg-dark-bg">
                                    {enrollment.program?.heroImage ? (
                                        <img
                                            src={enrollment.program.heroImage}
                                            alt={enrollment.program.name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center">
                                            <GraduationCap className="w-6 h-6 text-gray-400" />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-medium text-brand-text dark:text-dark-text group-hover:text-brand-primary transition-colors truncate">
                                        {enrollment.program?.name || enrollment.programSlug}
                                    </h3>
                                    <div className="flex items-center gap-2 mt-1">
                                        {getStatusBadge(enrollment.status)}
                                        <span className="text-xs text-brand-textLight dark:text-dark-textLight flex items-center gap-1">
                                            <Calendar className="w-3 h-3" />
                                            {new Date(enrollment.enrolledAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                                <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-brand-primary transition-colors" />
                            </Link>
                        ))}
                    </div>
                )}
            </motion.div>

            {/* Recent Orders Preview */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
                className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm"
            >
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-brand-text dark:text-dark-text">
                        Recent Orders
                    </h2>
                    {recentOrders.length > 0 && (
                        <Link
                            to="/account/orders"
                            className="text-brand-primary hover:underline text-sm font-medium flex items-center gap-1"
                        >
                            View All
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    )}
                </div>

                {loadingOrders ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader className="w-6 h-6 text-brand-primary animate-spin" />
                    </div>
                ) : recentOrders.length === 0 ? (
                    <div className="text-center py-8">
                        <div className="w-12 h-12 bg-gray-100 dark:bg-dark-bg rounded-full flex items-center justify-center mx-auto mb-3">
                            <ShoppingBag className="w-6 h-6 text-gray-400" />
                        </div>
                        <p className="text-brand-textLight dark:text-dark-textLight mb-4">
                            No orders yet
                        </p>
                        <Link
                            to="/store"
                            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 transition-colors"
                        >
                            Browse Products
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {recentOrders.map((order) => (
                            <Link
                                key={order.id}
                                to={`/account/orders/${order.id}`}
                                className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors group"
                            >
                                <div className="w-14 h-14 rounded-lg bg-gray-100 dark:bg-dark-bg flex items-center justify-center flex-shrink-0">
                                    <Package className="w-6 h-6 text-gray-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-medium text-brand-text dark:text-dark-text group-hover:text-brand-primary transition-colors truncate">
                                        Order #{order.orderNumber || order.id.slice(0, 8)}
                                    </h3>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getOrderStatusColor(order.paymentStatus)}`}>
                                            {order.paymentStatus === 'paid' ? 'Paid' : order.paymentStatus === 'pending' ? 'Pending' : order.paymentStatus === 'partially_paid' ? 'Balance Due' : order.paymentStatus}
                                        </span>
                                        <span className="text-xs text-brand-textLight dark:text-dark-textLight flex items-center gap-1">
                                            <Calendar className="w-3 h-3" />
                                            {new Date(order.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                                <div className="text-right flex-shrink-0">
                                    <span className="font-semibold text-brand-text dark:text-dark-text">
                                        ${(order.total || 0).toFixed(2)}
                                    </span>
                                </div>
                                <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-brand-primary transition-colors" />
                            </Link>
                        ))}
                    </div>
                )}
            </motion.div>

            {/* Request Callback Card */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm"
            >
                <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center flex-shrink-0">
                            <Phone className="w-6 h-6 text-green-600 dark:text-green-400" />
                        </div>
                        <div>
                            <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-1">
                                Need Help Choosing?
                            </h3>
                            <p className="text-brand-textLight dark:text-dark-textLight">
                                Request a callback from our wellness experts
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={() => setCallbackModalOpen(true)}
                        className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-full font-semibold transition-colors whitespace-nowrap"
                    >
                        <Phone size={18} />
                        Request Callback
                    </button>
                </div>
            </motion.div>

            {/* Download App Card */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="bg-gradient-to-r from-brand-primary to-brand-primaryDark rounded-2xl p-6 md:p-8"
            >
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0">
                            <Smartphone className="w-7 h-7 text-white" />
                        </div>
                        <div className="text-white">
                            <h3 className="text-xl font-bold mb-1">
                                Get the Lifeline App
                            </h3>
                            <p className="text-white/80">
                                Track your progress and access programs on the go
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                        <a
                            href="https://apps.apple.com/in/app/lifeline-wellness/id6741750886"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackAppDownloadClick('ios')}
                            className="inline-block"
                        >
                            <img
                                src="https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg"
                                alt="Download on the App Store"
                                className="h-10"
                            />
                        </a>
                        <a
                            href="https://play.google.com/store/apps/details?id=com.wellm.lifeline"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackAppDownloadClick('android')}
                            className="inline-block"
                        >
                            <img
                                src="https://upload.wikimedia.org/wikipedia/commons/7/78/Google_Play_Store_badge_EN.svg"
                                alt="Get it on Google Play"
                                className="h-10"
                            />
                        </a>
                    </div>
                </div>
            </motion.div>

            {/* DYH cross-sell (store customers, not already DYH-enrolled; gated by feature flag) */}
            {showDyhPromo && (
                <DyhPromoCard
                    placement="dashboard"
                    email={user?.email || undefined}
                    headline="You loved our products — go deeper"
                    subcopy="Detox Your Health is a guided 7-day reset that builds on the wellness habits you've already started."
                    primaryCta={{ label: 'Explore the 7-day reset', to: buildDyhUrl(DYH_PROGRAM_PATH, 'dashboard') }}
                    secondaryCta={{ label: 'Learn more', to: buildDyhUrl(DYH_LP_PATH, 'dashboard') }}
                />
            )}

            {/* Explore Programs CTA */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm"
            >
                <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                    <div>
                        <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-1">
                            Explore Our Programs
                        </h3>
                        <p className="text-brand-textLight dark:text-dark-textLight">
                            Discover wellness programs tailored for you
                        </p>
                    </div>
                    <Link
                        to="/programs"
                        className="flex items-center gap-2 bg-brand-primary text-white px-6 py-3 rounded-full font-semibold hover:bg-opacity-90 transition-all whitespace-nowrap"
                    >
                        <GraduationCap size={18} />
                        View Programs
                        <ArrowRight size={16} />
                    </Link>
                </div>
            </motion.div>

            {/* Request Callback Modal */}
            <RequestCallbackModal
                isOpen={callbackModalOpen}
                onClose={() => setCallbackModalOpen(false)}
            />
        </div>
    );
};

export default DashboardPage;
