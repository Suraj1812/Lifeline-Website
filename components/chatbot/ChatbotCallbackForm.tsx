import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Phone, User, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { firestoreLeadsApi } from '@/services/firestoreLeads';
import type { CreateLeadData } from '@/types/lead';
import { captureUTMParams } from '@/services/journeySession';
import type { CallbackFormData, ChatMessage } from './types';

interface ChatbotCallbackFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  chatHistory: ChatMessage[];
}

const ChatbotCallbackForm: React.FC<ChatbotCallbackFormProps> = ({
  isOpen,
  onClose,
  onSuccess,
  chatHistory,
}) => {
  const [formData, setFormData] = useState<CallbackFormData>({
    name: '',
    phone: '',
  });
  const [errors, setErrors] = useState<Partial<CallbackFormData>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Partial<CallbackFormData> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!/^[\d\s\-+()]{7,20}$/.test(formData.phone.trim())) {
      newErrors.phone = 'Please enter a valid phone number';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Parse name into first/last name
  const parseName = (fullName: string): { firstName: string; lastName: string } => {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) {
      return { firstName: parts[0], lastName: 'Callback Request' };
    }
    const firstName = parts[0];
    const lastName = parts.slice(1).join(' ');
    return { firstName, lastName };
  };

  // Build context message from chat history
  const buildContextMessage = (): string => {
    const lastMessages = chatHistory.slice(-5);
    if (lastMessages.length === 0) {
      return 'User requested callback from chatbot widget.';
    }

    const context = lastMessages
      .map((msg) => `${msg.role === 'user' ? 'User' : 'Welly'}: ${msg.text.substring(0, 100)}${msg.text.length > 100 ? '...' : ''}`)
      .join('\n');

    return `Callback requested from chatbot. Recent conversation:\n${context}`;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const { firstName, lastName } = parseName(formData.name);

      // Create lead data
      const utmParams = captureUTMParams();
      const leadData: CreateLeadData = {
        firstName,
        lastName,
        // This form asks for a name and a phone number only, so there is no email to store.
        // It previously wrote `callback-${Date.now()}@chatbot.lifeline.local`, which made
        // every submission unique BY CONSTRUCTION — the contact could never be matched to
        // the person's real record, and the fabricated address was a live mailing hazard
        // (campaigns select on email, and .local hard-bounces, which costs sender
        // reputation). An absent email is a supported state: 1,072 production contacts
        // have none, and `emailIndexKey` correctly returns undefined so no bogus index
        // entry is written.
        email: "",
        phone: formData.phone.trim(),
        source: 'contact-form',
        sourceDetail: 'Chatbot Callback Request',
        tags: ['chatbot-callback', 'source:chatbot'],
        pipeline: 'program',
        stage: 'new',
        stageChangedAt: new Date().toISOString(),
        message: buildContextMessage(),
        pageUrl: window.location.href,
        score: 0,
        temperature: 'warm', // Callback requests indicate interest
        followUpCount: 0,
        ...utmParams,
      };

      // Match an existing contact before creating one, exactly as the sibling callback
      // form does (components/account/RequestCallbackModal.tsx). A raw create() here meant
      // a returning caller became a brand-new contact on every request.
      await firestoreLeadsApi.createOrUpdateByPhoneOrEmail(leadData, { markInquiry: true, inquiryLabelKey: 'chatbot' });

      setIsSuccess(true);

      // Close after showing success
      setTimeout(() => {
        onSuccess();
        setIsSuccess(false);
        setFormData({ name: '', phone: '' });
      }, 2000);
    } catch (error) {
      console.error('Failed to create callback request:', error);
      setSubmitError('Something went wrong. Please try again or call us directly.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle input change
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error on change
    if (errors[name as keyof CallbackFormData]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  // Handle close
  const handleClose = () => {
    if (!isSubmitting) {
      setFormData({ name: '', phone: '' });
      setErrors({});
      setSubmitError(null);
      setIsSuccess(false);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-white dark:bg-dark-bg z-10 flex flex-col rounded-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-primary to-brand-accent flex items-center justify-center">
                <Phone className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="font-semibold text-brand-text dark:text-dark-text">
                  Request Callback
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  We'll call you back soon
                </p>
              </div>
            </div>
            <button
              onClick={handleClose}
              disabled={isSubmitting}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bgSecondary transition-colors disabled:opacity-50"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          {/* Form content */}
          <div className="flex-1 overflow-y-auto p-4">
            <AnimatePresence mode="wait">
              {isSuccess ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="h-full flex flex-col items-center justify-center text-center"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', damping: 15, stiffness: 300, delay: 0.1 }}
                    className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-4"
                  >
                    <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
                  </motion.div>
                  <h4 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-2">
                    Request Received!
                  </h4>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Our team will call you shortly.
                  </p>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                    Leave your details and our wellness team will get back to you as soon as possible.
                  </p>

                  {/* Name field */}
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Your Name <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                        <User className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="Enter your full name"
                        disabled={isSubmitting}
                        className={`
                          w-full pl-10 pr-4 py-2.5 rounded-lg
                          border ${errors.name ? 'border-red-500' : 'border-gray-200 dark:border-dark-border'}
                          bg-white dark:bg-dark-bgSecondary
                          text-brand-text dark:text-dark-text
                          placeholder-gray-400 dark:placeholder-gray-500
                          focus:outline-none focus:ring-2 ${errors.name ? 'focus:ring-red-500' : 'focus:ring-brand-primary/50'}
                          disabled:opacity-50 disabled:cursor-not-allowed
                          text-sm
                        `}
                      />
                    </div>
                    {errors.name && (
                      <p className="text-xs text-red-500 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {errors.name}
                      </p>
                    )}
                  </div>

                  {/* Phone field */}
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Phone Number <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                        <Phone className="w-4 h-4" />
                      </div>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="+1 (555) 123-4567"
                        disabled={isSubmitting}
                        className={`
                          w-full pl-10 pr-4 py-2.5 rounded-lg
                          border ${errors.phone ? 'border-red-500' : 'border-gray-200 dark:border-dark-border'}
                          bg-white dark:bg-dark-bgSecondary
                          text-brand-text dark:text-dark-text
                          placeholder-gray-400 dark:placeholder-gray-500
                          focus:outline-none focus:ring-2 ${errors.phone ? 'focus:ring-red-500' : 'focus:ring-brand-primary/50'}
                          disabled:opacity-50 disabled:cursor-not-allowed
                          text-sm
                        `}
                      />
                    </div>
                    {errors.phone && (
                      <p className="text-xs text-red-500 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {errors.phone}
                      </p>
                    )}
                  </div>

                  {/* Submit error */}
                  {submitError && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800"
                    >
                      <p className="text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        {submitError}
                      </p>
                    </motion.div>
                  )}

                  {/* Submit button */}
                  <motion.button
                    type="submit"
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="
                      w-full py-3 rounded-lg
                      bg-brand-primary text-white font-medium
                      hover:bg-brand-primary-dark transition-colors
                      disabled:opacity-50 disabled:cursor-not-allowed
                      flex items-center justify-center gap-2
                    "
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Phone className="w-4 h-4" />
                        Request Callback
                      </>
                    )}
                  </motion.button>

                  {/* Back to chat link */}
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isSubmitting}
                    className="w-full text-center text-sm text-gray-500 dark:text-gray-400 hover:text-brand-primary dark:hover:text-brand-primary transition-colors disabled:opacity-50"
                  >
                    Back to chat
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ChatbotCallbackForm;
