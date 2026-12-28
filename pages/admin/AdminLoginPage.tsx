import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader, AlertCircle, Check, Mail, Lock, Eye, EyeOff, LogOut, Shield, ArrowRight, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { decryptName, decryptEmail } from '../../services/encryption';
import { isAdminEmail } from '../../services/firestoreWebsiteAdmins';
import { trackLoginMethodSelected } from '@/services/analytics/engagement';

const AdminLoginPage: React.FC = () => {
    const navigate = useNavigate();
    const { user, userProfile, loading: authLoading, signIn, signOut, resetPassword, isStaff } = useAuth();

    const [step, setStep] = useState<'login' | 'forgot' | 'success'>('login');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Email login fields
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    // Forgot password fields
    const [forgotEmail, setForgotEmail] = useState('');
    const [resetSent, setResetSent] = useState(false);

    // Redirect if already logged in as admin
    useEffect(() => {
        if (!authLoading && user && isStaff) {
            navigate('/admin');
        }
    }, [user, authLoading, isStaff, navigate]);

    // Email login handler
    const handleEmailAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        // GA4: admin chose email login. PHI-safe — `method` enum only.
        try { trackLoginMethodSelected('email'); } catch { /* non-critical */ }

        try {
            await signIn(email, password);
            setStep('success');

            // Redirect to admin after success
            setTimeout(() => {
                navigate('/admin');
            }, 1500);
        } catch (err: any) {
            console.error('Email auth failed:', err);
            setError(err.message || 'Invalid email or password');
        } finally {
            setLoading(false);
        }
    };

    const handleSignOutAndRetry = async () => {
        try {
            await signOut();
            setStep('login');
            setError(null);
        } catch (err) {
            console.error('Failed to sign out:', err);
        }
    };

    const handleForgotPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            const isAdmin = await isAdminEmail(forgotEmail);
            if (!isAdmin) {
                setError('No admin account found for this email.');
                return;
            }
            await resetPassword(forgotEmail);
            setResetSent(true);
        } catch (err: unknown) {
            console.error('Password reset failed:', err);
            setError('Failed to send reset email. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-900">
                <Loader className="w-8 h-8 text-brand-primary animate-spin" />
            </div>
        );
    }

    // Show "not authorized" state if logged in but not admin
    if (user && !isStaff) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 px-4 py-12">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="w-full max-w-md"
                >
                    <div className="bg-gray-800 rounded-3xl shadow-xl p-8 border border-gray-700">
                        <div className="text-center">
                            <div className="w-16 h-16 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Shield className="w-8 h-8 text-amber-500" />
                            </div>
                            <h2 className="text-xl font-bold text-white mb-2">
                                Admin Access Required
                            </h2>
                            <p className="text-gray-400 mb-2">
                                You're currently signed in as:
                            </p>
                            <p className="font-semibold text-white mb-4">
                                {decryptName(userProfile?.name) || decryptEmail(userProfile?.email) || user.email || user.phoneNumber}
                            </p>
                            <p className="text-gray-400 text-sm mb-6">
                                This account doesn't have admin privileges. Please sign out and log in with an admin account.
                            </p>

                            <button
                                onClick={handleSignOutAndRetry}
                                className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-brand-primary text-white
                                         rounded-xl font-semibold hover:bg-opacity-90 transition-all mb-4"
                            >
                                <LogOut className="w-5 h-5" />
                                Sign Out & Try Again
                            </button>

                            <Link
                                to="/"
                                className="block text-center text-gray-400 hover:text-white text-sm"
                            >
                                ← Return to website
                            </Link>
                        </div>
                    </div>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 px-4 py-12">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md"
            >
                <div className="bg-gray-800 rounded-3xl shadow-xl p-8 border border-gray-700">
                    {/* Logo */}
                    <div className="text-center mb-6">
                        <div className="flex justify-center mb-3">
                            <img
                                src="/logo.png"
                                alt="Lifeline"
                                className="h-14"
                            />
                        </div>
                        <h1 className="text-2xl font-bold text-white">Admin Portal</h1>
                        <p className="text-gray-400 mt-2">
                            {step === 'success' ? 'Welcome back!' : step === 'forgot' ? 'Reset your password' : 'Sign in with your admin credentials'}
                        </p>
                    </div>

                    <AnimatePresence mode="wait">
                        {/* Email Login Form */}
                        {step === 'login' && (
                            <motion.form
                                key="email"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                onSubmit={handleEmailAuth}
                                className="space-y-4"
                            >
                                {error && (
                                    <div className="flex items-center gap-2 p-3 bg-red-900/30 rounded-lg text-red-400 text-sm">
                                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                        {error}
                                    </div>
                                )}

                                {/* Email field */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Email Address
                                    </label>
                                    <div className="relative">
                                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="admin@example.com"
                                            required
                                            className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-600
                                                     bg-gray-700 text-white placeholder-gray-500
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                                        />
                                    </div>
                                </div>

                                {/* Password field */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Enter your password"
                                            required
                                            minLength={6}
                                            className="w-full pl-12 pr-12 py-3 rounded-xl border border-gray-600
                                                     bg-gray-700 text-white placeholder-gray-500
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                                        >
                                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setForgotEmail(email);
                                            setError(null);
                                            setResetSent(false);
                                            setStep('forgot');
                                        }}
                                        className="text-sm text-gray-400 hover:text-brand-primary transition-colors"
                                    >
                                        Forgot Password?
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading || !email || password.length < 6}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-brand-primary text-white
                                             rounded-xl font-semibold hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                                             transition-all"
                                >
                                    {loading ? (
                                        <>
                                            <Loader className="w-5 h-5 animate-spin" />
                                            Signing in...
                                        </>
                                    ) : (
                                        <>
                                            Sign In
                                            <ArrowRight className="w-5 h-5" />
                                        </>
                                    )}
                                </button>
                            </motion.form>
                        )}

                        {/* Forgot Password Step */}
                        {step === 'forgot' && (
                            <motion.div
                                key="forgot"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                            >
                                {resetSent ? (
                                    <div className="text-center py-4">
                                        <div className="w-16 h-16 bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Mail className="w-8 h-8 text-green-500" />
                                        </div>
                                        <h2 className="text-lg font-bold text-white mb-2">
                                            Check your email
                                        </h2>
                                        <p className="text-gray-400 text-sm mb-6">
                                            We've sent a password reset link to <span className="text-white font-medium">{forgotEmail}</span>
                                        </p>
                                        <button
                                            onClick={() => {
                                                setStep('login');
                                                setResetSent(false);
                                                setError(null);
                                            }}
                                            className="flex items-center gap-2 mx-auto text-sm text-gray-400 hover:text-white transition-colors"
                                        >
                                            <ArrowLeft className="w-4 h-4" />
                                            Back to Sign In
                                        </button>
                                    </div>
                                ) : (
                                    <form onSubmit={handleForgotPassword} className="space-y-4">
                                        {error && (
                                            <div className="flex items-center gap-2 p-3 bg-red-900/30 rounded-lg text-red-400 text-sm">
                                                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                                {error}
                                            </div>
                                        )}

                                        <p className="text-gray-400 text-sm">
                                            Enter your admin email and we'll send you a link to reset your password.
                                        </p>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-300 mb-2">
                                                Email Address
                                            </label>
                                            <div className="relative">
                                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                                                <input
                                                    type="email"
                                                    value={forgotEmail}
                                                    onChange={(e) => setForgotEmail(e.target.value)}
                                                    placeholder="admin@example.com"
                                                    required
                                                    className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-600
                                                             bg-gray-700 text-white placeholder-gray-500
                                                             focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                                                />
                                            </div>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={loading || !forgotEmail}
                                            className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-brand-primary text-white
                                                     rounded-xl font-semibold hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                                                     transition-all"
                                        >
                                            {loading ? (
                                                <>
                                                    <Loader className="w-5 h-5 animate-spin" />
                                                    Sending...
                                                </>
                                            ) : (
                                                'Send Reset Link'
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setStep('login');
                                                setError(null);
                                            }}
                                            className="w-full flex items-center justify-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
                                        >
                                            <ArrowLeft className="w-4 h-4" />
                                            Back to Sign In
                                        </button>
                                    </form>
                                )}
                            </motion.div>
                        )}

                        {/* Success Step */}
                        {step === 'success' && (
                            <motion.div
                                key="success"
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="text-center py-8"
                            >
                                <div className="w-16 h-16 bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Check className="w-8 h-8 text-green-500" />
                                </div>
                                <h2 className="text-xl font-bold text-white mb-2">
                                    Sign in successful!
                                </h2>
                                <p className="text-gray-400">
                                    Redirecting to admin dashboard...
                                </p>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Back to site link */}
                {step !== 'success' && (
                    <p className="text-center mt-6 text-gray-400">
                        <Link to="/" className="hover:text-white">
                            ← Return to website
                        </Link>
                    </p>
                )}
            </motion.div>
        </div>
    );
};

export default AdminLoginPage;
