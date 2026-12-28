/**
 * HeroLeadForm — inline lead form rendered in the hero's right column.
 *
 * This is the PRIMARY conversion entry point per Shivani's Rev-2 directive:
 * form must be first-fold on the banner, not behind a modal click.
 *
 * Shares `useLandingLeadForm` with the modal + Welly fallback paths to
 * prevent drift in validation, honeypot, rate-limit, PII handling, or
 * attribution routing.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, Mail, ShieldCheck, AlertCircle } from 'lucide-react';
import type { LandingPageConfig } from '../../config/landingPages/types';
import { useLandingLeadForm, type LandingFormErrors } from './useLandingLeadForm';
import { usePayNow } from '../../hooks/usePayNow';
import { COUNTRY_CODES } from '../../constants/countryCodes';

// Optional post-submit "preferred call time" step — lazy so it stays OUT of the
// initial LP bundle (LP LCP is heavy). Only loaded when the lead reaches it.
const LandingCallbackStep = React.lazy(() => import('./LandingCallbackStep'));

interface HeroLeadFormProps {
  config: LandingPageConfig;
  kwVariant: string;
}

// Shared field styling, split so the border/ring colour can switch to red on
// error WITHOUT relying on fragile Tailwind class-conflict ordering.
const fieldShell =
  'w-full rounded-lg border bg-white px-3 py-2.5 text-base text-gray-900 focus:outline-none focus:ring-2 dark:bg-gray-800 dark:text-gray-100';
const fieldState = (hasError: boolean): string =>
  hasError
    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/30 dark:border-red-500/70'
    : 'border-gray-300 focus:border-brand-primary focus:ring-brand-primary/20 dark:border-gray-700';

// Human-readable labels + DOM ids for the error summary and focus-on-fail.
// Order = visual top-to-bottom, so we focus the FIRST invalid field.
const FIELD_ORDER = ['firstName', 'lastName', 'email', 'phone', 'goal'] as const;
const FIELD_LABELS: Record<(typeof FIELD_ORDER)[number], string> = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  phone: 'Phone',
  goal: 'Health challenge',
};
const FIELD_IDS: Record<(typeof FIELD_ORDER)[number], string> = {
  firstName: 'hero-lp-firstName',
  lastName: 'hero-lp-lastName',
  email: 'hero-lp-email',
  phone: 'hero-lp-phone',
  goal: 'hero-lp-goal',
};

export const HeroLeadForm: React.FC<HeroLeadFormProps> = ({ config, kwVariant }) => {
  const goalRequired = config.hero.goalField?.required === true;
  const callbackEnabled = config.hero.callbackPreference?.enabled === true;
  const navigate = useNavigate();

  // When the callback step is enabled, we hold navigation after the lead is
  // created and show the (optional) time picker first. `callbackLeadId` is set
  // by the hook's onSuccess; rendering it swaps the form for the picker.
  const [callbackLeadId, setCallbackLeadId] = React.useState<string | null>(null);

  const goToThankYou = React.useCallback(
    (leadId: string, callbackDisplay?: string) => {
      const q = new URLSearchParams({ leadId });
      if (callbackDisplay) q.set('callbackAt', callbackDisplay);
      navigate(`/lp/${config.slug}/thank-you?${q.toString()}`);
    },
    [navigate, config.slug],
  );

  // On a failed submit, scroll to + focus the first invalid field so the user
  // is taken straight to the problem (fixes the "clicked submit, nothing
  // happened" trap when the offending field is off-screen).
  const focusFirstError = React.useCallback((errs: LandingFormErrors) => {
    const firstKey = FIELD_ORDER.find((k) => errs[k]);
    if (!firstKey) return;
    const id = FIELD_IDS[firstKey];
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      (el as HTMLInputElement | HTMLTextAreaElement).focus({ preventScroll: true });
    });
  }, []);

  const { state, errors, submitting, submitError, setField, handleSubmit } = useLandingLeadForm({
    config,
    kwVariant,
    goalRequired,
    onValidationError: focusFirstError,
    // Two-step: when the callback step is on, hold navigation and show the picker.
    // Otherwise the hook navigates to thank-you itself (unchanged behavior).
    skipNavigate: callbackEnabled,
    onSuccess: callbackEnabled ? (leadId) => setCallbackLeadId(leadId) : undefined,
  });
  const payNow = usePayNow(config.programSlug, 'lp_hero_pay_now');

  // After the lead is created, render the optional time picker in place of the form.
  if (callbackLeadId) {
    return (
      <aside
        aria-label="Choose your call time"
        className="rounded-2xl border border-white/60 bg-white/95 p-5 shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-gray-900/95 sm:p-6"
      >
        <React.Suspense
          fallback={<div className="py-10 text-center text-sm text-gray-500">Loading…</div>}
        >
          <LandingCallbackStep
            leadId={callbackLeadId}
            heading={config.hero.callbackPreference?.heading}
            subheading={config.hero.callbackPreference?.subheading}
            onDone={(callbackDisplay) => goToThankYou(callbackLeadId, callbackDisplay)}
            onSkip={() => goToThankYou(callbackLeadId)}
          />
        </React.Suspense>
      </aside>
    );
  }

  // Field labels for the error-summary alert (only fields that are rendered).
  const errorLabels = FIELD_ORDER.filter(
    (k) => errors[k] && (k !== 'goal' || !!config.hero.goalField)
  ).map((k) => FIELD_LABELS[k]);

  return (
    <aside
      aria-labelledby="hero-form-heading"
      className="rounded-2xl border border-white/60 bg-white/95 p-5 shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-gray-900/95 sm:p-6"
    >
      {config.hero.contactBar && (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-gray-200 pb-3 text-sm dark:border-gray-700">
          <a
            href={`tel:${config.hero.contactBar.phoneHref}`}
            className="inline-flex items-center gap-1.5 font-medium text-brand-primaryDark hover:underline dark:text-brand-accent"
          >
            <Phone size={15} aria-hidden="true" />
            {config.hero.contactBar.phone}
          </a>
          <a
            href={`mailto:${config.hero.contactBar.email}`}
            className="inline-flex items-center gap-1.5 break-all font-medium text-brand-primaryDark hover:underline dark:text-brand-accent"
          >
            <Mail size={15} aria-hidden="true" />
            {config.hero.contactBar.email}
          </a>
        </div>
      )}
      <h2 id="hero-form-heading" className="font-serif text-xl font-semibold text-brand-text dark:text-dark-text sm:text-2xl">
        Start Your 7-Day Body Reset Today
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
        A Detox Coach will call you to map out your reset. <strong>No payment required.</strong>
      </p>

      <form onSubmit={handleSubmit} noValidate aria-busy={submitting} className="mt-4">
        {/* Honeypot — visually hidden, not display:none (bots fill this). */}
        <div style={{ position: 'absolute', left: '-10000px', top: 'auto', width: '1px', height: '1px', overflow: 'hidden' }} aria-hidden="true">
          <label htmlFor="hero-lp-website">Website (leave blank)</label>
          <input
            id="hero-lp-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={state.honeypot}
            onChange={(e) => setField('honeypot', e.target.value)}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="hero-lp-firstName" className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-700 dark:text-gray-300">
              First name
            </label>
            <input
              id="hero-lp-firstName"
              name="firstName"
              type="text"
              autoComplete="given-name"
              required
              aria-required="true"
              aria-invalid={!!errors.firstName}
              aria-describedby={errors.firstName ? 'hero-lp-firstName-error' : undefined}
              value={state.firstName}
              onChange={(e) => setField('firstName', e.target.value)}
              className={`${fieldShell} ${fieldState(!!errors.firstName)}`}
            />
            {errors.firstName && (
              <p id="hero-lp-firstName-error" role="alert" className="mt-1 text-xs text-red-600">
                {errors.firstName}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="hero-lp-lastName" className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-700 dark:text-gray-300">
              Last name
            </label>
            <input
              id="hero-lp-lastName"
              name="lastName"
              type="text"
              autoComplete="family-name"
              required
              aria-required="true"
              aria-invalid={!!errors.lastName}
              aria-describedby={errors.lastName ? 'hero-lp-lastName-error' : undefined}
              value={state.lastName}
              onChange={(e) => setField('lastName', e.target.value)}
              className={`${fieldShell} ${fieldState(!!errors.lastName)}`}
            />
            {errors.lastName && (
              <p id="hero-lp-lastName-error" role="alert" className="mt-1 text-xs text-red-600">
                {errors.lastName}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3">
          <label htmlFor="hero-lp-email" className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-700 dark:text-gray-300">
            Email
          </label>
          <input
            id="hero-lp-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            aria-required="true"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'hero-lp-email-error' : undefined}
            value={state.email}
            onChange={(e) => setField('email', e.target.value)}
            className={`${fieldShell} ${fieldState(!!errors.email)}`}
          />
          {errors.email && (
            <p id="hero-lp-email-error" role="alert" className="mt-1 text-xs text-red-600">
              {errors.email}
            </p>
          )}
        </div>

        <div className="mt-3">
          <label htmlFor="hero-lp-phone" className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-700 dark:text-gray-300">
            Phone
          </label>
          <div className="flex gap-2">
            <select
              id="hero-lp-country-code"
              name="countryCode"
              aria-label="Country code"
              value={state.countryCode}
              onChange={(e) => setField('countryCode', e.target.value)}
              className="w-24 shrink-0 rounded-lg border border-gray-300 bg-white px-2 py-2.5 text-sm text-gray-900 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={`${c.country}-${c.code}`} value={c.code}>
                  {c.flag} {c.code}
                </option>
              ))}
            </select>
            <input
              id="hero-lp-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              required
              aria-required="true"
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? 'hero-lp-phone-error' : undefined}
              placeholder="555 123 4567"
              value={state.phone}
              onChange={(e) => setField('phone', e.target.value)}
              className={`${fieldShell} ${fieldState(!!errors.phone)} flex-1 min-w-0`}
            />
          </div>
          {errors.phone && (
            <p id="hero-lp-phone-error" role="alert" className="mt-1 text-xs text-red-600">
              {errors.phone}
            </p>
          )}
        </div>

        {config.hero.goalField && (
          <div className="mt-3">
            {/* Prompt now lives inside the box as placeholder; label kept sr-only for a11y. */}
            <label htmlFor="hero-lp-goal" className="sr-only">
              {config.hero.goalField.label}
              {goalRequired ? ' (required)' : ''}
            </label>
            <textarea
              id="hero-lp-goal"
              name="goal"
              rows={4}
              autoComplete="off"
              maxLength={300}
              required={goalRequired}
              aria-required={goalRequired}
              placeholder={config.hero.goalField.placeholder}
              value={state.goal}
              onChange={(e) => setField('goal', e.target.value)}
              aria-invalid={!!errors.goal}
              aria-describedby={errors.goal ? 'hero-lp-goal-error' : undefined}
              className={`w-full resize-none rounded-lg border bg-white px-4 py-3.5 text-base leading-relaxed text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500 ${fieldState(!!errors.goal)}`}
            />
            {errors.goal && (
              <p id="hero-lp-goal-error" className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.goal}
              </p>
            )}
          </div>
        )}

        {errorLabels.length > 0 && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-4 flex items-start gap-2.5 rounded-lg border-2 border-red-300 bg-red-50 p-3.5 dark:border-red-500/50 dark:bg-red-900/20"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
            <div className="text-sm text-red-800 dark:text-red-200">
              <p className="font-semibold">
                Almost there — please complete the highlighted {errorLabels.length === 1 ? 'field' : 'fields'}:
              </p>
              <p className="mt-0.5">{errorLabels.join(', ')}</p>
            </div>
          </div>
        )}

        {submitError && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
            {submitError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-brand-primaryDark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <svg aria-hidden="true" className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                <circle cx="12" cy="12" r="10" opacity="0.25" />
                <path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round" />
              </svg>
              Sending…
            </>
          ) : (
            <>
              Get My Free Call
              <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10.293 4.293a1 1 0 011.414 0l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414-1.414L13.586 11H3a1 1 0 110-2h10.586l-3.293-3.293a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </>
          )}
        </button>

        {config.hero.priceNote && (
          <p className="mt-3 text-center text-xs font-medium text-gray-600 dark:text-gray-300">
            {config.hero.priceNote}
          </p>
        )}

        {config.hero.securityBadge && (
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-gray-600 dark:text-gray-300">
            <ShieldCheck className="h-3.5 w-3.5 flex-shrink-0 text-brand-primary" aria-hidden="true" />
            HIPAA-aligned · Your information is private &amp; secure
          </p>
        )}

        <p className="mt-3 text-center text-[11px] text-gray-500 dark:text-gray-500">
          We’ll never spam you. Read our <a href="/privacy" className="underline">Privacy Policy</a>.
        </p>

        {config.hero.payNow && payNow.available && (
          <div className="mt-4 border-t border-gray-200 pt-3 text-center dark:border-gray-700">
            <a
              href={payNow.url}
              className="text-xs font-semibold text-brand-primaryDark underline-offset-2 hover:underline dark:text-brand-accent"
            >
              Already decided? Enroll &amp; pay for the {payNow.batchLabel ?? 'next'} cohort →
            </a>
          </div>
        )}
      </form>
    </aside>
  );
};

export default HeroLeadForm;
