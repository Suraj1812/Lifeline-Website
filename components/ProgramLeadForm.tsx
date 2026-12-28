import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Check, Loader2, AlertCircle } from 'lucide-react';
import { firestoreLeadsApi } from '../services/firestoreLeads';
import { validatePhoneNumber } from '../services/phoneValidation';
import PhoneInput from './ui/PhoneInput';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { COLLECTIONS } from '@/services/collectionNames';
import { db } from '../services/firebase';
import { useFormTracking } from '@/hooks/useFormTracking';
import { captureUTMParams } from '@/services/journeySession';

interface ProgramLeadFormProps {
  programId: string;
  programName: string;
  variant: 'card' | 'expanded';
  source?: string;
}

interface FormData {
  name: string;
  email: string;
  phone: string;
  whatsappOptIn: boolean;
}

const ProgramLeadForm: React.FC<ProgramLeadFormProps> = ({
  programId,
  programName,
  variant,
  source = 'program-card'
}) => {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    email: '',
    phone: '',
    whatsappOptIn: false
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<FormData>>({});

  // Form tracking
  const {
    trackFormStart,
    trackFormSubmitSuccess,
    trackFormSubmitError,
    trackLeadGenerated,
    getFieldFocusHandler,
  } = useFormTracking({
    formName: `Program Interest - ${programName}`,
    formId: `program-interest-${programId}`,
  });

  const validateForm = (): boolean => {
    const newErrors: Partial<FormData> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else {
      const match = formData.phone.match(/^(\+\d{1,3})\s*(.*)$/);
      if (match) {
        const result = validatePhoneNumber(match[2], match[1]);
        if (!result.isValid && result.error) {
          newErrors.phone = result.error;
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // Parse name into first/last
      const nameParts = formData.name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      const utmParams = captureUTMParams();

      // Save lead to CRM (matches by phone first, then email)
      const lead = await firestoreLeadsApi.createOrUpdateByPhoneOrEmail({
        firstName,
        lastName,
        email: formData.email,
        phone: formData.phone,
        source: 'program-interest',
        sourceDetail: programName,
        programInterest: programId,
        pageUrl: window.location.href,
        ...utmParams,
        stage: 'new',
        stageChangedAt: new Date().toISOString(),
        temperature: 'hot',
        score: 70, // High score for direct program interest
        tags: [`program:${programId}`, 'source:website'],
        followUpCount: 0,
        whatsappOptIn: formData.whatsappOptIn,
      }, { markInquiry: true });

      // Create form submission record to trigger automations (email, etc.)
      if (db) {
        try {
          await addDoc(collection(db, COLLECTIONS.formSubmissions), {
            formId: `program-interest-${programId}`,
            formName: `Program Interest: ${programName}`,
            data: {
              name: formData.name,
              firstName,
              lastName,
              email: formData.email,
              phone: formData.phone,
              programId,
              programName,
              whatsappOptIn: formData.whatsappOptIn,
            },
            status: 'complete',
            submittedAt: Timestamp.now(),
            submitterEmail: formData.email,
            leadId: lead.id,
            utmSource: utmParams.utmSource || null,
            utmMedium: utmParams.utmMedium || null,
            utmCampaign: utmParams.utmCampaign || null,
          });
        } catch (formError) {
          // Log but don't fail - lead was already created
          console.error('Error creating form submission for automation:', formError);
        }
      }

      setIsSubmitted(true);

      // Track successful form submission and lead generation
      trackFormSubmitSuccess();
      trackLeadGenerated({
        leadSource: source,
        programName,
      });
    } catch (error) {
      console.error('Error saving lead:', error);
      setSubmitError('Something went wrong. Please try again or contact us directly.');
      trackFormSubmitError('Submission failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name as keyof FormData]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  if (submitError) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`${
          variant === 'card'
            ? 'bg-red-50 dark:bg-red-900/20 rounded-xl p-4'
            : 'bg-red-50 dark:bg-red-900/20 rounded-2xl p-6'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
            <AlertCircle size={20} className="text-white" />
          </div>
          <div>
            <p className="font-semibold text-red-800 dark:text-red-200">
              Oops! Something went wrong.
            </p>
            <p className="text-sm text-red-600 dark:text-red-300">
              {submitError}
            </p>
            <button
              onClick={() => setSubmitError(null)}
              className="text-sm text-red-700 dark:text-red-200 underline mt-1"
            >
              Try again
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  if (isSubmitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`${
          variant === 'card'
            ? 'bg-brand-primary/10 dark:bg-brand-primary/20 rounded-xl p-4'
            : 'bg-brand-primaryLight dark:bg-dark-primaryLight rounded-2xl p-6'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand-primary rounded-full flex items-center justify-center flex-shrink-0">
            <Check size={20} className="text-white" />
          </div>
          <div>
            <p className="font-semibold text-brand-text dark:text-dark-text">
              Thanks! We'll be in touch within 24 hours.
            </p>
            <p className="text-sm text-brand-textLight dark:text-dark-textLight">
              Check your email for more details about {programName}.
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  // Card variant - compact inline form (for light backgrounds)
  if (variant === 'card') {
    return (
      <form onSubmit={handleSubmit} className="mt-4 pt-4 border-t border-brand-text/10 dark:border-dark-border">
        <p className="text-xs font-medium text-brand-textLight dark:text-dark-textLight mb-3">Get info about {programName}</p>
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                onFocus={getFieldFocusHandler()}
                placeholder="Your name *"
                className={`w-full px-3 py-2.5 rounded-lg bg-brand-bg dark:bg-dark-bg border ${
                  errors.name ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
                } text-brand-text dark:text-dark-text placeholder-brand-textLight/60 dark:placeholder-dark-textLight/60 text-sm focus:outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 transition-all`}
              />
              {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
            </div>
            <div>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="your@email.com *"
                className={`w-full px-3 py-2.5 rounded-lg bg-brand-bg dark:bg-dark-bg border ${
                  errors.email ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
                } text-brand-text dark:text-dark-text placeholder-brand-textLight/60 dark:placeholder-dark-textLight/60 text-sm focus:outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 transition-all`}
              />
              {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
            </div>
          </div>
          <PhoneInput
            value={formData.phone}
            onChange={(phone) => setFormData(prev => ({ ...prev, phone }))}
            required
            label=""
          />
          {errors.phone && <p className="text-xs text-red-500 mt-1">{errors.phone}</p>}
          <label className="flex items-center gap-2 text-xs text-brand-textLight dark:text-dark-textLight cursor-pointer">
            <input
              type="checkbox"
              checked={formData.whatsappOptIn}
              onChange={(e) => setFormData(prev => ({ ...prev, whatsappOptIn: e.target.checked }))}
              className="w-4 h-4 rounded border-brand-text/20 text-brand-primary focus:ring-brand-primary/20"
            />
            <span>I'd like to receive updates via WhatsApp</span>
          </label>
          <motion.button
            type="submit"
            disabled={isSubmitting}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="w-full py-2.5 bg-brand-primary text-white rounded-lg font-semibold text-sm flex items-center justify-center gap-2 hover:bg-brand-primaryDark transition-all disabled:opacity-70 shadow-sm"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Sending...
              </>
            ) : (
              <>
                Get Info
                <Send size={14} />
              </>
            )}
          </motion.button>
        </div>
      </form>
    );
  }

  // Expanded variant - used below card or in modal
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-brand-bg dark:bg-dark-bgTertiary rounded-2xl p-6 border border-brand-text/10 dark:border-dark-border"
    >
      <h4 className="font-semibold text-brand-text dark:text-dark-text mb-1">
        Interested in {programName}?
      </h4>
      <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-4">
        Leave your details and we'll send you more information.
      </p>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            onFocus={getFieldFocusHandler()}
            placeholder="Full Name *"
            className={`w-full px-4 py-3 rounded-xl border ${
              errors.name ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
            } bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
          />
          {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
        </div>

        <div>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="Email Address *"
            className={`w-full px-4 py-3 rounded-xl border ${
              errors.email ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
            } bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
          />
          {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
        </div>

        <div>
          <PhoneInput
            value={formData.phone}
            onChange={(phone) => setFormData(prev => ({ ...prev, phone }))}
            required
            label=""
          />
          {errors.phone && <p className="text-xs text-red-500 mt-1">{errors.phone}</p>}
        </div>

        <label className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight cursor-pointer">
          <input
            type="checkbox"
            checked={formData.whatsappOptIn}
            onChange={(e) => setFormData(prev => ({ ...prev, whatsappOptIn: e.target.checked }))}
            className="w-4 h-4 rounded border-brand-text/20 text-brand-primary focus:ring-brand-primary/20"
          />
          <span>I'd like to receive updates via WhatsApp</span>
        </label>

        <motion.button
          type="submit"
          disabled={isSubmitting}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="w-full bg-brand-primary text-white py-3 rounded-xl font-semibold flex items-center justify-center gap-2 shadow-lg hover:bg-brand-primaryDark transition-all disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Sending...
            </>
          ) : (
            <>
              Send Me Details
              <Send size={16} />
            </>
          )}
        </motion.button>
      </form>
    </motion.div>
  );
};

export default ProgramLeadForm;
