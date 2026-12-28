import React, { Suspense } from 'react';
import { Link, Outlet, useLocation, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, LogOut, ChevronLeft, LayoutDashboard, GraduationCap, Phone, Package, RefreshCw, Heart, MapPin } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { decryptName, decryptEmail, decryptPhone } from '../../services/encryption';

const AccountLayout: React.FC = () => {
    const location = useLocation();
    const { user, userProfile, loading, signOut, emailVerified } = useAuth();

    // Redirect to login if not authenticated
    if (!loading && !user) {
        return <Navigate to="/login" replace />;
    }

    // Redirect to login if email not verified
    if (!loading && user && !emailVerified) {
        return <Navigate to="/login" replace />;
    }

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-brand-bg dark:bg-dark-bg">
                <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    const navItems = [
        { path: '/account', icon: LayoutDashboard, label: 'Dashboard', exact: true },
        { path: '/account/programs', icon: GraduationCap, label: 'My Programs' },
        { path: '/account/inquiries', icon: Phone, label: 'My Inquiries' },
        { path: '/account/profile', icon: User, label: 'Profile' },
        { path: '/account/orders', icon: Package, label: 'Orders' },
        { path: '/account/subscriptions', icon: RefreshCw, label: 'Subscriptions' },
        { path: '/account/favorites', icon: Heart, label: 'Favorites' },
        { path: '/account/addresses', icon: MapPin, label: 'Addresses' },
    ];

    const isActive = (path: string, exact?: boolean) => {
        if (exact) return location.pathname === path;
        return location.pathname.startsWith(path);
    };

    const handleSignOut = async () => {
        try {
            await signOut();
        } catch (err) {
            console.error('Failed to sign out:', err);
        }
    };

    return (
        <div className="min-h-screen bg-brand-bg dark:bg-dark-bg">
            {/* Header */}
            <div className="bg-white dark:bg-dark-bgSecondary border-b border-gray-200 dark:border-dark-border sticky top-0 z-40">
                <div className="max-w-6xl mx-auto px-4 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Link
                                to="/"
                                className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                            >
                                <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                            </Link>
                            <Link to="/">
                                <img
                                    src="/logo-dark.png"
                                    alt="Lifeline"
                                    className="h-8 dark:hidden"
                                />
                                <img
                                    src="/logo.png"
                                    alt="Lifeline"
                                    className="h-8 hidden dark:block"
                                />
                            </Link>
                            <div className="border-l border-gray-200 dark:border-dark-border pl-4">
                                <h1 className="text-xl font-bold text-gray-900 dark:text-white">My Account</h1>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                    {decryptName(userProfile?.name) || user?.displayName || decryptEmail(userProfile?.email) || user?.email || user?.phoneNumber}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <Link
                                to="/programs"
                                className="hidden sm:block px-4 py-2 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 transition-colors"
                            >
                                Browse Programs
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-4 py-8">
                <div className="flex flex-col md:flex-row gap-8">
                    {/* Sidebar */}
                    <aside className="w-full md:w-64 flex-shrink-0">
                        <nav className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-2 space-y-1">
                            {navItems.map((item) => (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive(item.path, item.exact)
                                        ? 'bg-brand-primary/10 text-brand-primary'
                                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary'
                                        }`}
                                >
                                    <item.icon className="w-5 h-5" />
                                    {item.label}
                                </Link>
                            ))}
                            <button
                                onClick={handleSignOut}
                                className="flex items-center gap-3 px-4 py-3 w-full rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            >
                                <LogOut className="w-5 h-5" />
                                Sign Out
                            </button>
                        </nav>
                    </aside>

                    {/* Main Content */}
                    <main className="flex-1 min-w-0">
                        {/* Each account page is its own file: the menu stays while it loads. */}
                        <Suspense fallback={<div className="flex justify-center py-24" role="status" aria-label="Loading"><div className="w-10 h-10 border-4 border-brand-primary border-t-transparent rounded-full animate-spin" /></div>}>
                            <Outlet />
                        </Suspense>
                    </main>
                </div>
            </div>
        </div>
    );
};

export default AccountLayout;
