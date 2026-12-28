import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Send, Check, Loader2 } from 'lucide-react';
import { firestoreLeadsApi } from '../../services/firestoreLeads';
import { validatePhoneNumber } from '../../services/phoneValidation';
import PhoneInput from '../ui/PhoneInput';
import { captureUTMParams } from '@/services/journeySession';
import { useFormTracking } from '@/hooks/useFormTracking';
import { useHumanCheck } from '@/hooks/useHumanCheck';
import HumanCheckField from '@/components/ui/HumanCheckField';

interface FormData {
    name: string;
    email: string;
    phone: string;
    whatsappOptIn: boolean;
}

// Bots typically submit instantly; require a minimum dwell time before accepting.
const MIN_FILL_MS = 2000;

/**
 * "Prefer we reach out?" lead-capture form for the Care Partner page.
 *
 * Creates a `care-partner` lead via the same proven path the Contact page uses
 * (source: 'contact-form'), so the deployed staff-notification + customer
 * auto-response emails fire. Distinguished in the CRM by contactType + tags.
 *
 * Spam guards (client-side, no backend): a hidden honeypot field and a 2s
 * time-trap. Either tripped → silent success, no Firestore write.
 */
const CarePartnerLeadForm: React.FC = () => {
    const [formData, setFormData] = useState<FormData>({ name: '', email: '', phone: '', whatsappOptIn: false });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
    const honeypotRef = useRef<HTMLInputElement>(null);
    const mountedAt = useRef<number>(0);
    const humanCheck = useHumanCheck();
    const formRef = useRef<HTMLFormElement>(null);

    useEffect(() => {
        mountedAt.current = Date.now();
    }, []);

    const {
        trackFormSubmitSuccess,
        trackFormSubmitError,
        trackLeadGenerated,
        getFieldFocusHandler,
    } = useFormTracking({ formName: 'Care Partner Form', formId: 'care-partner-form' });

    const validateForm = (): boolean => {
        const newErrors: Partial<Record<keyof FormData, string>> = {};
        if (!formData.name.trim()) newErrors.name = 'Name is required';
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
                if (!result.isValid && result.error) newErrors.phone = result.error;
            }
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Spam guards — fail silently to a success state so bots get no signal.
        const trippedHoneypot = !!honeypotRef.current?.value;
        const tooFast = Date.now() - mountedAt.current < MIN_FILL_MS;
        if (trippedHoneypot || tooFast) {
            setIsSubmitted(true);
            return;
        }

        if (!validateForm()) return;

        setIsSubmitting(true);

        // Cloudflare Turnstile: the server decides. A block keeps the typed text and shows ways to reach us.
        const check = await humanCheck.verify();
        if (!check.ok) {
            setIsSubmitting(false);
            return;
        }

        try {
            const nameParts = formData.name.trim().split(' ');
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ') || '';
            const utmParams = captureUTMParams();

            await firestoreLeadsApi.createOrUpdate({
                firstName,
                lastName,
                email: formData.email,
                phone: formData.phone || undefined,
                source: 'contact-form', // mapped source → staff + customer emails fire
                sourceDetail: 'Care Partner page — request a callback',
                contactType: 'care-partner',
                message: 'Care Partner demo request',
                pageUrl: window.location.href,
                ...utmParams,
                stage: 'new',
                stageChangedAt: new Date().toISOString(),
                temperature: 'hot',
                score: 70,
                tags: ['type:care-partner', 'source:care-partner-page'],
                followUpCount: 0,
                whatsappOptIn: formData.whatsappOptIn,
            }, { markInquiry: true });

            setIsSubmitted(true);
            trackFormSubmitSuccess();
            trackLeadGenerated({ leadSource: 'care-partner-page' });
        } catch (error) {
            console.error('Error saving Care Partner lead:', error);
            trackFormSubmitError('Submission failed');
            // Show success even if the CRM write fails — don't block the user.
            setIsSubmitted(true);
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
                            Thanks! We'll be in touch within 24 hours.
                        </p>
                        <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                            Prefer to pick a time now? Use the scheduler to book your demo.
                        </p>
                    </div>
                </div>
            </motion.div>
        );
    }

    return (
        <div className="bg-white dark:bg-dark-bg rounded-3xl p-6 md:p-8 shadow-lg border border-brand-text/5 dark:border-dark-border">
            <h3 className="text-xl font-serif font-bold text-brand-text dark:text-dark-text mb-1">
                Prefer we reach out?
            </h3>
            <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-5">
                Leave your details and our team will call you to walk through how it works.
            </p>

            <form ref={formRef} onSubmit={handleSubmit} onFocusCapture={humanCheck.start} className="space-y-3" noValidate>
                {/* Honeypot — hidden from users, catches bots. */}
                <input
                    ref={honeypotRef}
                    type="text"
                    name="company_website"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    className="hidden"
                />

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
                            {humanCheck.isInteractive ? 'Waiting for the check below…' : 'Sending...'}
                        </>
                    ) : (
                        <>
                            Request a Callback
                            <Send size={16} />
                        </>
                    )}
                </motion.button>
                <HumanCheckField check={humanCheck} variant="form" onRetry={() => formRef.current?.requestSubmit()} draftText="I would like a Care Partner callback." />
            </form>
        </div>
    );
};

export default CarePartnerLeadForm;
