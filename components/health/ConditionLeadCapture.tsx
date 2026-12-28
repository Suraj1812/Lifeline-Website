import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Send, Check, Loader2, Mail, User, ChevronDown } from 'lucide-react';
import { HealthCondition, CONCERN_OPTIONS } from '../../types/healthCondition';
import { AnimatedSection, premiumEase } from '../AnimatedText';
import MotionInView from '../MotionInView';
import { firestoreLeadsApi } from '../../services/firestoreLeads';
import PhoneInput from '../ui/PhoneInput';
import { captureUTMParams } from '@/services/journeySession';
import { useHumanCheck } from '@/hooks/useHumanCheck';
import HumanCheckField from '@/components/ui/HumanCheckField';

interface ConditionLeadCaptureProps {
  condition: HealthCondition;
}

interface FormData {
  name: string;
  email: string;
  phone: string;
  concern: string;
  whatsappOptIn: boolean;
}

const ConditionLeadCapture: React.FC<ConditionLeadCaptureProps> = ({ condition }) => {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    email: '',
    phone: '',
    concern: condition.id,
    whatsappOptIn: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errors, setErrors] = useState<Partial<FormData>>({});
  const humanCheck = useHumanCheck();
  const formRef = useRef<HTMLFormElement>(null);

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

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);

    // Cloudflare Turnstile: the server decides. A block keeps the typed text and shows ways to reach us.
    const check = await humanCheck.verify();
    if (!check.ok) {
      setIsSubmitting(false);
      return;
    }

    try {
      // Parse name into first/last
      const nameParts = formData.name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      // Save lead to CRM (matches by phone first, then email)
      const utmParams = captureUTMParams();
      await firestoreLeadsApi.createOrUpdateByPhoneOrEmail({
        firstName,
        lastName,
        email: formData.email,
        phone: formData.phone || undefined,
        source: 'health-condition',
        sourceDetail: condition.title,
        healthCondition: condition.id,
        concern: formData.concern,
        pageUrl: window.location.href,
        ...utmParams,
        stage: 'new',
        stageChangedAt: new Date().toISOString(),
        temperature: 'hot',
        score: 65, // High score for health condition interest
        tags: [`condition:${condition.id}`, 'source:website'],
        followUpCount: 0,
        whatsappOptIn: formData.whatsappOptIn,
      }, { markInquiry: true });

      setIsSubmitted(true);
    } catch (error) {
      console.error('Error saving lead:', error);
      // Still show success to user even if CRM fails
      setIsSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name as keyof FormData]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  if (isSubmitted) {
    return (
      <section className="py-20 px-4 bg-brand-bg dark:bg-dark-bg">
        <div className="max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-10 text-center shadow-lg"
          >
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
              style={{ backgroundColor: condition.color + '20' }}
            >
              <Check size={32} style={{ color: condition.color }} />
            </div>
            <h3 className="text-2xl font-bold text-brand-text dark:text-dark-text mb-2">
              Thank You!
            </h3>
            <p className="text-brand-textLight dark:text-dark-textLight mb-4">
              We've received your information and a Care Partner will reach out within 24 hours with personalized guidance for your {condition.title.toLowerCase()} journey.
            </p>
            <p className="text-sm text-brand-textLight dark:text-dark-textLight">
              Check your email for a confirmation and helpful resources.
            </p>
          </motion.div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-20 px-4 bg-brand-bg dark:bg-dark-bg">
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left - Text Content */}
          <AnimatedSection>
            <MotionInView
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: premiumEase }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6"
              style={{ backgroundColor: condition.color + '20' }}
            >
              <Mail className="w-4 h-4" style={{ color: condition.color }} />
              <span className="text-sm font-semibold" style={{ color: condition.color }}>
                Get Personalized Help
              </span>
            </MotionInView>

            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
              {condition.leadCaptureHeadline}
            </h2>

            <p className="text-lg text-brand-textLight dark:text-dark-textLight mb-6">
              {condition.leadCaptureDescription}
            </p>

            <ul className="space-y-3">
              {[
                'Personalized program recommendations',
                'Answer to your specific questions',
                'Understanding of our approach',
                'No pressure, just guidance',
              ].map((item, idx) => (
                <MotionInView
                  as="li"
                  key={idx}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 * idx, duration: 0.5 }}
                  className="flex items-center gap-3 text-brand-text dark:text-dark-text"
                >
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: condition.color + '20' }}
                  >
                    <Check size={12} style={{ color: condition.color }} />
                  </div>
                  {item}
                </MotionInView>
              ))}
            </ul>
          </AnimatedSection>

          {/* Right - Form */}
          <AnimatedSection delay={0.2}>
            <MotionInView
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: premiumEase }}
              className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg border border-brand-text/5 dark:border-dark-border"
            >
              <form ref={formRef} onSubmit={handleSubmit} onFocusCapture={humanCheck.start} className="space-y-5">
                {/* Name */}
                <div>
                  <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                    Full Name *
                  </label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-textLight" />
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Your name"
                      className={`w-full pl-12 pr-4 py-3 rounded-xl border ${
                        errors.name ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
                      } bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
                    />
                  </div>
                  {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-textLight" />
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="your@email.com"
                      className={`w-full pl-12 pr-4 py-3 rounded-xl border ${
                        errors.email ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
                      } bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
                    />
                  </div>
                  {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
                </div>

                {/* Phone */}
                <PhoneInput
                  value={formData.phone}
                  onChange={(phone) => setFormData(prev => ({ ...prev, phone }))}
                  label="Phone (Optional)"
                />

                {/* Concern Dropdown */}
                <div>
                  <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                    Primary Concern
                  </label>
                  <div className="relative">
                    <select
                      name="concern"
                      value={formData.concern}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text appearance-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all pr-10"
                    >
                      {CONCERN_OPTIONS.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-textLight pointer-events-none" />
                  </div>
                </div>

                {/* Hidden field for condition tracking */}
                <input type="hidden" name="conditionId" value={condition.id} />

                {/* WhatsApp Opt-in */}
                <label className="flex items-center gap-3 text-sm text-brand-text dark:text-dark-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.whatsappOptIn}
                    onChange={(e) => setFormData(prev => ({ ...prev, whatsappOptIn: e.target.checked }))}
                    className="w-4 h-4 rounded border-brand-text/20 text-brand-primary focus:ring-brand-primary/20"
                  />
                  <span>I'd like to receive updates via WhatsApp</span>
                </label>

                {/* Submit Button */}
                <motion.button
                  type="submit"
                  disabled={isSubmitting}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full py-4 rounded-xl font-semibold text-white flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all disabled:opacity-70"
                  style={{ backgroundColor: condition.color }}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      {humanCheck.isInteractive ? 'Waiting for the check below…' : 'Sending...'}
                    </>
                  ) : (
                    <>
                      Get Personalized Guidance
                      <Send size={16} />
                    </>
                  )}
                </motion.button>
                <HumanCheckField check={humanCheck} variant="form" onRetry={() => formRef.current?.requestSubmit()} draftText={`About: ${condition.title}`} />

                <p className="text-xs text-center text-brand-textLight dark:text-dark-textLight">
                  By submitting, you agree to receive communications from Lifeline Wellness Institute.
                </p>
              </form>
            </MotionInView>
          </AnimatedSection>
        </div>
      </div>
    </section>
  );
};

export default ConditionLeadCapture;
