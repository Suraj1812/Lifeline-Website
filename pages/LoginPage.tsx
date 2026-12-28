import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, ArrowRight, Loader, AlertCircle, Check, RefreshCw, ShieldCheck, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { initRecaptcha, clearRecaptcha, sendOTP, verifyOTP } from '../services/phoneAuth';
import { useAuth } from '../contexts/AuthContext';
import PhoneInput from '../components/ui/PhoneInput';
import { firestoreUsersApi } from '../services/firestoreUsers';
import { loginReturnPath } from '../utils/loginReturnPath';
import {
  trackLoginMethodSelected,
  trackLogin,
  trackSignUp,
} from '@/services/analytics/engagement';

const LoginPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, loading: authLoading, signIn, signUp, signOut, resetPassword, emailVerified, sendVerificationEmail, refreshUser } = useAuth();

    // Login mode: phone OTP only (email login hidden for customer portal)
    const loginMode = 'phone' as const;
    const [isSignUp, setIsSignUp] = useState(false);

    const [step, setStep] = useState<'phone' | 'otp' | 'emailVerification' | 'forgotPassword' | 'success'>('phone');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [countryCode, setCountryCode] = useState('+1');
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resendTimer, setResendTimer] = useState(0);

    // Email login fields
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    // Forgot password state
    const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
    const [resetEmailSent, setResetEmailSent] = useState(false);

    // Email verification state
    const [verificationResendTimer, setVerificationResendTimer] = useState(0);

    const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
    const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

    // Redirect if already logged in and verified, or show verification screen
    useEffect(() => {
        if (user && !authLoading) {
            if (emailVerified) {
                // Back to the page that sent them here (checkout, enrol page), else /account.
                navigate(loginReturnPath(location.search, location.state));
            } else if (step !== 'emailVerification') {
                setStep('emailVerification');
            }
        }
    }, [user, authLoading, emailVerified, navigate]);
    const [recaptchaReady, setRecaptchaReady] = useState(false);

    // Initialize reCAPTCHA
    useEffect(() => {
        let mounted = true;
        let timeoutId: ReturnType<typeof setTimeout>;

        const initializeRecaptcha = async () => {
            if (step === 'phone') {
                try {
                    const verifier = await initRecaptcha('recaptcha-container');
                    if (mounted && verifier) {
                        setRecaptchaReady(true);
                        setError(null);
                        console.log('reCAPTCHA ready');
                    } else if (mounted) {
                        setRecaptchaReady(false);
                        setError('Unable to initialize phone verification. Please try again later.');
                    }
                } catch (err: unknown) {
                    console.error('Failed to initialize reCAPTCHA:', err);
                    if (mounted) {
                        setRecaptchaReady(false);
                        const message = err instanceof Error ? err.message : 'Phone verification setup failed.';
                        setError(message);
                    }
                }
            }
        };

        // Delay reCAPTCHA initialization to ensure DOM is ready
        timeoutId = setTimeout(() => {
            if (mounted) {
                initializeRecaptcha();
            }
        }, 100);

        return () => {
            mounted = false;
            clearTimeout(timeoutId);
            try {
                clearRecaptcha();
                setRecaptchaReady(false);
            } catch (err) {
                // Ignore cleanup errors
            }
        };
    }, [step]);

    // Resend timer countdown
    useEffect(() => {
        if (resendTimer > 0) {
            const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [resendTimer]);

    // Verification resend timer countdown
    useEffect(() => {
        if (verificationResendTimer > 0) {
            const timer = setTimeout(() => setVerificationResendTimer(verificationResendTimer - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [verificationResendTimer]);

    // Poll for email verification status
    useEffect(() => {
        if (step !== 'emailVerification' || !user) return;

        const interval = setInterval(async () => {
            try {
                await refreshUser();
            } catch (err) {
                // ignore reload errors
            }
        }, 3000);

        return () => clearInterval(interval);
    }, [step, user]);

    const handleSendOTP = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        // GA4: user selected phone as login method (Continue clicked on phone form).
        // PHI-safe — method enum only, never the phone number itself.
        try { trackLoginMethodSelected('phone'); } catch { /* non-critical */ }

        try {
            const fullNumber = `${countryCode}${phoneNumber.replace(/^0+/, '')}`;
            await sendOTP(fullNumber);
            setStep('otp');
            setResendTimer(60);
        } catch (err: any) {
            console.error('Failed to send OTP:', err);
            setError(err.message || 'Failed to send OTP. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleResendOTP = async () => {
        if (resendTimer > 0) return;

        setError(null);
        setLoading(true);

        try {
            // Re-initialize reCAPTCHA for resend
            clearRecaptcha();
            initRecaptcha('recaptcha-container');

            const fullNumber = `${countryCode}${phoneNumber.replace(/^0+/, '')}`;
            await sendOTP(fullNumber);
            setResendTimer(60);
            setOtp(['', '', '', '', '', '']);
        } catch (err: any) {
            setError(err.message || 'Failed to resend OTP. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleOtpChange = (index: number, value: string) => {
        if (value.length > 1) {
            // Handle paste
            const digits = value.replace(/\D/g, '').slice(0, 6);
            const newOtp = [...otp];
            digits.split('').forEach((digit, i) => {
                if (i + index < 6) {
                    newOtp[i + index] = digit;
                }
            });
            setOtp(newOtp);

            // Focus last filled input or first empty
            const nextIndex = Math.min(index + digits.length, 5);
            otpInputRefs.current[nextIndex]?.focus();
            return;
        }

        if (!/^\d*$/.test(value)) return;

        const newOtp = [...otp];
        newOtp[index] = value;
        setOtp(newOtp);

        // Auto-focus next input
        if (value && index < 5) {
            otpInputRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            otpInputRefs.current[index - 1]?.focus();
        }
    };

    const handleVerifyOTP = async (e: React.FormEvent) => {
        e.preventDefault();
        const otpCode = otp.join('');

        if (otpCode.length !== 6) {
            setError('Please enter a valid 6-digit OTP');
            return;
        }

        setError(null);
        setLoading(true);

        try {
            const firebaseUser = await verifyOTP(otpCode);

            // GA4: phone OTP verified. Distinguish first-time signup vs returning
            // login via Firebase metadata. PHI-safe — only the `method` enum is
            // forwarded; phone number/uid are never put into event params.
            try {
                const meta = firebaseUser.metadata;
                const isNewUser =
                    !!meta?.creationTime &&
                    !!meta?.lastSignInTime &&
                    meta.creationTime === meta.lastSignInTime;
                if (isNewUser) {
                    trackSignUp('phone');
                } else {
                    trackLogin('phone');
                }
            } catch { /* analytics non-critical */ }

            // Create/update user profile in Firestore
            await firestoreUsersApi.createOrUpdate(firebaseUser.uid, {
                // Never write an empty email over the one the App saved.
                email: firebaseUser.email || undefined,
                phone: firebaseUser.phoneNumber || `${countryCode}${phoneNumber}`,
            });

            setStep('success');

            // Redirect after a brief success message
            setTimeout(() => {
                // Back to the page that sent them here (checkout, enrol page, an /account page),
                // else the account page. Admin users should use /admin/login.
                navigate(loginReturnPath(location.search, location.state));
            }, 1500);
        } catch (err: any) {
            console.error('Failed to verify OTP:', err);
            setError('Invalid OTP. Please check and try again.');
            setOtp(['', '', '', '', '', '']);
            otpInputRefs.current[0]?.focus();
        } finally {
            setLoading(false);
        }
    };

    // Email login/signup handler
    const handleEmailAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        // GA4: user selected email as login method. PHI-safe — `method` enum only.
        try { trackLoginMethodSelected('email'); } catch { /* non-critical */ }

        try {
            if (isSignUp) {
                await signUp(email, password, name);
                setVerificationResendTimer(60);
                setStep('emailVerification');
            } else {
                await signIn(email, password);
                // The redirect useEffect will handle navigation based on emailVerified
            }
        } catch (err: any) {
            console.error('Email auth failed:', err);
            setError(err.message || (isSignUp ? 'Failed to create account' : 'Invalid email or password'));
        } finally {
            setLoading(false);
        }
    };

    // Forgot password handler
    const handleForgotPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            await resetPassword(forgotPasswordEmail);
            setResetEmailSent(true);
        } catch (err: any) {
            console.error('Password reset failed:', err);
            setError(err.message || 'Failed to send reset email');
        } finally {
            setLoading(false);
        }
    };

    // Resend verification email handler
    const handleResendVerification = async () => {
        if (verificationResendTimer > 0) return;
        setError(null);

        try {
            await sendVerificationEmail();
            setVerificationResendTimer(60);
        } catch (err: any) {
            setError(err.message || 'Failed to resend verification email');
        }
    };


    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-brand-bg dark:bg-dark-bg">
                <Loader className="w-8 h-8 text-brand-primary animate-spin" />
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-bg via-brand-primaryLight/10 to-brand-bg dark:from-dark-bg dark:via-dark-bgSecondary dark:to-dark-bg px-4 py-12">
            {/* Hidden reCAPTCHA container */}
            <div id="recaptcha-container" ref={recaptchaContainerRef} />

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md"
            >
                <div className="bg-white dark:bg-dark-bgSecondary rounded-3xl shadow-xl p-8">
                    {/* Logo */}
                    <div className="text-center mb-6">
                        <Link to="/" className="inline-flex justify-center">
                            <img
                                src="/logo-dark.png"
                                alt="Lifeline"
                                className="h-12 dark:hidden"
                            />
                            <img
                                src="/logo.png"
                                alt="Lifeline"
                                className="h-12 hidden dark:block"
                            />
                        </Link>
                        <p className="text-brand-textLight dark:text-dark-textLight mt-2">
                            {step === 'success' && 'Welcome!'}
                            {step === 'emailVerification' && 'Verify your email'}
                            {step === 'forgotPassword' && 'Reset your password'}
                            {step === 'phone' && loginMode === 'phone' && 'Sign in with phone'}
                            {step === 'otp' && 'Enter verification code'}
                            {step === 'phone' && loginMode === 'email' && (isSignUp ? 'Create your account' : 'Sign in with email')}
                        </p>
                    </div>

                    {/* Mode Toggle - Hidden for program-focused portal (phone only) */}
                    {/* Email login still works via /admin/login for staff */}

                    <AnimatePresence mode="wait" initial={false}>
                        {/* Phone Number Step */}
                        {step === 'phone' && loginMode === 'phone' && (
                            <motion.div
                                key="phone-form"
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 20 }}
                            >
                            <form
                                onSubmit={handleSendOTP}
                                className="space-y-6"
                            >
                                {error && (
                                    <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm">
                                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                        {error}
                                    </div>
                                )}

                                <PhoneInput
                                    value={`${countryCode} ${phoneNumber}`}
                                    onChange={() => {}}
                                    onRawChange={(code, number) => {
                                        setCountryCode(code);
                                        setPhoneNumber(number);
                                    }}
                                    required
                                    label="Phone Number"
                                />

                                <button
                                    type="submit"
                                    disabled={loading || phoneNumber.length < 10 || !recaptchaReady}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-brand-primary text-white
                                             rounded-xl font-semibold hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                                             transition-all"
                                >
                                    {loading ? (
                                        <>
                                            <Loader className="w-5 h-5 animate-spin" />
                                            Sending OTP...
                                        </>
                                    ) : !recaptchaReady ? (
                                        <>
                                            <Loader className="w-5 h-5 animate-spin" />
                                            Loading...
                                        </>
                                    ) : (
                                        <>
                                            Continue
                                            <ArrowRight className="w-5 h-5" />
                                        </>
                                    )}
                                </button>


                                <p className="text-center text-sm text-brand-textLight dark:text-dark-textLight">
                                    By continuing, you agree to our{' '}
                                    <Link to="/terms" className="text-brand-primary hover:underline">Terms of Service</Link>
                                    {' '}and{' '}
                                    <Link to="/privacy" className="text-brand-primary hover:underline">Privacy Policy</Link>
                                </p>
                            </form>
                            </motion.div>
                        )}

                        {/* Email Login Step */}
                        {step === 'phone' && loginMode === 'email' && (
                            <motion.div
                                key="email-form"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                            >
                            <form
                                onSubmit={handleEmailAuth}
                                className="space-y-4"
                            >
                                {error && (
                                    <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm">
                                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                        {error}
                                    </div>
                                )}

                                {/* Name field - only for signup */}
                                {isSignUp && (
                                    <div>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                            Full Name
                                        </label>
                                        <input
                                            type="text"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="Enter your name"
                                            required
                                            className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border
                                                     bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                        />
                                    </div>
                                )}

                                {/* Email field */}
                                <div>
                                    <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                        Email Address
                                    </label>
                                    <div className="relative">
                                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-textLight dark:text-dark-textLight" />
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="admin@lifelinewellness.com"
                                            required
                                            className="w-full pl-12 pr-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border
                                                     bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                        />
                                    </div>
                                </div>

                                {/* Password field */}
                                <div>
                                    <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                        Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-textLight dark:text-dark-textLight" />
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder={isSignUp ? "Create a password" : "Enter your password"}
                                            required
                                            minLength={6}
                                            className="w-full pl-12 pr-12 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border
                                                     bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-brand-textLight dark:text-dark-textLight hover:text-brand-text"
                                        >
                                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                        </button>
                                    </div>
                                    {!isSignUp && (
                                        <div className="mt-2 text-right">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setForgotPasswordEmail(email);
                                                    setResetEmailSent(false);
                                                    setError(null);
                                                    setStep('forgotPassword');
                                                }}
                                                className="text-sm text-brand-primary hover:underline"
                                            >
                                                Forgot Password?
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading || !email || password.length < 6 || (isSignUp && !name)}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-brand-primary text-white
                                             rounded-xl font-semibold hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                                             transition-all"
                                >
                                    {loading ? (
                                        <>
                                            <Loader className="w-5 h-5 animate-spin" />
                                            {isSignUp ? 'Creating account...' : 'Signing in...'}
                                        </>
                                    ) : (
                                        <>
                                            {isSignUp ? 'Create Account' : 'Sign In'}
                                            <ArrowRight className="w-5 h-5" />
                                        </>
                                    )}
                                </button>

                                {/* Toggle between login and signup */}
                                <p className="text-center text-sm text-brand-textLight dark:text-dark-textLight">
                                    {isSignUp ? (
                                        <>
                                            Already have an account?{' '}
                                            <button
                                                type="button"
                                                onClick={() => { setIsSignUp(false); setError(null); }}
                                                className="text-brand-primary hover:underline font-medium"
                                            >
                                                Sign in
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            Need an account?{' '}
                                            <button
                                                type="button"
                                                onClick={() => { setIsSignUp(true); setError(null); }}
                                                className="text-brand-primary hover:underline font-medium"
                                            >
                                                Create one
                                            </button>
                                        </>
                                    )}
                                </p>
                            </form>
                            </motion.div>
                        )}

                        {/* OTP Step */}
                        {step === 'otp' && (
                            <motion.div
                                key="otp-form"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                            >
                            <form
                                onSubmit={handleVerifyOTP}
                                className="space-y-6"
                            >
                                {error && (
                                    <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm">
                                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                        {error}
                                    </div>
                                )}

                                <div className="text-center">
                                    <p className="text-brand-textLight dark:text-dark-textLight mb-1">
                                        We sent a code to
                                    </p>
                                    <p className="font-semibold text-brand-text dark:text-dark-text">
                                        {countryCode} {phoneNumber}
                                    </p>
                                </div>

                                {/* OTP Input */}
                                <div className="flex justify-center gap-1 sm:gap-2">
                                    {otp.map((digit, index) => (
                                        <input
                                            key={index}
                                            ref={(el) => (otpInputRefs.current[index] = el)}
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={1}
                                            value={digit}
                                            onChange={(e) => handleOtpChange(index, e.target.value)}
                                            onKeyDown={(e) => handleOtpKeyDown(index, e)}
                                            className="w-10 h-12 sm:w-12 sm:h-14 text-center text-lg sm:text-xl font-bold rounded-xl border-2
                                                     border-brand-text/20 dark:border-dark-border
                                                     bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary
                                                     transition-all"
                                        />
                                    ))}
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading || otp.join('').length !== 6}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-brand-primary text-white
                                             rounded-xl font-semibold hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                                             transition-all"
                                >
                                    {loading ? (
                                        <>
                                            <Loader className="w-5 h-5 animate-spin" />
                                            Verifying...
                                        </>
                                    ) : (
                                        <>
                                            <ShieldCheck className="w-5 h-5" />
                                            Verify & Sign In
                                        </>
                                    )}
                                </button>

                                <div className="text-center">
                                    <button
                                        type="button"
                                        onClick={handleResendOTP}
                                        disabled={resendTimer > 0 || loading}
                                        className="flex items-center justify-center gap-2 mx-auto text-brand-primary 
                                                 hover:text-brand-primaryDark disabled:text-brand-textLight 
                                                 dark:disabled:text-dark-textLight disabled:cursor-not-allowed"
                                    >
                                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                                        {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setStep('phone');
                                        setOtp(['', '', '', '', '', '']);
                                        setError(null);
                                    }}
                                    className="w-full text-center text-sm text-brand-textLight dark:text-dark-textLight hover:text-brand-text dark:hover:text-dark-text"
                                >
                                    ← Change phone number
                                </button>
                            </form>
                            </motion.div>
                        )}

                        {/* Email Verification Step */}
                        {step === 'emailVerification' && (
                            <motion.div
                                key="email-verification"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="text-center py-4"
                            >
                                <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Mail className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                                </div>
                                <h2 className="text-xl font-bold text-brand-text dark:text-dark-text mb-2">
                                    Verify your email
                                </h2>
                                <p className="text-brand-textLight dark:text-dark-textLight mb-1">
                                    We sent a verification link to
                                </p>
                                <p className="font-semibold text-brand-text dark:text-dark-text mb-6">
                                    {user?.email}
                                </p>

                                {error && (
                                    <div className="flex items-center gap-2 p-3 mb-4 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm">
                                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                        {error}
                                    </div>
                                )}

                                <button
                                    onClick={handleResendVerification}
                                    disabled={verificationResendTimer > 0}
                                    className="flex items-center justify-center gap-2 mx-auto text-brand-primary
                                             hover:text-brand-primaryDark disabled:text-brand-textLight
                                             dark:disabled:text-dark-textLight disabled:cursor-not-allowed mb-4"
                                >
                                    <RefreshCw className="w-4 h-4" />
                                    {verificationResendTimer > 0
                                        ? `Resend in ${verificationResendTimer}s`
                                        : 'Resend verification email'}
                                </button>

                                <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-4">
                                    Once verified, you'll be redirected automatically.
                                </p>

                                <button
                                    type="button"
                                    onClick={async () => {
                                        await signOut();
                                        setStep('phone');
                                        setError(null);
                                    }}
                                    className="text-sm text-brand-textLight dark:text-dark-textLight hover:text-brand-text dark:hover:text-dark-text"
                                >
                                    ← Back to login
                                </button>
                            </motion.div>
                        )}

                        {/* Forgot Password Step */}
                        {step === 'forgotPassword' && (
                            <motion.div
                                key="forgot-password"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                            >
                                {resetEmailSent ? (
                                    <div className="text-center py-4">
                                        <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Check className="w-8 h-8 text-green-600" />
                                        </div>
                                        <h2 className="text-lg font-bold text-brand-text dark:text-dark-text mb-2">
                                            Check your email
                                        </h2>
                                        <p className="text-brand-textLight dark:text-dark-textLight mb-6">
                                            We sent a password reset link to <span className="font-semibold text-brand-text dark:text-dark-text">{forgotPasswordEmail}</span>
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setStep('phone');
                                                setLoginMode('email');
                                                setError(null);
                                            }}
                                            className="text-brand-primary hover:underline font-medium"
                                        >
                                            ← Back to login
                                        </button>
                                    </div>
                                ) : (
                                    <form onSubmit={handleForgotPassword} className="space-y-4">
                                        {error && (
                                            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm">
                                                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                                {error}
                                            </div>
                                        )}

                                        <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                            Enter your email address and we'll send you a link to reset your password.
                                        </p>

                                        <div>
                                            <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                                Email Address
                                            </label>
                                            <div className="relative">
                                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-textLight dark:text-dark-textLight" />
                                                <input
                                                    type="email"
                                                    value={forgotPasswordEmail}
                                                    onChange={(e) => setForgotPasswordEmail(e.target.value)}
                                                    placeholder="Enter your email"
                                                    required
                                                    className="w-full pl-12 pr-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border
                                                             bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                             focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                                />
                                            </div>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={loading || !forgotPasswordEmail}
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
                                                <>
                                                    Send Reset Link
                                                    <ArrowRight className="w-5 h-5" />
                                                </>
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setStep('phone');
                                                setLoginMode('email');
                                                setError(null);
                                            }}
                                            className="w-full text-center text-sm text-brand-textLight dark:text-dark-textLight hover:text-brand-text dark:hover:text-dark-text"
                                        >
                                            ← Back to login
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
                                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Check className="w-8 h-8 text-green-600" />
                                </div>
                                <h2 className="text-xl font-bold text-brand-text dark:text-dark-text mb-2">
                                    Sign in successful!
                                </h2>
                                <p className="text-brand-textLight dark:text-dark-textLight">
                                    Redirecting you to your account...
                                </p>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Browse programs option */}
                {step !== 'success' && step !== 'emailVerification' && step !== 'forgotPassword' && (
                    <p className="text-center mt-6 text-brand-textLight dark:text-dark-textLight">
                        Just browsing?{' '}
                        <Link to="/programs" className="text-brand-primary hover:underline font-medium">
                            Explore programs
                        </Link>
                    </p>
                )}
            </motion.div>
        </div>
    );
};

export default LoginPage;
