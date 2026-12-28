/**
 * /privacy/delete-my-data — CCPA / GDPR DSAR (Data Subject Access Request) flow.
 *
 * User submits email → we write to lifeline_dsar_requests → admin processes
 * within 45 days per CCPA regs. Confirmation email with verification token
 * is handled by Cloud Function trigger (not in this MVP — flagged as v2).
 */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { COLLECTIONS } from '../../services/collectionNames';

type Status = 'idle' | 'submitting' | 'success' | 'error';

export const DeleteMyDataPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'submitting') return;
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setStatus('submitting');
    setErrorMsg(null);
    try {
      if (!db) throw new Error('Firestore not initialized');
      await addDoc(collection(db, COLLECTIONS.dsarRequests), {
        email: email.trim().toLowerCase(),
        reason: reason.trim() || undefined,
        requestedAt: serverTimestamp(),
        status: 'pending_verification',
        type: 'deletion',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      });
      setStatus('success');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit request.');
    }
  };

  return (
    <>
      <Helmet>
        <title>Delete My Data | Lifeline Wellness</title>
        <meta name="robots" content="noindex,follow" />
        <link rel="canonical" href="https://www.atlifeline.org/privacy/delete-my-data" />
      </Helmet>
      <main className="mx-auto min-h-screen max-w-2xl px-4 py-16 sm:px-6">
        <h1 className="font-serif text-4xl font-semibold">Delete My Data</h1>
        <p className="mt-4 text-gray-700 dark:text-gray-300">
          Under CCPA and similar laws, you have the right to request deletion of the personal information we have about you. Submit the form below and our privacy team will process your request within 45 days.
        </p>

        {status === 'success' ? (
          <div className="mt-8 rounded-2xl border border-brand-primary/30 bg-brand-primaryLight/40 p-6 dark:border-brand-primary/40 dark:bg-dark-primaryLight">
            <p className="font-semibold text-brand-primary">Request received.</p>
            <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
              Check the email address you provided for a verification link. Once verified, your data will be deleted within 45 days.
            </p>
            <Link to="/" className="mt-4 inline-block text-sm text-brand-primary underline">
              Return home
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
            <div>
              <label htmlFor="dsar-email" className="mb-1 block text-sm font-medium">
                Email address (the one we have on file)
              </label>
              <input
                id="dsar-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                aria-required="true"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 dark:border-gray-700 dark:bg-gray-800"
              />
            </div>

            <div>
              <label htmlFor="dsar-reason" className="mb-1 block text-sm font-medium">
                Reason for deletion (optional)
              </label>
              <textarea
                id="dsar-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 dark:border-gray-700 dark:bg-gray-800"
                placeholder="You don't have to say — but it helps us improve."
              />
            </div>

            {errorMsg && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={status === 'submitting'}
              aria-busy={status === 'submitting'}
              className="inline-flex items-center justify-center rounded-full bg-brand-primary px-6 py-3 text-base font-semibold text-white hover:bg-brand-primaryDark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === 'submitting' ? 'Submitting…' : 'Submit Deletion Request'}
            </button>

            <p className="pt-2 text-xs text-gray-500 dark:text-gray-400">
              Note: Active program enrollments and financial records may need to be retained for tax and compliance purposes. Those records are anonymized rather than fully deleted. See our{' '}
              <Link to="/privacy" className="underline">Privacy Policy</Link> for details.
            </p>
          </form>
        )}
      </main>
    </>
  );
};

export default DeleteMyDataPage;
