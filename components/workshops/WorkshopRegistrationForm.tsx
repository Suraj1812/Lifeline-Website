import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { UserPlus, Check, Loader2, AlertCircle, Users, Calendar, Download } from 'lucide-react';
import { firestoreWorkshopRegistrationsApi } from '@/services/firestoreWorkshops';
import { firestoreLeadsApi } from '@/services/firestoreLeads';
import { validatePhoneNumber } from '@/services/phoneValidation';
import PhoneInput from '@/components/ui/PhoneInput';
import { collection, addDoc, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { COLLECTIONS } from '@/services/collectionNames';
import { getGoogleCalendarUrl, downloadICS, getWorkshopCalendarEvent } from '@/utils/calendarUtils';
import type { Workshop } from '@/types/workshop';
import { identifyLead } from '@/services/journeyIdentity';
import { getOrCreateSessionId, captureUTMParams } from '@/services/journeySession';
import { HEAR_ABOUT_US_OPTIONS } from '@/constants/hearAboutUs';
import { trackWorkshopRegistration } from '@/services/analytics/metaPixel';
import { leadAttributionField } from '@/services/attributionSnapshot';
import {
  checkWorkshopEmail,
  workshopEmailMessage,
  workshopEmailSuggestionLabel,
  type WorkshopEmailProblem,
} from '@/services/workshopEmailCheck';
import { clarity } from '@/services/analytics';
import { formatWorkshopDateTime, getTimezoneLabel } from '@/utils/workshopStatus';
import { spanishWhenText, useWorkshopText } from './WorkshopTextContext';

interface Props {
  workshop: Workshop;
  onRegistered?: () => void;
}

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  whatsappOptIn: boolean;
  hearAboutUs: string;
}

/**
 * A field problem as data, not text: the message is chosen at render time, so it follows the page's
 * language even when that changes after the problem was found (the quiet refresh of the workshop).
 */
type FieldError =
  | { kind: 'firstName' }
  | { kind: 'hearAbout' }
  | { kind: 'phoneForWhatsapp' }
  | { kind: 'email'; reason: WorkshopEmailProblem; suggestion?: string }
  | { kind: 'phone'; number: string; countryCode: string };

type FieldErrors = Partial<Record<keyof FormData, FieldError>>;

/** Same path as firestoreWorkshopRegistrationsApi.register (the shared `workshops` collection). */
const WORKSHOPS_COLLECTION = 'workshops';

/** Text inputs are 16 px on phones: iOS zooms into any field with smaller text. */
const INPUT_TEXT = 'text-base sm:text-sm';

export default function WorkshopRegistrationForm({ workshop, onRegistered }: Props) {
  const { lang, t } = useWorkshopText();
  const [formData, setFormData] = useState<FormData>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    whatsappOptIn: false,
    hearAboutUs: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState<'registered' | 'already' | null>(null);
  const [doneEmail, setDoneEmail] = useState('');
  const [submitError, setSubmitError] = useState<'full' | 'failed' | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const firstNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const hearAboutRef = useRef<HTMLSelectElement>(null);
  const revealAfterRenderRef = useRef<HTMLElement | null>(null);

  const isFull = workshop.maxCapacity ? workshop.registeredCount >= workshop.maxCapacity : false;
  const hasErrors = Object.values(errors).some(Boolean);
  const emailError = errors.email?.kind === 'email' ? errors.email : null;
  const emailSuggestion = emailError?.suggestion ?? null;

  const messageFor = (error: FieldError | undefined): string => {
    if (!error) return '';
    switch (error.kind) {
      case 'firstName': return t.form.firstNameRequired;
      case 'hearAbout': return t.form.hearAboutRequired;
      case 'phoneForWhatsapp': return t.form.phoneForWhatsapp;
      case 'email': return workshopEmailMessage(error.reason, error.suggestion, lang);
      case 'phone': return validatePhoneNumber(error.number, error.countryCode, lang).error ?? '';
    }
  };

  /** Checks every field. Returns the normalised email when all fields pass, otherwise null. */
  const validateForm = (): string | null => {
    const newErrors: FieldErrors = {};

    if (!formData.firstName.trim()) newErrors.firstName = { kind: 'firstName' };

    const emailCheck = checkWorkshopEmail(formData.email);
    if (emailCheck.ok === false) {
      newErrors.email = { kind: 'email', reason: emailCheck.reason, suggestion: emailCheck.suggestion };
      clarity.setTag('wk_form_error', emailCheck.reason);
    }

    if (!formData.hearAboutUs) {
      newErrors.hearAboutUs = { kind: 'hearAbout' };
    }

    if (formData.phone.trim()) {
      const match = formData.phone.match(/^(\+\d{1,3})\s*(.*)$/);
      if (match) {
        const result = validatePhoneNumber(match[2], match[1]);
        if (!result.isValid && result.error) newErrors.phone = { kind: 'phone', number: match[2], countryCode: match[1] };
      }
    } else if (formData.whatsappOptIn) {
      // A WhatsApp reminder needs a number (owner, 6 Nov 2026).
      newErrors.phone = { kind: 'phoneForWhatsapp' };
    }

    setErrors(newErrors);
    focusFirstError(newErrors);
    if (Object.keys(newErrors).length > 0 || emailCheck.ok === false) return null;
    return emailCheck.email;
  };

  /**
   * Bring the first problem into view while still inside the tap, so iOS honours it. The select is
   * scrolled to rather than focused: focusing it would pop the iPhone picker open.
   */
  const focusFirstError = (newErrors: FieldErrors) => {
    const reveal = (el: HTMLElement | null) => {
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      revealAfterRenderRef.current = el;
    };
    if (newErrors.firstName) { firstNameRef.current?.focus(); reveal(firstNameRef.current); return; }
    if (newErrors.email) { emailRef.current?.focus(); reveal(emailRef.current); return; }
    if (newErrors.phone) { reveal(phoneRef.current); return; }
    if (newErrors.hearAboutUs) reveal(hearAboutRef.current);
  };

  // Scroll once more after the red message has rendered: the uploaded design above the form can
  // still be growing while the page loads, which would push the message off screen.
  useEffect(() => {
    const el = revealAfterRenderRef.current;
    if (!el) return;
    revealAfterRenderRef.current = null;
    const id = window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
    return () => window.clearTimeout(id);
  }, [errors]);

  const applySuggestedEmail = () => {
    if (!emailSuggestion) return;
    setFormData(prev => ({ ...prev, email: emailSuggestion }));
    setErrors(prev => ({ ...prev, email: undefined }));
    emailRef.current?.focus();
  };

  /**
   * Everything after the seat: the CRM contact, its link on the registration, the journey link and the
   * form record. Runs after "¡Listo!" is on screen (owner, 6 Nov 2026); a failure here is logged, never
   * shown, and never undoes the seat. The admin registrants page also creates missing contacts.
   */
  const saveAfterRegistration = async (
    email: string,
    registrationId: string,
    utmParams: ReturnType<typeof captureUTMParams>,
  ) => {
    let leadId: string | undefined;
    try {
      const lead = await firestoreLeadsApi.createOrUpdateByPhoneOrEmail({
        ...leadAttributionField(), // G1b-1: where this person first came from (set once)
        firstName: formData.firstName,
        lastName: formData.lastName,
        email,
        phone: formData.phone || undefined,
        source: 'workshop-subscription',
        sourceDetail: `Workshop registration: ${workshop.title}`,
        pageUrl: window.location.href,
        pipeline: 'program',
        stage: 'new',
        stageChangedAt: new Date().toISOString(),
        temperature: 'warm',
        score: 60,
        tags: ['workshop-registrant', 'source:website'],
        followUpCount: 0,
        whatsappOptIn: formData.whatsappOptIn,
        workshopId: workshop.id,
        ...utmParams,
      });
      leadId = lead.id;
    } catch (leadError) {
      console.error('Error creating lead for workshop registration:', leadError);
    }

    // Link journey session to lead
    identifyLead(email, leadId).catch(() => {});

    if (db && leadId) {
      try {
        await updateDoc(doc(db, WORKSHOPS_COLLECTION, workshop.id, 'registrations', registrationId), { leadId });
      } catch (linkError) {
        console.error('Error linking lead to workshop registration:', linkError);
      }
    }

    // Create form submission for automation triggers
    if (db) {
      try {
        await addDoc(collection(db, COLLECTIONS.formSubmissions), {
          formId: 'workshop-registration',
          formName: `Workshop Registration: ${workshop.title}`,
          data: {
            firstName: formData.firstName,
            lastName: formData.lastName,
            email,
            phone: formData.phone,
            whatsappOptIn: formData.whatsappOptIn,
            hearAboutUs: formData.hearAboutUs,
            workshopId: workshop.id,
            workshopTitle: workshop.title,
          },
          status: 'complete',
          submittedAt: Timestamp.now(),
          submitterEmail: email,
          leadId: leadId || null,
        });
      } catch (formError) {
        console.error('Error creating form submission:', formError);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = validateForm();
    if (!email) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // Check if already registered
      const existing = await firestoreWorkshopRegistrationsApi.getByEmail(workshop.id, email);
      if (existing) {
        setDoneEmail(email);
        setDone('already');
        return;
      }

      const utmParams = captureUTMParams();

      // Register for workshop (atomic transaction). The seat is the only save the visitor waits for.
      const registration = await firestoreWorkshopRegistrationsApi.register(workshop.id, {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email,
        phone: formData.phone || undefined,
        whatsappOptIn: formData.whatsappOptIn,
        hearAboutUs: formData.hearAboutUs || undefined,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        sessionId: getOrCreateSessionId(),
      });

      setDoneEmail(email);
      setDone('registered');
      onRegistered?.();
      trackWorkshopRegistration(workshop, registration.id);
      void saveAfterRegistration(email, registration.id, utmParams);
    } catch (error: unknown) {
      console.error('Error registering for workshop:', error);
      setSubmitError(error instanceof Error && error.message === 'Workshop is full' ? 'full' : 'failed');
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

  const getCalendarEvent = () => getWorkshopCalendarEvent(workshop);
  const tz = getTimezoneLabel();
  const whenText = lang === 'es'
    ? spanishWhenText(workshop.scheduledDate)
    : `${formatWorkshopDateTime(workshop.scheduledDate)}${tz ? ` · ${tz}` : ''}`;

  // Full state
  if (isFull) {
    return (
      <div className="p-5 rounded-2xl bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center flex-shrink-0">
            <Users size={20} className="text-gray-500" />
          </div>
          <div>
            <p className="font-semibold text-brand-text dark:text-dark-text">{t.form.full}</p>
            <p className="text-sm text-brand-textLight dark:text-dark-textLight">
              {t.form.fullDetail(workshop.maxCapacity ?? 0)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (submitError) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="p-5 rounded-2xl bg-red-50 dark:bg-red-900/20"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
            <AlertCircle size={20} className="text-white" />
          </div>
          <div>
            <p className="font-semibold text-red-800 dark:text-red-200">
              {submitError === 'full' ? t.form.fullOnSubmit : t.form.failed}
            </p>
            <button
              onClick={() => setSubmitError(null)}
              className="text-sm text-red-700 dark:text-red-300 underline mt-1"
            >
              {t.form.tryAgain}
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  // Success, and "already registered": the same box with the date, the email and the calendar
  // (owner, 6 Nov 2026). A visitor who signed up before still gets what they need to attend.
  if (done) {
    const calEvent = getCalendarEvent();
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="p-5 rounded-2xl bg-green-50 dark:bg-green-900/20 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
            <Check size={20} className="text-white" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-green-800 dark:text-green-200">
              {done === 'registered' ? t.form.successTitle : t.form.alreadyTitle}
            </p>
            <p className="mt-0.5 text-sm font-medium text-green-800 dark:text-green-200">{whenText}</p>
            {done === 'registered' && (
              <p className="mt-1 break-words text-sm text-green-700 dark:text-green-300">{t.form.sentTo(doneEmail)}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <a
            href={getGoogleCalendarUrl(calEvent)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-brand-text dark:text-dark-text hover:bg-gray-50 dark:hover:bg-dark-bgSecondary transition-colors"
          >
            <Calendar size={16} className="shrink-0" />
            {t.form.googleCalendar}
          </a>
          <button
            onClick={() => downloadICS(calEvent)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-brand-text dark:text-dark-text hover:bg-gray-50 dark:hover:bg-dark-bgSecondary transition-colors"
          >
            <Download size={16} className="shrink-0" />
            {t.form.appleCalendar}
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 bg-brand-primary/10 dark:bg-brand-accent/10 rounded-xl flex items-center justify-center">
          <UserPlus size={18} className="text-brand-primary dark:text-brand-accent" />
        </div>
        <h3 className="font-semibold text-brand-text dark:text-dark-text">{t.form.heading}</h3>
      </div>

      {/* noValidate: the browser's own email check blocked the form silently (no message, nothing saved).
          Our validateForm() checks every field and always says what is wrong. */}
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <input
              ref={firstNameRef}
              type="text"
              name="firstName"
              autoComplete="given-name"
              value={formData.firstName}
              onChange={handleChange}
              placeholder={t.form.firstName}
              className={`w-full px-3 py-2.5 rounded-xl border ${INPUT_TEXT} ${
                errors.firstName ? 'border-red-500' : 'border-gray-200 dark:border-dark-border'
              } bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
            />
            {errors.firstName && <p className="text-xs text-red-500 mt-1">{messageFor(errors.firstName)}</p>}
          </div>
          <div>
            <input
              type="text"
              name="lastName"
              autoComplete="family-name"
              value={formData.lastName}
              onChange={handleChange}
              placeholder={t.form.lastName}
              className={`w-full px-3 py-2.5 rounded-xl border ${INPUT_TEXT} border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
            />
          </div>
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
            placeholder={t.form.email}
            aria-invalid={errors.email ? true : undefined}
            className={`w-full px-3 py-2.5 rounded-xl border ${INPUT_TEXT} ${
              errors.email ? 'border-red-500' : 'border-gray-200 dark:border-dark-border'
            } bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
          />
          {errors.email && <p className="text-xs text-red-500 mt-1">{messageFor(errors.email)}</p>}
          {errors.email && emailSuggestion && (
            <button
              type="button"
              onClick={applySuggestedEmail}
              className="mt-1.5 text-xs font-semibold text-brand-primary dark:text-brand-accent underline underline-offset-2"
            >
              {workshopEmailSuggestionLabel(emailSuggestion, lang)}
            </button>
          )}
        </div>

        <div ref={phoneRef}>
          <PhoneInput
            value={formData.phone}
            onChange={(phone) => {
              setFormData(prev => ({ ...prev, phone }));
              if (errors.phone?.kind === 'phoneForWhatsapp' && phone) setErrors(prev => ({ ...prev, phone: undefined }));
            }}
            label=""
            placeholder={t.form.phone}
            lang={lang}
            autoComplete="tel-national"
          />
          {errors.phone && <p className="text-xs text-red-500 mt-1">{messageFor(errors.phone)}</p>}
        </div>

        <label className="flex items-center gap-2 text-xs text-brand-textLight dark:text-dark-textLight cursor-pointer">
          <input
            type="checkbox"
            checked={formData.whatsappOptIn}
            onChange={(e) => {
              const checked = e.target.checked;
              setFormData(prev => ({ ...prev, whatsappOptIn: checked }));
              if (!checked && errors.phone?.kind === 'phoneForWhatsapp') setErrors(prev => ({ ...prev, phone: undefined }));
            }}
            className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary/20"
          />
          <span>{t.form.whatsapp}</span>
        </label>

        <div>
          <select
            ref={hearAboutRef}
            name="hearAboutUs"
            value={formData.hearAboutUs}
            onChange={handleChange}
            className={`w-full px-3 py-2.5 rounded-xl border ${INPUT_TEXT} ${
              errors.hearAboutUs ? 'border-red-500' : 'border-gray-200 dark:border-dark-border'
            } bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all appearance-none`}
          >
            <option value="" disabled>{t.form.hearAbout}</option>
            {/* This form has no box to say what "Other" is, so it does not offer it. */}
            {HEAR_ABOUT_US_OPTIONS.filter(o => o.value && o.value !== 'other').map(opt => (
              <option key={opt.value} value={opt.value}>{t.hearAboutLabels[opt.value] ?? opt.label}</option>
            ))}
          </select>
          {errors.hearAboutUs && <p className="text-xs text-red-500 mt-1">{messageFor(errors.hearAboutUs)}</p>}
        </div>

        {hasErrors && (
          <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
            {t.form.errorSummary}
          </p>
        )}

        <motion.button
          type="submit"
          disabled={isSubmitting}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="w-full bg-brand-primary text-white py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:bg-brand-primaryDark transition-all disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              {t.form.submitting}
            </>
          ) : (
            <>
              <UserPlus size={16} />
              {t.form.submit}
            </>
          )}
        </motion.button>
      </form>
    </div>
  );
}
