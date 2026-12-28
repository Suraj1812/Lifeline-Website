import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, Loader2, Send } from 'lucide-react';
import { apiRequest, ApiError } from '../services/api';
import {
  formatVolunteerAnswer, validateVolunteerAnswers, volunteerSections,
  type VolunteerAnswers, type VolunteerField, type VolunteerValue,
} from '../functions/src/shared/volunteerApplication';

const inputClass = 'w-full min-w-0 px-3 py-3 rounded-lg border border-brand-text/20 dark:border-dark-border bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-brand-primary disabled:opacity-60';
const countryCodes = [
  { code: '+1', label: 'US / Canada' }, { code: '+44', label: 'United Kingdom' },
  { code: '+52', label: 'Mexico' }, { code: '+91', label: 'India' },
  { code: '+61', label: 'Australia' }, { code: '+33', label: 'France' },
  { code: '+49', label: 'Germany' }, { code: '+27', label: 'South Africa' },
];

function ApplicationField({ field, value, error, onChange }: {
  field: VolunteerField;
  value: VolunteerValue | undefined;
  error?: string;
  onChange: (value: VolunteerValue) => void;
}) {
  const id = `volunteer-${field.key}`;
  const label = <>{field.label}{field.required && <span className="text-brand-primary"> *</span>}</>;
  const common = {
    id, name: field.key, 'aria-invalid': Boolean(error),
    'aria-describedby': [field.help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
  };
  const choices = field.type === 'multiselect' || field.type === 'radio';
  if (field.type === 'tel') {
    const initialCode = countryCodes.find(item => typeof value === 'string' && value.startsWith(item.code))?.code || '+1';
    const initialNumber = typeof value === 'string' && value.startsWith(initialCode) ? value.slice(initialCode.length).trim() : (typeof value === 'string' ? value : '');
    const [countryCode, setCountryCode] = useState(initialCode);
    const [phoneNumber, setPhoneNumber] = useState(initialNumber);
    useEffect(() => {
      if (typeof value !== 'string') return;
      const nextCode = countryCodes.find(item => value.startsWith(item.code))?.code || countryCode;
      setCountryCode(nextCode);
      setPhoneNumber(value.startsWith(nextCode) ? value.slice(nextCode.length).trim() : value);
    }, [value]);
    const updatePhone = (nextCode: string, nextNumber: string) => {
      const trimmedNumber = nextNumber.trim();
      const typedCountryCode = trimmedNumber.match(/^\+(\d{1,3})\s*/)?.[0];
      const normalizedNumber = typedCountryCode
        ? trimmedNumber.slice(typedCountryCode.length).trim()
        : trimmedNumber;
      const effectiveCode = typedCountryCode && countryCodes.some(item => item.code === typedCountryCode.trim())
        ? typedCountryCode.trim()
        : nextCode;
      setCountryCode(effectiveCode);
      setPhoneNumber(normalizedNumber);
      onChange(normalizedNumber ? `${effectiveCode} ${normalizedNumber}` : '');
    };
    return (
      <div className={`min-w-0 ${field.half ? '' : 'sm:col-span-2'}`}>
        <label htmlFor={id} className="block text-sm font-semibold mb-2">{label}</label>
        <div className="flex min-w-0 gap-2">
          <select aria-label={`${field.label} country code`} value={countryCode} onChange={event => updatePhone(event.target.value, phoneNumber)} className={`${inputClass} w-[8.5rem] sm:w-[11.5rem] shrink-0`}>
            {countryCodes.map(item => <option key={item.code} value={item.code}>{item.code} {item.label}</option>)}
          </select>
          <input {...common} id={id} type="tel" value={phoneNumber} required={field.required} autoComplete={field.autoComplete || 'tel-national'} maxLength={24} onChange={event => updatePhone(countryCode, event.target.value)} className={`${inputClass} min-w-0`} />
        </div>
        {field.help && <p id={`${id}-help`} className="mt-2 text-sm text-brand-textLight dark:text-dark-textLight">{field.help}</p>}
        {error && <p id={`${id}-error`} className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      </div>
    );
  }
  if (field.type === 'date') {
    const initialDateParts = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-') : ['', '', ''];
    const [dateParts, setDateParts] = useState(initialDateParts);
    useEffect(() => {
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) setDateParts(value.split('-'));
    }, [value]);
    const currentYear = new Date().getFullYear();
    const years = field.key === 'birthDate'
      ? Array.from({ length: 121 }, (_, index) => currentYear - index)
      : Array.from({ length: 6 }, (_, index) => currentYear + index);
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const days = Array.from({ length: 31 }, (_, index) => String(index + 1).padStart(2, '0'));
    const updateDate = (part: 'year' | 'month' | 'day', next: string) => {
      const nextParts = { year: dateParts[0], month: dateParts[1], day: dateParts[2] };
      nextParts[part] = next;
      setDateParts([nextParts.year, nextParts.month, nextParts.day]);
      onChange(nextParts.year && nextParts.month && nextParts.day ? `${nextParts.year}-${nextParts.month}-${nextParts.day}` : '');
    };
    return (
      <div className={`min-w-0 ${field.half ? '' : 'sm:col-span-2'}`}>
        <fieldset id={id} aria-describedby={common['aria-describedby']} aria-invalid={common['aria-invalid']}>
          <legend className="text-sm font-semibold mb-2">{label}</legend>
          <div className="grid grid-cols-3 gap-2">
            <select aria-label={`${field.label} month`} value={dateParts[1] ? String(Number(dateParts[1])) : ''} onChange={event => updateDate('month', event.target.value.padStart(2, '0'))} className={inputClass}>
              <option value="">Month</option>
              {months.map((month, index) => <option key={month} value={String(index + 1)}>{month}</option>)}
            </select>
            <select aria-label={`${field.label} day`} value={dateParts[2] ? String(Number(dateParts[2])) : ''} onChange={event => updateDate('day', event.target.value.padStart(2, '0'))} className={inputClass}>
              <option value="">Day</option>
              {days.map(day => <option key={day} value={String(Number(day))}>{Number(day)}</option>)}
            </select>
            <select aria-label={`${field.label} year`} value={dateParts[0]} onChange={event => updateDate('year', event.target.value)} className={inputClass}>
              <option value="">Year</option>
              {years.map(year => <option key={year} value={year}>{year}</option>)}
            </select>
          </div>
        </fieldset>
        {field.help && <p id={`${id}-help`} className="mt-2 text-sm text-brand-textLight dark:text-dark-textLight">{field.help}</p>}
        {field.link && <a href={field.link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 mt-2 text-sm text-brand-primary underline underline-offset-4">{field.link.label}<ExternalLink aria-hidden="true" size={14} className="shrink-0" /></a>}
        {error && <p id={`${id}-error`} className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      </div>
    );
  }
  return (
    <div className={`min-w-0 ${field.half ? '' : 'sm:col-span-2'}`}>
      {choices ? (
        <fieldset id={id} aria-describedby={common['aria-describedby']} aria-invalid={common['aria-invalid']}>
          <legend className="text-sm font-semibold mb-3">{label}</legend>
          <div className={`grid gap-3 ${field.type === 'radio' ? 'grid-cols-2 sm:flex sm:flex-wrap sm:gap-6' : 'sm:grid-cols-2'}`}>
            {field.options?.map((option, index) => (
              <label key={option} className="flex items-start gap-3 text-sm leading-6 cursor-pointer">
                <input
                  type={field.type === 'radio' ? 'radio' : 'checkbox'}
                  name={field.key}
                  value={option}
                  aria-required={field.required || undefined}
                  aria-invalid={Boolean(error)}
                  aria-describedby={common['aria-describedby']}
                  checked={field.type === 'radio' ? value === option : Array.isArray(value) && value.includes(option)}
                  onChange={event => {
                    if (field.type === 'radio') onChange(option);
                    else {
                      const selected = Array.isArray(value) ? value : [];
                      onChange(event.target.checked ? [...selected, option] : selected.filter(item => item !== option));
                    }
                  }}
                  className="mt-1 w-4 h-4 shrink-0 accent-brand-primary"
                  id={`${id}-${index}`}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : field.type === 'checkbox' ? (
        <label className="flex items-start gap-3 text-sm font-semibold leading-6 cursor-pointer">
          <input {...common} type="checkbox" checked={value === true} required={field.required} onChange={event => onChange(event.target.checked)} className="mt-1 w-4 h-4 shrink-0 accent-brand-primary" />
          <span>{label}</span>
        </label>
      ) : (
        <>
          <label htmlFor={id} className="block text-sm font-semibold mb-2">{label}</label>
          {field.type === 'textarea' ? (
            <textarea {...common} value={typeof value === 'string' ? value : ''} required={field.required} rows={4} maxLength={5000} onChange={event => onChange(event.target.value)} className={`${inputClass} resize-y`} />
          ) : field.type === 'select' ? (
            <select {...common} value={typeof value === 'string' ? value : ''} required={field.required} onChange={event => onChange(event.target.value)} className={inputClass}>
              <option value="">Select an option</option>
              {field.options?.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          ) : (
            <input {...common} type={field.type} value={typeof value === 'string' ? value : ''} required={field.required} autoComplete={field.autoComplete || 'off'} min={field.min} max={field.key === 'birthDate' ? new Date().toISOString().slice(0, 10) : field.max} maxLength={300} step={field.type === 'number' ? 1 : undefined} onChange={event => onChange(event.target.value)} className={inputClass} />
          )}
        </>
      )}
      {field.help && <p id={`${id}-help`} className="mt-2 text-sm text-brand-textLight dark:text-dark-textLight">{field.help}</p>}
      {field.link && <a href={field.link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 mt-2 text-sm text-brand-primary underline underline-offset-4">{field.link.label}<ExternalLink aria-hidden="true" size={14} className="shrink-0" /></a>}
      {error && <p id={`${id}-error`} className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
    </div>
  );
}

export default function VolunteerApplicationForm() {
  const [answers, setAnswers] = useState<VolunteerAnswers>({ reference1Years: '1', reference2Years: '1' });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionId, setSubmissionId] = useState('');
  const [isPreviewSubmission, setIsPreviewSubmission] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const loadedAt = useRef(Date.now());
  const requestRef = useRef<{ serialized: string; id: string }>();
  const sending = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const section = volunteerSections[step];
  const lastStep = step === volunteerSections.length - 1;

  useEffect(() => {
    if (!dirty || submissionId) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [dirty, submissionId]);

  const focusStep = (index: number) => {
    setStep(index);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const showErrors = (nextErrors: Record<string, string>) => {
    setErrors(nextErrors);
    const firstKey = Object.keys(nextErrors)[0];
    const index = volunteerSections.findIndex(item => item.fields.some(field => field.key === firstKey));
    if (index >= 0) setStep(index);
    requestAnimationFrame(() => {
      const element = document.getElementById(`volunteer-${firstKey}`);
      (element?.matches('fieldset') ? element.querySelector('input') : element)?.focus();
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending.current) return;
    const validation = validateVolunteerAnswers(answers, lastStep ? undefined : section.fields);
    if (Object.keys(validation.errors).length) {
      showErrors(validation.errors);
      return;
    }
    setErrors({});
    if (!lastStep) { focusStep(step + 1); return; }

    sending.current = true;
    setIsSubmitting(true);
    setSubmitError('');
    const serialized = JSON.stringify(validation.answers);
    if (requestRef.current?.serialized !== serialized) requestRef.current = { serialized, id: crypto.randomUUID() };
    try {
      const result = await apiRequest<{ success: boolean; id: string; testMode?: boolean }>('/forms/volunteer', {
        method: 'POST',
        body: { data: validation.answers, submissionId: requestRef.current.id, honeypot, loadedAt: loadedAt.current },
      });
      if (!result?.success || !result.id) throw new Error('Submission was not confirmed.');
      setSubmissionId(result.id);
      setIsPreviewSubmission(result.testMode === true);
      setDirty(false);
      requestAnimationFrame(() => {
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    } catch (error) {
      if (error instanceof ApiError && error.data?.errors) showErrors(error.data.errors);
      setSubmitError(error instanceof ApiError ? error.message : 'We could not confirm your submission. Your answers are still here. Please try again.');
    } finally {
      sending.current = false;
      setIsSubmitting(false);
    }
  };

  if (submissionId) return (
    <div role="status" data-clarity-mask="true" className="py-10 text-brand-text dark:text-dark-text">
      <CheckCircle2 className="w-10 h-10 text-brand-primary mb-5" aria-hidden="true" />
      <h2 ref={heading} tabIndex={-1} className="text-2xl font-serif font-bold mb-3 outline-none">{isPreviewSubmission ? 'Test Application Submitted' : 'Application Submitted'}</h2>
      <p className="text-brand-textLight dark:text-dark-textLight">{isPreviewSubmission ? 'Your test application was received. Preview submissions are not emailed to HR.' : 'Thank you for your interest in volunteering with Lifeline. Your application has been sent to our HR team for review.'}</p>
      <p className="mt-4 text-sm">Questions? <a className="text-brand-primary underline" href="mailto:HR@atlifeline.org">HR@atlifeline.org</a></p>
      <p className="mt-4 text-xs text-brand-textLight dark:text-dark-textLight break-all">Application reference: {submissionId}</p>
    </div>
  );

  return (
    <div data-clarity-mask="true" className="text-brand-text dark:text-dark-text">
      <header className="mb-8">
        <h2 className="text-2xl font-serif font-bold mb-3">Volunteer Application</h2>
        <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed">LWI's objective is to empower people to learn how to take control of their whole health through learning God's design for the right functioning of men and women.</p>
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-brand-primary">Our fellowship program</summary>
          <ol className="list-decimal pl-5 mt-3 space-y-2 text-brand-textLight dark:text-dark-textLight">
            <li>Train and teach people about a healthy lifestyle.</li>
            <li>Prepare candidates to represent Lifeline Wellness Institute.</li>
            <li>Fill the areas of need for Lifeline Wellness Institute Volunteers.</li>
            <li>Promote missionary service, teamwork and the process of mutual learning.</li>
          </ol>
        </details>
      </header>

      <div className="mb-8 border-y border-brand-text/10 dark:border-dark-border py-4">
        <div className="flex items-center justify-between gap-4 text-sm mb-3">
          <span className="font-semibold">{section.title}</span>
          <span className="shrink-0 text-brand-textLight dark:text-dark-textLight">{step + 1} / {volunteerSections.length}</span>
        </div>
        <div role="progressbar" aria-label="Application progress" aria-valuemin={1} aria-valuemax={volunteerSections.length} aria-valuenow={step + 1} aria-valuetext={`${section.title}, step ${step + 1} of ${volunteerSections.length}`} className="grid grid-cols-8 gap-1.5">
          {volunteerSections.map((item, index) => <span key={item.title} className={`h-1.5 rounded-sm ${index <= step ? 'bg-brand-primary' : 'bg-brand-text/10 dark:bg-dark-border'}`} />)}
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate aria-label="Volunteer application">
        <div aria-hidden="true" className="absolute -left-[10000px] w-px h-px overflow-hidden">
          <label htmlFor="volunteer-website">Website</label>
          <input id="volunteer-website" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={event => setHoneypot(event.target.value)} />
        </div>
        <h3 ref={heading} tabIndex={-1} className="text-xl font-semibold mb-2 scroll-mt-28 outline-none">{section.title}</h3>
        {section.description && <p className="mb-4 text-sm text-brand-textLight dark:text-dark-textLight">{section.description}</p>}
        <p className="text-xs text-brand-textLight dark:text-dark-textLight mb-6">* Required</p>

        <fieldset disabled={isSubmitting} className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-6 min-w-0">
          {section.fields.map(field => <React.Fragment key={field.key}>
            {(field.key === 'reference1FirstName' || field.key === 'reference2FirstName') && <h4 className="sm:col-span-2 font-semibold border-b border-brand-text/10 dark:border-dark-border pb-3">{field.key === 'reference1FirstName' ? 'Reference 1' : 'Reference 2'}</h4>}
            <ApplicationField field={field} value={answers[field.key]} error={errors[field.key]} onChange={value => {
              setAnswers(previous => ({ ...previous, [field.key]: value }));
              setErrors(previous => { const next = { ...previous }; delete next[field.key]; return next; });
              setDirty(true);
            }} />
          </React.Fragment>)}
        </fieldset>

        {lastStep && <>
          <div className="mt-8 border-t border-brand-text/10 dark:border-dark-border pt-6">
            <h4 className="font-semibold mb-3">Selection Process</h4>
            <ol className="list-decimal pl-5 text-sm leading-relaxed space-y-2 text-brand-textLight dark:text-dark-textLight">
              <li>Completed applications are compiled with returned recommendation forms.</li>
              <li>Applications, recommendation forms and interview notes are considered as specific positions are filled.</li>
              <li>Further recommendations may be sought from those acquainted with the applicant.</li>
              <li>All applicants will receive a letter indicating one of these decisions: hired as a staff member, waiting list due to cancellations and changes in plans, or unable to be hired this session.</li>
            </ol>
          </div>
          <details className="mt-6 border-y border-brand-text/10 dark:border-dark-border py-4">
            <summary className="font-semibold cursor-pointer">Review Your Answers</summary>
            {volunteerSections.map((item, index) => <section key={item.title} className="mt-6">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="text-sm font-semibold">{item.title}</h4>
                <button type="button" disabled={isSubmitting} onClick={() => focusStep(index)} className="text-sm text-brand-primary underline" aria-label={`Edit ${item.title}`}>Edit</button>
              </div>
              <dl className="text-sm space-y-3">
                {item.fields.map(field => <div key={field.key}>
                  <dt className="text-brand-textLight dark:text-dark-textLight">{field.label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words">{formatVolunteerAnswer(answers[field.key])}</dd>
                </div>)}
              </dl>
            </section>)}
          </details>
          <p className="mt-5 text-sm text-brand-textLight dark:text-dark-textLight">Your application will be sent to <a href="mailto:HR@atlifeline.org" className="text-brand-primary underline">HR@atlifeline.org</a> for review.</p>
        </>}

        {Object.keys(errors).length > 0 && <p role="alert" className="mt-6 text-sm text-red-700 dark:text-red-300">Please check the highlighted fields before continuing.</p>}
        {submitError && <p role="alert" className="mt-6 text-sm text-red-700 dark:text-red-300">{submitError}</p>}
        <div className="flex items-center justify-between gap-4 mt-8 pt-6 border-t border-brand-text/10 dark:border-dark-border">
          {step > 0 && <button type="button" disabled={isSubmitting} onClick={() => focusStep(step - 1)} className="inline-flex items-center gap-2 py-3 text-sm font-semibold disabled:opacity-50"><ArrowLeft size={17} aria-hidden="true" />Back</button>}
          <button type="submit" disabled={isSubmitting} className="ml-auto inline-flex items-center justify-center gap-2 bg-brand-primary hover:bg-brand-primaryDark text-white text-sm font-semibold px-5 py-3 rounded-lg disabled:opacity-60 min-h-12">
            {isSubmitting ? <><Loader2 size={17} className="animate-spin" aria-hidden="true" />Submitting...</> : lastStep ? <>Submit Application<Send size={17} aria-hidden="true" /></> : <>Continue<ArrowRight size={17} aria-hidden="true" /></>}
          </button>
        </div>
      </form>
    </div>
  );
}
