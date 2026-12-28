/**
 * LeadFormModal — modal variant of the lead form (exit-intent fallback, etc).
 *
 * Hero-first-fold is the PRIMARY conversion path (see HeroLeadForm). This
 * modal still exists for exit-intent and any programmatic open triggers.
 *
 * Consumes `useLandingLeadForm` to share validation + submission pipeline
 * with the inline hero form, preventing security / attribution drift.
 */
import React, { useEffect } from 'react';
import Modal from './Modal';
import type { LandingPageConfig } from '../../config/landingPages/types';
import { useLandingLeadForm } from './useLandingLeadForm';
import { COUNTRY_CODES } from '../../constants/countryCodes';

interface LeadFormModalProps {
  open: boolean;
  onClose: () => void;
  config: LandingPageConfig;
  kwVariant: string;
}

const fieldBase =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100';

export const LeadFormModal: React.FC<LeadFormModalProps> = ({ open, onClose, config, kwVariant }) => {
  const { state, errors, submitting, submitError, setField, handleSubmit, resetFormTimer } = useLandingLeadForm({
    config,
    kwVariant,
  });

  // Re-arm the time-trap whenever the modal re-opens.
  useEffect(() => {
    if (open) resetFormTimer();
  }, [open, resetFormTimer]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Start Your 7-Day Body Reset Today"
      description="A wellness expert will reach out within 2 business hours. No payment required."
    >
      <form onSubmit={handleSubmit} noValidate aria-busy={submitting}>
        {/* Honeypot — visually hidden, not display:none (bots auto-fill it). */}
        <div style={{ position: 'absolute', left: '-10000px', top: 'auto', width: '1px', height: '1px', overflow: 'hidden' }} aria-hidden="true">
          <label htmlFor="lp-modal-website">Website (leave blank)</label>
          <input
            id="lp-modal-website"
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
            <label htmlFor="lp-modal-firstName" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              First name
            </label>
            <input
              id="lp-modal-firstName"
              name="firstName"
              type="text"
              autoComplete="given-name"
              required
              aria-required="true"
              aria-invalid={!!errors.firstName}
              aria-describedby={errors.firstName ? 'lp-modal-firstName-error' : undefined}
              value={state.firstName}
              onChange={(e) => setField('firstName', e.target.value)}
              className={fieldBase}
            />
            {errors.firstName && (
              <p id="lp-modal-firstName-error" role="alert" className="mt-1 text-xs text-red-600">
                {errors.firstName}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="lp-modal-lastName" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Last name
            </label>
            <input
              id="lp-modal-lastName"
              name="lastName"
              type="text"
              autoComplete="family-name"
              required
              aria-required="true"
              aria-invalid={!!errors.lastName}
              aria-describedby={errors.lastName ? 'lp-modal-lastName-error' : undefined}
              value={state.lastName}
              onChange={(e) => setField('lastName', e.target.value)}
              className={fieldBase}
            />
            {errors.lastName && (
              <p id="lp-modal-lastName-error" role="alert" className="mt-1 text-xs text-red-600">
                {errors.lastName}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3">
          <label htmlFor="lp-modal-email" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Email
          </label>
          <input
            id="lp-modal-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            aria-required="true"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'lp-modal-email-error' : undefined}
            value={state.email}
            onChange={(e) => setField('email', e.target.value)}
            className={fieldBase}
          />
          {errors.email && (
            <p id="lp-modal-email-error" role="alert" className="mt-1 text-xs text-red-600">
              {errors.email}
            </p>
          )}
        </div>

        <div className="mt-3">
          <label htmlFor="lp-modal-phone" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Phone
          </label>
          <div className="flex gap-2">
            <select
              id="lp-modal-country-code"
              name="countryCode"
              aria-label="Country code"
              value={state.countryCode}
              onChange={(e) => setField('countryCode', e.target.value)}
              className="w-24 shrink-0 rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm text-gray-900 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={`${c.country}-${c.code}`} value={c.code}>
                  {c.flag} {c.code}
                </option>
              ))}
            </select>
            <input
              id="lp-modal-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              required
              aria-required="true"
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? 'lp-modal-phone-error' : undefined}
              placeholder="555 123 4567"
              value={state.phone}
              onChange={(e) => setField('phone', e.target.value)}
              className={`${fieldBase} flex-1 min-w-0`}
            />
          </div>
          {errors.phone && (
            <p id="lp-modal-phone-error" role="alert" className="mt-1 text-xs text-red-600">
              {errors.phone}
            </p>
          )}
        </div>

        {submitError && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
            {submitError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-primary px-6 py-3 text-base font-semibold text-white transition hover:bg-brand-primaryDark disabled:cursor-not-allowed disabled:opacity-60"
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
            'Let’s get started'
          )}
        </button>

        <p className="mt-3 text-center text-xs text-gray-500 dark:text-gray-500">
          We’ll never spam you. Read our <a href="/privacy" className="underline">Privacy Policy</a>.
        </p>
      </form>
    </Modal>
  );
};

export default LeadFormModal;
