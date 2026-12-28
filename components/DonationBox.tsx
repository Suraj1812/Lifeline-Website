import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, Loader2 } from 'lucide-react';
import { donationsApi } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import {
  trackDonationFrequencySelected,
  trackDonationAmountSelected,
  trackDonationInitiated,
} from '@/services/analytics';

const PRESET_AMOUNTS = [10, 25, 50, 100];

type DonationMode = 'one_time' | 'monthly';

const DonationBox: React.FC = () => {
   const toast = useToast();
   const [mode, setMode] = useState<DonationMode>('one_time');
   const [selectedPreset, setSelectedPreset] = useState<number | null>(25);
   const [customAmount, setCustomAmount] = useState<string>('');
   const [submitting, setSubmitting] = useState(false);

   const effectiveAmount = selectedPreset ?? (customAmount ? Number(customAmount) : 0);
   const isValidAmount =
      Number.isFinite(effectiveAmount) && effectiveAmount >= 1 && effectiveAmount <= 10000;

   const handlePresetClick = (amount: number) => {
      setSelectedPreset(amount);
      setCustomAmount('');
      trackDonationAmountSelected(amount, 'preset');
   };

   const handleCustomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value.replace(/[^0-9]/g, '');
      setCustomAmount(value);
      setSelectedPreset(null);
      const numeric = value ? Number(value) : 0;
      // Only fire when there's a valid non-zero amount typed; debouncing via
      // existence-of-value avoids per-keystroke flood for empty input.
      if (numeric > 0) {
         trackDonationAmountSelected(numeric, 'custom');
      }
   };

   const handleModeChange = (next: DonationMode) => {
      setMode(next);
      trackDonationFrequencySelected(next);
   };

   const handleDonate = async () => {
      if (!isValidAmount) {
         toast.error('Please enter an amount', 'Donation must be between $1 and $10,000.');
         return;
      }
      setSubmitting(true);
      try {
         trackDonationInitiated(effectiveAmount, mode);
         const { url } = await donationsApi.createCheckoutSession({
            amountCents: Math.round(effectiveAmount * 100),
            mode,
         });
         if (url) {
            window.location.href = url;
         } else {
            toast.error('Something went wrong', 'Please try again in a moment.');
            setSubmitting(false);
         }
      } catch (err) {
         const message = err instanceof Error ? err.message : 'Please try again.';
         toast.error('Could not start donation', message);
         setSubmitting(false);
      }
   };

   return (
      <motion.div
         initial={{ opacity: 0, y: 16 }}
         whileInView={{ opacity: 1, y: 0 }}
         viewport={{ once: true, margin: '-40px' }}
         transition={{ duration: 0.4 }}
         className="mt-12 mb-4 border border-white/10 rounded-2xl p-6 md:p-7 bg-white/[0.03]"
      >
         <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
            <div className="md:max-w-xs">
               <div className="flex items-center gap-2 mb-2">
                  <Heart size={16} className="text-brand-primary" />
                  <h3 className="text-base font-semibold tracking-tight">Support our mission</h3>
               </div>
               <p className="text-white/60 text-sm leading-relaxed">
                  Keep Lifeline free for everyone who needs it.
               </p>
            </div>

            <div className="flex-1 md:max-w-md">
               {/* Mode toggle */}
               <div
                  role="radiogroup"
                  aria-label="Donation frequency"
                  className="inline-flex p-1 bg-white/5 border border-white/10 rounded-full text-xs mb-4"
               >
                  <button
                     type="button"
                     role="radio"
                     aria-checked={mode === 'one_time'}
                     onClick={() => handleModeChange('one_time')}
                     className={`px-4 py-1.5 rounded-full transition-colors ${
                        mode === 'one_time'
                           ? 'bg-brand-primary text-white'
                           : 'text-white/60 hover:text-white'
                     }`}
                  >
                     One-time
                  </button>
                  <button
                     type="button"
                     role="radio"
                     aria-checked={mode === 'monthly'}
                     onClick={() => handleModeChange('monthly')}
                     className={`px-4 py-1.5 rounded-full transition-colors ${
                        mode === 'monthly'
                           ? 'bg-brand-primary text-white'
                           : 'text-white/60 hover:text-white'
                     }`}
                  >
                     Monthly
                  </button>
               </div>

               {/* Amount presets + custom */}
               <div className="flex flex-wrap items-center gap-2 mb-4">
                  {PRESET_AMOUNTS.map((amt) => (
                     <button
                        key={amt}
                        type="button"
                        onClick={() => handlePresetClick(amt)}
                        className={`px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                           selectedPreset === amt
                              ? 'bg-brand-primary border-brand-primary text-white'
                              : 'bg-transparent border-white/20 text-white/80 hover:border-white/40'
                        }`}
                     >
                        ${amt}
                     </button>
                  ))}
                  <div className="flex items-center">
                     <span
                        className={`pl-3 pr-1 py-2 text-sm text-white/60 border border-r-0 rounded-l-full ${
                           selectedPreset === null && customAmount
                              ? 'border-brand-primary'
                              : 'border-white/20'
                        }`}
                     >
                        $
                     </span>
                     <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={customAmount}
                        onChange={handleCustomChange}
                        placeholder="Custom"
                        aria-label="Custom amount in USD"
                        className={`w-24 pr-3 py-2 bg-transparent text-sm text-white placeholder-white/30 border rounded-r-full focus:outline-none focus:ring-1 focus:ring-brand-primary/60 ${
                           selectedPreset === null && customAmount
                              ? 'border-brand-primary border-l-0'
                              : 'border-white/20 border-l-0'
                        }`}
                     />
                  </div>
               </div>

               <div>
                  <motion.button
                     type="button"
                     onClick={handleDonate}
                     disabled={submitting || !isValidAmount}
                     whileHover={submitting || !isValidAmount ? undefined : { scale: 1.02 }}
                     whileTap={submitting || !isValidAmount ? undefined : { scale: 0.98 }}
                     className="inline-flex items-center justify-center gap-2 bg-brand-primary hover:bg-brand-accent disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-full font-semibold text-sm transition-all"
                  >
                     {submitting ? (
                        <>
                           <Loader2 size={16} className="animate-spin" />
                           Starting checkout…
                        </>
                     ) : (
                        <>Donate{mode === 'monthly' ? ' monthly' : ''}</>
                     )}
                  </motion.button>
               </div>
            </div>
         </div>
      </motion.div>
   );
};

export default DonationBox;
