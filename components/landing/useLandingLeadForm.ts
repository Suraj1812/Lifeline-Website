/**
 * useLandingLeadForm — shared form hook for inline hero form, modal form,
 * and Welly callback form on /lp/* pages.
 *
 * Single source of truth: identical validation, honeypot, time-trap, sessionId,
 * UTM capture, and `submitLandingLead` service call. Prevents security drift
 * between the three entry points.
 */
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { LandingPageConfig } from '../../config/landingPages/types';
import {
  detectDeviceType,
  extractUtmFromUrl,
  submitLandingLead,
  type LandingLeadInput,
} from '../../services/landing/landingLeadSubmit';
import { bufferEvent } from '../../services/journeyEventBuffer';
import { getOrCreateSessionId } from '../../services/journeySession';
import { getAttributionSnapshot } from '../../services/attributionSnapshot';
import { grantConsentImplicit } from '../../contexts/ConsentContext';
import { sha256Hex } from '../../services/analytics/adPixels';

/** sessionStorage key for the hashed email used by Enhanced Conversions on the thank-you page. */
function ecKey(leadId: string): string {
  return `lp_ec:${leadId}`;
}

export interface LandingFormState {
  firstName: string;
  lastName: string;
  email: string;
  countryCode: string; // e.g. '+1'
  phone: string; // digits only — countryCode is stored separately
  goal: string; // optional free-text "your #1 goal"
  honeypot: string;
}

export type LandingFormErrors = Partial<Record<keyof LandingFormState, string>>;

const INITIAL_STATE: LandingFormState = {
  firstName: '',
  lastName: '',
  email: '',
  countryCode: '+1',
  phone: '',
  goal: '',
  honeypot: '',
};

export function validateLandingForm(
  state: LandingFormState,
  opts?: { goalRequired?: boolean }
): LandingFormErrors {
  const errors: LandingFormErrors = {};
  if (!state.firstName.trim()) errors.firstName = 'First name is required';
  if (!state.lastName.trim()) errors.lastName = 'Last name is required';
  const cleanEmail = state.email.replace(/\s+/g, '');
  if (!cleanEmail) errors.email = 'Email is required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) errors.email = 'Enter a valid email';
  if (!state.phone.trim()) errors.phone = 'Phone is required';
  else if (state.phone.replace(/\D/g, '').length < 7) errors.phone = 'Enter a valid phone number';
  // Health-challenge field is required only where it is actually rendered AND
  // configured required (the hero form on DYH) — never for the modal/Welly forms.
  if (opts?.goalRequired && !state.goal.trim()) {
    errors.goal = 'Please tell us briefly about your health challenge';
  }
  return errors;
}

interface UseLandingLeadFormArgs {
  config: LandingPageConfig;
  kwVariant: string;
  /** Called after successful navigate; modal variant can override to close itself. */
  onSuccess?: (leadId: string) => void;
  /** Skip navigation and let the caller handle it (e.g. Welly callback). */
  skipNavigate?: boolean;
  /** Require the health-challenge (goal) field. Only the hero form sets this. */
  goalRequired?: boolean;
  /**
   * Called with the validation errors when a submit attempt FAILS validation.
   * Lets the caller scroll/focus the first invalid field (DOM ids are owned by
   * the component). Opt-in — modal/Welly forms don't pass it, so they're unaffected.
   */
  onValidationError?: (errors: LandingFormErrors) => void;
}

export function useLandingLeadForm({ config, kwVariant, onSuccess, skipNavigate, goalRequired, onValidationError }: UseLandingLeadFormArgs) {
  const navigate = useNavigate();
  const [state, setState] = useState<LandingFormState>(INITIAL_STATE);
  const [errors, setErrors] = useState<LandingFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Time-trap: anchor at mount — spam bots submit sub-2s.
  const loadedAt = useRef<number>(Date.now());

  // Session id for leadContext — uses the same UUID as journey events so the
  // LP traffic dashboard can join lead.sessionId → journey_events.sessionId.
  // Previously generated its own `lp_*` ID in sessionStorage, which broke
  // the join and caused converted sessions to be miscounted as
  // "FormStarterNoSubmit" in the cohort cards.
  const sessionId = useMemo(() => {
    try {
      return getOrCreateSessionId();
    } catch {
      return '';
    }
  }, []);

  /** Re-arm the time-trap. Modal variant calls this on open. */
  const resetFormTimer = useCallback(() => {
    loadedAt.current = Date.now();
    setSubmitError(null);
  }, []);

  // Fires `form_started` journey event the FIRST time a user interacts with
  // a non-honeypot field. The traffic dashboard's "Form starter no submit"
  // cohort depends on this. Dedupes by ref so re-typing in another field
  // doesn't fire again; remount = new lifecycle = new event (intentional).
  const formStartedFired = useRef(false);

  const setField = useCallback(<K extends keyof LandingFormState>(key: K, value: LandingFormState[K]) => {
    if (!formStartedFired.current && key !== 'honeypot') {
      formStartedFired.current = true;
      try {
        const utm = extractUtmFromUrl(typeof window !== 'undefined' ? window.location.search : '');
        bufferEvent('form_started', {
          pagePath: typeof window !== 'undefined' ? window.location.pathname : undefined,
          pageUrl: typeof window !== 'undefined' ? window.location.href : undefined,
          utmSource: utm.source,
          utmMedium: utm.medium,
          utmCampaign: utm.campaign,
          utmTerm: utm.term,
          utmContent: utm.content,
          metadata: {
            formId: 'lp-hero',
            landingPageSlug: config.slug,
            kwVariant,
          },
        });
      } catch {
        // never block typing on tracking failures
      }
    }
    // Emails never contain whitespace; strip it as the user types/pastes.
    // Mobile/Mac autocorrect loves to insert a space after the dot
    // ("name@domain. com"), which would wrongly trip "Enter a valid email".
    const nextValue = (key === 'email' && typeof value === 'string'
      ? value.replace(/\s+/g, '')
      : value) as LandingFormState[K];
    setState(prev => ({ ...prev, [key]: nextValue }));
    setErrors(prev => ({ ...prev, [key]: undefined }));
  }, [config.slug, kwVariant]);

  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (submitting) return; // double-submit guard

      const errs = validateLandingForm(state, { goalRequired });
      if (Object.keys(errs).length > 0) {
        setErrors(errs);
        onValidationError?.(errs);
        return;
      }

      setSubmitting(true);
      setSubmitError(null);

      try {
        const utm = extractUtmFromUrl(typeof window !== 'undefined' ? window.location.search : '');
        // Combine country code + digits for storage. Leads stored as e.g.
        // "+1 5551234567". FIRST_TOUCH_FIELDS preserves original country.
        const rawDigits = state.phone.replace(/\D/g, '');
        const composedPhone = `${state.countryCode} ${rawDigits}`.trim();

        const input: LandingLeadInput = {
          firstName: state.firstName.trim(),
          lastName: state.lastName.trim(),
          email: state.email.replace(/\s+/g, '').toLowerCase(),
          phone: composedPhone,
          goal: state.goal.trim() || undefined,
          // WhatsApp opt-in disabled — CRM not yet set up for WhatsApp outreach.
          whatsappOptIn: false,
          honeypot: state.honeypot,
          loadedAt: loadedAt.current,
          landingPageSlug: config.slug,
          kwVariant,
          campaignSource: config.campaignSource,
          utm,
          leadContext: {
            referrer: typeof document !== 'undefined' ? document.referrer : undefined,
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
            sessionId,
            deviceType: detectDeviceType(),
            screenResolution: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : undefined,
            landingPageVersion: 'v2',
          },
          attribution: getAttributionSnapshot(),
        };

        const res = await submitLandingLead(input);
        // A completed lead form is an affirmative act → treat it as consent so
        // the conversion fired on the thank-you page reaches Google Ads with
        // full cookie attribution (not a cookieless/modeled ping). Respects an
        // explicit "Essential only" opt-out. Must run BEFORE navigate so consent
        // is granted by the time LandingThankYouPage fires fireLeadConversion().
        grantConsentImplicit();
        // Enhanced Conversions: stash the SHA-256 of the (normalized) email keyed
        // by leadId so the thank-you page can attach it to the Google Ads lead
        // conversion. Hashing makes it privacy-safe; it lets Google match the lead
        // to the ad click WITHOUT relying on the GCLID cookie (which may be blocked).
        try {
          const hashedEmail = await sha256Hex(input.email);
          if (hashedEmail && typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem(ecKey(res.leadId), hashedEmail);
          }
        } catch {
          // never block the redirect on a hashing failure
        }
        onSuccess?.(res.leadId);
        if (!skipNavigate) {
          navigate(`/lp/${config.slug}/thank-you?leadId=${encodeURIComponent(res.leadId)}`);
        }
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      } finally {
        setSubmitting(false);
      }
    },
    [state, submitting, config, kwVariant, sessionId, navigate, onSuccess, skipNavigate, goalRequired, onValidationError]
  );

  // Re-arm time-trap once on mount (handles long-dormant tabs).
  useEffect(() => {
    resetFormTimer();
  }, [resetFormTimer]);

  return {
    state,
    errors,
    submitting,
    submitError,
    setField,
    handleSubmit,
    resetFormTimer,
  };
}
