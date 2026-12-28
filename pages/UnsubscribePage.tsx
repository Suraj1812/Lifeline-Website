import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useSearchParams, Link } from 'react-router-dom';
import { Mail, Check, Loader2, MailX, ArrowLeft, RotateCcw } from 'lucide-react';
import { apiRequest } from '@/services/api';
import PageHero from '../components/PageHero';

type PageState = 'form' | 'loading' | 'success' | 'resubscribed' | 'error' | 'programStopped';

const UnsubscribePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [pageState, setPageState] = useState<PageState>('form');
  const [errorMessage, setErrorMessage] = useState('');

  // Pre-fill email from query parameter
  useEffect(() => {
    const emailParam = searchParams.get('email');
    if (emailParam) {
      setEmail(emailParam);
    }
    // "Stop program emails" link: the API already stopped them; just confirm.
    if (searchParams.get('type') === 'program' && searchParams.get('done') === '1') {
      setPageState('programStopped');
    }
  }, [searchParams]);

  // The server finds and updates EVERY record for the address (all contact records in both
  // regions, plain or encrypted, and the app user), then answers 200. Success is shown only on
  // that 200; the answer is the same whether or not we know the address.
  const handleUnsubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setPageState('loading');
    setErrorMessage('');

    try {
      await apiRequest('/unsubscribe-by-email', { method: 'POST', body: { email: email.trim() } });
      setPageState('success');
    } catch (error) {
      console.error('Unsubscribe error:', error);
      setErrorMessage(
        error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again or contact us directly.'
      );
      setPageState('error');
    }
  };

  const handleResubscribe = async () => {
    setPageState('loading');
    setErrorMessage('');

    try {
      await apiRequest('/unsubscribe-by-email/resubscribe', { method: 'POST', body: { email: email.trim() } });
      setPageState('resubscribed');
    } catch (error) {
      console.error('Resubscribe error:', error);
      setErrorMessage(
        error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again or contact us directly.'
      );
      setPageState('error');
    }
  };

  return (
    <div className="min-h-screen bg-brand-bg dark:bg-dark-bg">
      <PageHero
        title="Email Preferences"
        subtitle="Manage Your Emails"
        description="Update your email subscription preferences for Lifeline Wellness."
        breadcrumbs={[{ label: 'Unsubscribe', href: '/unsubscribe' }]}
        height="short"
      />

      <section className="py-20 px-4">
        <div className="max-w-lg mx-auto">
          {/* Unsubscribe Form */}
          {pageState === 'form' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg"
            >
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-full flex items-center justify-center mx-auto mb-4">
                  <MailX className="w-8 h-8 text-brand-primary" />
                </div>
                <h2 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                  Unsubscribe from Emails
                </h2>
                <p className="text-brand-textLight dark:text-dark-textLight">
                  Enter your email address to stop receiving wellness emails from Lifeline.
                </p>
              </div>

              <form onSubmit={handleUnsubscribe}>
                <div className="mb-6">
                  <label className="block text-sm font-semibold text-brand-text dark:text-dark-text mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-textLight dark:text-dark-textLight" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-12 pr-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      placeholder="your@email.com"
                    />
                  </div>
                </div>

                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full bg-brand-primary text-white py-4 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-brand-primaryDark transition-all shadow-lg"
                >
                  Unsubscribe
                </motion.button>
              </form>
            </motion.div>
          )}

          {/* Loading State */}
          {pageState === 'loading' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg text-center"
            >
              <Loader2 className="w-12 h-12 text-brand-primary animate-spin mx-auto mb-4" />
              <p className="text-brand-textLight dark:text-dark-textLight">
                Processing your request...
              </p>
            </motion.div>
          )}

          {/* Program emails stopped (from the "Stop program emails" link) */}
          {pageState === 'programStopped' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg text-center"
            >
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                <Check className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                Program Emails Stopped
              </h3>
              <p className="text-brand-textLight dark:text-dark-textLight mb-2">
                You won't get more emails about your Lifeline program.
              </p>
              <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                Your daily guidance is still in the Lifeline app. Questions? Message your Care Partner in the app.
              </p>
            </motion.div>
          )}

          {/* Success State */}
          {pageState === 'success' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg text-center"
            >
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                <Check className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                You've Been Unsubscribed
              </h3>
              <p className="text-brand-textLight dark:text-dark-textLight mb-2">
                You've been unsubscribed from Lifeline wellness emails.
              </p>
              <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-8">
                You will no longer receive marketing or wellness emails from us.
                Please allow up to 48 hours for changes to take full effect.
              </p>

              <div className="space-y-3">
                <button
                  onClick={handleResubscribe}
                  className="w-full flex items-center justify-center gap-2 text-brand-primary hover:text-brand-primaryDark font-semibold py-3 px-4 rounded-xl border border-brand-primary/20 hover:bg-brand-primaryLight dark:hover:bg-dark-primaryLight transition-all"
                >
                  <RotateCcw className="w-4 h-4" />
                  Changed your mind? Re-subscribe
                </button>
                <Link
                  to="/"
                  className="w-full flex items-center justify-center gap-2 text-brand-textLight dark:text-dark-textLight hover:text-brand-text dark:hover:text-dark-text py-3 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Return to homepage
                </Link>
              </div>
            </motion.div>
          )}

          {/* Resubscribed State */}
          {pageState === 'resubscribed' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg text-center"
            >
              <div className="w-16 h-16 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-full flex items-center justify-center mx-auto mb-6">
                <Mail className="w-8 h-8 text-brand-primary" />
              </div>
              <h3 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                Welcome Back!
              </h3>
              <p className="text-brand-textLight dark:text-dark-textLight mb-8">
                You've been re-subscribed to Lifeline wellness emails.
                We're glad to have you back.
              </p>

              <Link
                to="/"
                className="inline-flex items-center justify-center gap-2 bg-brand-primary text-white py-3 px-8 rounded-xl font-semibold hover:bg-brand-primaryDark transition-all shadow-lg"
              >
                <ArrowLeft className="w-4 h-4" />
                Return to homepage
              </Link>
            </motion.div>
          )}

          {/* Error State */}
          {pageState === 'error' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg text-center"
            >
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                <MailX className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                Something Went Wrong
              </h3>
              <p className="text-brand-textLight dark:text-dark-textLight mb-6">
                {errorMessage}
              </p>

              <div className="space-y-3">
                <button
                  onClick={() => setPageState('form')}
                  className="w-full bg-brand-primary text-white py-3 rounded-xl font-semibold hover:bg-brand-primaryDark transition-all shadow-lg"
                >
                  Try Again
                </button>
                <Link
                  to="/contact"
                  className="w-full flex items-center justify-center gap-2 text-brand-textLight dark:text-dark-textLight hover:text-brand-text dark:hover:text-dark-text py-3 transition-colors"
                >
                  Contact support
                </Link>
              </div>
            </motion.div>
          )}
        </div>
      </section>
    </div>
  );
};

export default UnsubscribePage;
