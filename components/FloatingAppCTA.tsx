import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from 'framer-motion';
import { Download, X, Smartphone, Sparkles } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useCart } from '@/contexts/CartContext';
import { isStorePage } from '@/components/cart/CheckoutBar';
import { isQuietPage } from '@/utils/quietPages';

const FloatingAppCTA: React.FC = () => {
    // Check sessionStorage on mount for persistent dismissal
    const [isDismissed, setIsDismissed] = useState(() => {
        if (typeof window !== 'undefined') {
            return sessionStorage.getItem('floatingAppCTADismissed') === 'true';
        }
        return false;
    });
    const [isVisible, setIsVisible] = useState(false);
    const { scrollY } = useScroll();
    const location = useLocation();

    // Don't show on app page or quiz page
    const isAppPage = location.pathname === '/app';
    const isQuizPage = location.pathname === '/quiz';
    // On checkout it slides over the code box and the Continue button on phones.
    const isCheckoutPage = /^\/checkout\/?$/.test(location.pathname);
    // On a phone the banner covers the Register button of a workshop, so that page hides it below tablet width
    const isWorkshopDetailPage = /^\/workshops\/[^/]+\/?$/.test(location.pathname);
    // The same on a program's enroll form: on a phone the banner covers the form's fields
    const isProgramEnrollPage = /^\/programs\/[^/]+\/enroll\/?$/.test(location.pathname);
    // While the cart holds something, the store shows a checkout bar at the bottom. This banner would sit on it, so it stays away then.
    const { itemCount } = useCart();
    const isCheckoutBarShown = isStorePage(location.pathname) && itemCount > 0;

    const handleDismiss = () => {
        setIsDismissed(true);
        sessionStorage.setItem('floatingAppCTADismissed', 'true');
    };

    useMotionValueEvent(scrollY, "change", (latest) => {
        // Show after scrolling 500px, hide at top
        if (latest > 500 && !isDismissed) {
            setIsVisible(true);
        } else if (latest < 200) {
            setIsVisible(false);
            // Don't reset dismiss state - it persists for the session
        }
    });

    // The DYH buy pages show no pop-ups at all (utils/quietPages.ts).
    if (isAppPage || isQuizPage || isCheckoutPage || isCheckoutBarShown || isQuietPage(location.pathname)) return null;

    return (
        <AnimatePresence>
            {isVisible && !isDismissed && (
                <motion.div
                    initial={{ opacity: 0, y: 100, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 100, scale: 0.8 }}
                    transition={{ type: "spring", damping: 20, stiffness: 300 }}
                    className={`app-cta fixed bottom-24 right-6 z-50 ${isWorkshopDetailPage || isProgramEnrollPage ? 'hidden md:block' : ''}`}
                >
                    <motion.div
                        whileHover={{ scale: 1.02 }}
                        className="relative bg-gradient-to-r from-brand-primary to-brand-accent rounded-2xl p-4 shadow-2xl max-w-xs"
                    >
                        {/* Dismiss Button */}
                        <button
                            onClick={handleDismiss}
                            className="absolute -top-2 -right-2 w-6 h-6 bg-white rounded-full shadow-lg flex items-center justify-center text-brand-text/60 hover:text-brand-text transition-colors"
                        >
                            <X size={14} />
                        </button>

                        {/* Content */}
                        <div className="flex items-start gap-4">
                            <motion.div
                                animate={{ rotate: [0, -10, 10, -10, 0] }}
                                transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                                className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0"
                            >
                                <Smartphone className="w-6 h-6 text-white" />
                            </motion.div>

                            <div className="flex-1">
                                <p className="text-white font-bold text-sm mb-1">
                                    Get the Lifeline App
                                </p>
                                <p className="text-white/70 text-xs mb-3">
                                    Start your journey with Welly, your AI coach
                                </p>
                                <a
                                    href="https://onelink.to/9nwhss"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 bg-white text-brand-primary px-4 py-2 rounded-full text-xs font-semibold hover:shadow-lg transition-all"
                                >
                                    <Download size={14} />
                                    Download Free
                                </a>
                            </div>
                        </div>

                        {/* Sparkle Animation */}
                        <motion.div
                            animate={{
                                opacity: [0, 1, 0],
                                scale: [0.8, 1.2, 0.8],
                                rotate: [0, 180, 360]
                            }}
                            transition={{ duration: 3, repeat: Infinity }}
                            className="absolute -top-1 -left-1"
                        >
                            <Sparkles className="w-4 h-4 text-brand-secondary" />
                        </motion.div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default FloatingAppCTA;
