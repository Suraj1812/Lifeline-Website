import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Check, Loader2, AlertCircle } from 'lucide-react';
import { firestoreLeadsApi } from '@/services/firestoreLeads';
import { validatePhoneNumber } from '@/services/phoneValidation';
import PhoneInput from '@/components/ui/PhoneInput';
import { collection, addDoc, query, where, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { COLLECTIONS } from '@/services/collectionNames';
import { captureUTMParams } from '@/services/journeySession';
import { validateEmail } from '@/services/validateEmailAddress';
import { trackWorkshopSubscribeSubmitted, clarity } from '@/services/analytics';
import {
  checkWorkshopEmail,
  workshopEmailMessage,
  workshopEmailSuggestionLabel,
  WORKSHOP_FORM_ERROR_SUMMARY,
} from '@/services/workshopEmailCheck';

interface FormData {
  name: string;
  email: string;
  phone: string;
  whatsappOptIn: boolean;
}

interface Props {
  /**
   * True when a panel around the form already supplies the card and the heading.
   * The form then draws no card of its own, no heading and no intro line.
   */
  embedded?: boolean;
}

export default function WorkshopSubscribeForm({ embedded = false }: Props) {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    email: '',
    phone: '',
    whatsappOptIn: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const revealAfterRenderRef = useRef<HTMLElement | null>(null);
  const hasErrors = Object.values(errors).some(Boolean);

  useEffect(() => {
    const el = revealAfterRenderRef.current;
    if (!el) return;
    revealAfterRenderRef.current = null;
    const id = window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
    return () => window.clearTimeout(id);
  }, [errors]);

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof FormData, string>> = {};
    let suggestion: string | null = null;

    if (!formData.name.trim()) {
      newErrors.name = 'Escribe tu nombre · Name is required';
    }

    // Phase 1F: stricter client-side validation (disposable domains, common typo suggestions,
    // reserved TLDs). Backend repeats the check, so validateEmail() still decides what passes.
    // checkWorkshopEmail() only explains why it failed (accent, space, comma…) in both languages.
    if (!validateEmail(formData.email).valid) {
      const diagnosis = checkWorkshopEmail(formData.email);
      const reason = diagnosis.ok === false ? diagnosis.reason : 'syntax';
      suggestion = diagnosis.ok === false ? diagnosis.suggestion ?? null : null;
      newErrors.email = workshopEmailMessage(reason, suggestion ?? undefined);
      clarity.setTag('wk_form_error', `subscribe_${reason}`);
    }

    if (formData.phone.trim()) {
      const match = formData.phone.match(/^(\+\d{1,3})\s*(.*)$/);
      if (match) {
        const result = validatePhoneNumber(match[2], match[1]);
        if (!result.isValid && result.error) {
          newErrors.phone = result.error;
        }
      }
    }

    setErrors(newErrors);
    setEmailSuggestion(suggestion);
    // Bring the first problem into view while still inside the tap, so iOS honours it, and once
    // more after the red message renders (see the effect below).
    const reveal = (el: HTMLElement | null) => {
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      revealAfterRenderRef.current = el;
    };
    if (newErrors.name) { nameRef.current?.focus(); reveal(nameRef.current); }
    else if (newErrors.email) { emailRef.current?.focus(); reveal(emailRef.current); }
    else if (newErrors.phone) reveal(phoneRef.current);
    return Object.keys(newErrors).length === 0;
  };

  const applySuggestedEmail = () => {
    if (!emailSuggestion) return;
    setFormData(prev => ({ ...prev, email: emailSuggestion }));
    setErrors(prev => ({ ...prev, email: undefined }));
    setEmailSuggestion(null);
    emailRef.current?.focus();
  };

  const getOrCreateSubscriberList = async (): Promise<string | undefined> => {
    if (!db) return undefined;
    try {
      const q = query(
        collection(db, COLLECTIONS.leadLists),
        where('name', '==', 'Workshop Subscribers')
      );
      const snap = await getDocs(q);
      if (!snap.empty) return snap.docs[0].id;

      const docRef = await addDoc(collection(db, COLLECTIONS.leadLists), {
        name: 'Workshop Subscribers',
        description: 'Leads who subscribed to workshop notifications',
        color: '#8b5cf6',
        leadCount: 0,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      return docRef.id;
    } catch (err) {
      console.error('Error getting/creating Workshop Subscribers list:', err);
      return undefined;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const email = formData.email.trim().toLowerCase();
      const nameParts = formData.name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      const listId = await getOrCreateSubscriberList();

      const utmParams = captureUTMParams();
      const lead = await firestoreLeadsApi.createOrUpdateByPhoneOrEmail({
        firstName,
        lastName,
        email,
        phone: formData.phone || undefined,
        source: 'workshop-subscription',
        sourceDetail: 'Workshop notification subscription',
        pageUrl: window.location.href,
        pipeline: 'program',
        stage: 'new',
        stageChangedAt: new Date().toISOString(),
        temperature: 'warm',
        score: 50,
        // Lists → Tags (Phase 7): mirror the "Workshop Subscribers" list as a tag.
        tags: ['workshop-subscriber', 'source:website', 'List: Workshop Subscribers'],
        followUpCount: 0,
        whatsappOptIn: formData.whatsappOptIn,
        ...utmParams,
        ...(listId ? { listId } : {}),
      });

      // Create form submission record to trigger automations
      if (db) {
        try {
          await addDoc(collection(db, COLLECTIONS.formSubmissions), {
            formId: 'workshop-subscription',
            formName: 'Workshop Subscription',
            data: {
              name: formData.name,
              firstName,
              lastName,
              email,
              phone: formData.phone,
              whatsappOptIn: formData.whatsappOptIn,
            },
            status: 'complete',
            submittedAt: Timestamp.now(),
            submitterEmail: email,
            leadId: lead.id,
          });
        } catch (formError) {
          console.error('Error creating form submission for automation:', formError);
        }
      }

      trackWorkshopSubscribeSubmitted('workshop-subscription');
      setIsSubmitted(true);
    } catch (error) {
      console.error('Error saving workshop subscription:', error);
      setSubmitError('Something went wrong. Please try again.');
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
    if (name === 'email') setEmailSuggestion(null);
  };

  if (submitError) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-red-50 dark:bg-red-900/20 rounded-2xl p-6"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
            <AlertCircle size={20} className="text-white" />
          </div>
          <div>
            <p className="font-semibold text-red-800 dark:text-red-200">
              Oops! Something went wrong.
            </p>
            <p className="text-sm text-red-600 dark:text-red-300">{submitError}</p>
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
        className="bg-brand-primaryLight dark:bg-dark-primaryLight rounded-2xl p-6"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand-primary rounded-full flex items-center justify-center flex-shrink-0">
            <Check size={20} className="text-white" />
          </div>
          <div>
            <p className="font-semibold text-brand-text dark:text-dark-text">
              You're subscribed!
            </p>
            <p className="text-sm text-brand-textLight dark:text-dark-textLight">
              We'll notify you when new workshops are announced.
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={embedded ? undefined : 'bg-brand-bg dark:bg-dark-bgTertiary rounded-2xl p-6 border border-brand-text/10 dark:border-dark-border'}
    >
      {!embedded && (
        <>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 bg-brand-primary/10 dark:bg-brand-accent/10 rounded-xl flex items-center justify-center">
              <Bell size={18} className="text-brand-primary dark:text-brand-accent" />
            </div>
            <h3 className="font-semibold text-brand-text dark:text-dark-text">
              Get Workshop Notifications
            </h3>
          </div>
          <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-4">
            Subscribe to be the first to know when we announce new workshops.
          </p>
        </>
      )}

      {/* noValidate: the browser's own email check blocked the form silently. validateForm() always says why. */}
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div>
          <input
            ref={nameRef}
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Full Name *"
            className={`w-full px-4 py-3 rounded-xl border ${
              errors.name ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
            } bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
          />
          {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
        </div>

        <div>
          <input
            ref={emailRef}
            type="email"
            inputMode="email"
            autoComplete="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="Email Address *"
            aria-invalid={errors.email ? true : undefined}
            className={`w-full px-4 py-3 rounded-xl border ${
              errors.email ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
            } bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
          />
          {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
          {errors.email && emailSuggestion && (
            <button
              type="button"
              onClick={applySuggestedEmail}
              className="mt-1.5 text-xs font-semibold text-brand-primary dark:text-brand-accent underline underline-offset-2"
            >
              {workshopEmailSuggestionLabel(emailSuggestion)}
            </button>
          )}
        </div>

        <div ref={phoneRef}>
          <PhoneInput
            value={formData.phone}
            onChange={(phone) => setFormData(prev => ({ ...prev, phone }))}
            label=""
            placeholder="Phone (optional)"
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

        {hasErrors && (
          <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
            {WORKSHOP_FORM_ERROR_SUMMARY}
          </p>
        )}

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
              Subscribing...
            </>
          ) : (
            <>
              <Bell size={16} />
              Subscribe to Workshops
            </>
          )}
        </motion.button>
      </form>
    </motion.div>
  );
}
