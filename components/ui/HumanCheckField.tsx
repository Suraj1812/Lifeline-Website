import React, { useEffect, useRef } from 'react';
import { AlertCircle, Mail, Phone, RotateCcw } from 'lucide-react';
import TurnstileWidget from '@/components/ui/TurnstileWidget';
import type { HumanCheck } from '@/hooks/useHumanCheck';
import { useSiteSettings } from '@/contexts/SiteContentContext';
import { CONTACT_INFO } from '@/constants';

const MAILTO_BODY_LIMIT = 1500;

interface Props {
  check: HumanCheck;
  /** "message" forms (/contact) say "Your message didn't send."; others say "This didn't go through." */
  variant: 'message' | 'form';
  /** Resubmits the form with a fresh check (e.g. formRef.current?.requestSubmit()). */
  onRetry: () => void;
  /** What the visitor typed, prefilled into the email fallback so they don't retype it. */
  draftText?: string;
}

/**
 * The human check under a lead form's Send button: the (usually invisible) Turnstile widget,
 * a polite "tick the box" line when Cloudflare asks, and — only when blocked — a neutral box
 * with three ways forward. Renders nothing when the check is off (no site key).
 */
export default function HumanCheckField({ check, variant, onRetry, draftText }: Props) {
  const { settings } = useSiteSettings();
  const widgetWrapRef = useRef<HTMLDivElement>(null);
  const blockedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!check.isInteractive || !widgetWrapRef.current) return;
    widgetWrapRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    widgetWrapRef.current.focus({ preventScroll: true });
  }, [check.isInteractive]);

  useEffect(() => {
    if (check.isBlocked) blockedRef.current?.focus();
  }, [check.isBlocked, check.blockedCount]);

  if (!check.isEnabled) return null;

  const phone = settings?.contact?.phone || CONTACT_INFO.phone;
  const email = settings?.contact?.email || CONTACT_INFO.email;
  const telHref = `tel:${phone.replace(/[^\d+]/g, '')}`;
  const body = (draftText || '').slice(0, MAILTO_BODY_LIMIT);
  const mailHref = `mailto:${email}?subject=${encodeURIComponent('Website inquiry')}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
  const canRetry = !check.hasLoadFailed && check.blockedCount < 2;
  const title = variant === 'message' ? "Your message didn't send." : "This didn't go through.";
  const actionClass =
    'flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-left [overflow-wrap:anywhere] transition-colors';

  return (
    // marginTop 0 (inline, so it beats a parent's space-y-*): invisible state = form looks exactly as before.
    <div style={{ marginTop: 0 }}>
      {/* Always mounted (empty = zero height) so screen readers announce the text when it appears. */}
      <p aria-live="polite" className={`text-sm text-brand-text dark:text-dark-text text-center ${check.isInteractive ? 'mt-3' : ''}`}>
        {check.isInteractive ? 'Please tick the box below to finish.' : ''}
      </p>
      <div ref={widgetWrapRef} tabIndex={-1} className={`outline-none ${check.isInteractive ? 'mt-2' : ''}`}>
        <TurnstileWidget {...check.widgetProps} />
      </div>

      {check.isBlocked && (
        <div
          ref={blockedRef}
          tabIndex={-1}
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 p-4 outline-none"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-semibold text-brand-text dark:text-dark-text">{title}</p>
              <p className="text-sm text-brand-text dark:text-dark-text mt-1">
                Please try again, or reach us directly — we reply within 24 h.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {canRetry && (
              <button
                type="button"
                onClick={onRetry}
                className={`${actionClass} bg-brand-primary text-white hover:bg-brand-primaryDark`}
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" /> Try again
              </button>
            )}
            <a href={telHref} className={`${actionClass} bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text border border-brand-text/10 dark:border-dark-border`}>
              <Phone className="w-4 h-4 flex-shrink-0" aria-hidden="true" /> <span className="min-w-0">Call {phone}</span>
            </a>
            <a href={mailHref} className={`${actionClass} bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text border border-brand-text/10 dark:border-dark-border`}>
              <Mail className="w-4 h-4 flex-shrink-0" aria-hidden="true" /> <span className="min-w-0">Email {email}</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
