import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Heart, Loader2, Mail } from 'lucide-react';
import { donationsApi, type DonationStatus } from '@/services/api';

const MAX_POLLS = 15;
const POLL_INTERVAL_MS = 2000;
const NETWORK_RETRY_LIMIT = 3;

type ViewState =
   | { kind: 'loading' }
   | { kind: 'succeeded'; data: DonationStatus }
   | { kind: 'fallback' };

const DonateSuccessPage: React.FC = () => {
   const [searchParams] = useSearchParams();
   const sessionId = searchParams.get('session_id');
   const [state, setState] = useState<ViewState>({ kind: 'loading' });
   const cancelledRef = useRef(false);

   useEffect(() => {
      cancelledRef.current = false;
      if (!sessionId) {
         setState({ kind: 'fallback' });
         return;
      }

      let pollCount = 0;
      let networkFailures = 0;

      const poll = async () => {
         if (cancelledRef.current) return;

         try {
            const data = await donationsApi.getStatus(sessionId);
            networkFailures = 0;

            if (data.status === 'succeeded') {
               if (!cancelledRef.current) setState({ kind: 'succeeded', data });
               return;
            }
         } catch {
            networkFailures += 1;
            if (networkFailures > NETWORK_RETRY_LIMIT) {
               if (!cancelledRef.current) setState({ kind: 'fallback' });
               return;
            }
         }

         pollCount += 1;
         if (pollCount >= MAX_POLLS) {
            if (!cancelledRef.current) setState({ kind: 'fallback' });
            return;
         }

         setTimeout(poll, POLL_INTERVAL_MS);
      };

      poll();

      return () => {
         cancelledRef.current = true;
      };
   }, [sessionId]);

   return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
         <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="max-w-xl w-full bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-3xl p-8 md:p-10 text-center shadow-sm"
         >
            {state.kind === 'loading' && (
               <>
                  <Loader2 className="w-10 h-10 text-brand-primary mx-auto animate-spin" />
                  <h1 className="text-2xl font-bold mt-5 text-brand-text dark:text-dark-text">
                     Finalizing your donation…
                  </h1>
                  <p className="text-brand-textLight dark:text-dark-textLight mt-2">
                     This usually takes just a few seconds.
                  </p>
               </>
            )}

            {state.kind === 'succeeded' && <SucceededView data={state.data} />}

            {state.kind === 'fallback' && <FallbackView />}
         </motion.div>
      </div>
   );
};

const SucceededView: React.FC<{ data: DonationStatus }> = ({ data }) => {
   const amountUsd = (data.amountCents / 100).toFixed(2);
   const isMonthly = data.mode === 'monthly';

   return (
      <>
         <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/30 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-green-600 dark:text-green-400" />
         </div>
         <h1 className="text-2xl md:text-3xl font-bold mt-5 text-brand-text dark:text-dark-text">
            Thank you{data.donorName ? `, ${data.donorName.split(' ')[0]}` : ''}.
         </h1>
         <p className="text-brand-textLight dark:text-dark-textLight mt-3 text-base">
            Your {isMonthly ? 'monthly ' : ''}donation of{' '}
            <span className="font-semibold text-brand-text dark:text-dark-text">
               ${amountUsd}
               {isMonthly ? '/month' : ''}
            </span>{' '}
            powers the mission.
         </p>
         <div className="mt-6 flex items-center justify-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
            <Heart size={14} className="text-brand-primary" />
            <span>Keeping Lifeline free for everyone who needs it.</span>
         </div>
         <p className="text-xs text-brand-textLight dark:text-dark-textLight mt-4">
            A receipt is on its way to your inbox.
         </p>
         <div className="mt-8">
            <Link
               to="/"
               className="inline-flex items-center justify-center bg-brand-primary hover:bg-brand-accent text-white px-6 py-3 rounded-full font-semibold text-sm transition-all"
            >
               Back to home
            </Link>
         </div>
      </>
   );
};

const FallbackView: React.FC = () => (
   <>
      <div className="w-14 h-14 rounded-full bg-brand-primary/10 mx-auto flex items-center justify-center">
         <Mail className="w-7 h-7 text-brand-primary" />
      </div>
      <h1 className="text-2xl font-bold mt-5 text-brand-text dark:text-dark-text">
         Your payment was received.
      </h1>
      <p className="text-brand-textLight dark:text-dark-textLight mt-3">
         Your receipt email is on its way. If you don't see it within 10 minutes,
         please email <a href="mailto:cs@atlifeline.org" className="text-brand-primary">cs@atlifeline.org</a>.
      </p>
      <div className="mt-8">
         <Link
            to="/"
            className="inline-flex items-center justify-center bg-brand-primary hover:bg-brand-accent text-white px-6 py-3 rounded-full font-semibold text-sm transition-all"
         >
            Back to home
         </Link>
      </div>
   </>
);

export default DonateSuccessPage;
