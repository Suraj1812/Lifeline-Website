import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { KYH_PREP_DIALOG } from '@/functions/src/shared/kyhPrep';
import {
  CHECKOUT_ERROR_FALLBACK,
  canConfirmPrep,
  countTicks,
  isInsideFastingWindow,
  prepConfirmLabel,
  type KyhPagePhase,
} from '@/utils/kyhPrepFlow';

export type KyhPrepModalPhase = Exclude<KyhPagePhase, 'idle'>;

interface Props {
  phase: KyhPrepModalPhase;
  /** Venue time, e.g. "Thu, Oct 22 · 9:15 AM CDT". */
  appointmentTime: string;
  /** e.g. "your time: 10:15 AM EDT" when the guest's zone differs, else null. */
  guestTime: string | null;
  location: string | null;
  slotStart: string;
  isPaid: boolean;
  preTicked: boolean;
  checkoutError: string | null;
  /** False for refusals a retry cannot fix: only "Pick another time" is offered. */
  checkoutCanRetry: boolean;
  isReleasing: boolean;
  returnFocusRef: React.RefObject<HTMLElement | null>;
  onConfirm: () => void;
  onBack: () => void;
  onRetryCheckout: () => void;
  onPickAnotherTime: () => void;
}

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
const SHORT_SCREEN = '[@media(max-height:480px)]';

/** Makes the page behind the dialog inert and unscrollable; gives focus back on close. */
function usePageLock(returnFocusRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = document.getElementById('root');
    const html = document.documentElement;
    const body = document.body;
    const rootWasInert = root?.hasAttribute('inert') ?? false;
    const previous = { html: html.style.overflow, body: body.style.overflow };
    root?.setAttribute('inert', '');
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    return () => {
      if (root && !rootWasInert) root.removeAttribute('inert');
      html.style.overflow = previous.html;
      body.style.overflow = previous.body;
      const target = returnFocusRef.current;
      if (target && target.isConnected) target.focus();
    };
  }, [returnFocusRef]);
}

export default function KyhPrepModal({
  phase,
  appointmentTime,
  guestTime,
  location,
  slotStart,
  isPaid,
  preTicked,
  checkoutError,
  checkoutCanRetry,
  isReleasing,
  returnFocusRef,
  onConfirm,
  onBack,
  onRetryCheckout,
  onPickAnotherTime,
}: Props) {
  const [fasting, setFasting] = useState(preTicked);
  const [app, setApp] = useState(preTicked);
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const fastingRef = useRef<HTMLInputElement>(null);
  const appRef = useRef<HTMLInputElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const pickRef = useRef<HTMLButtonElement>(null);
  // One action per wait: a double tap must not create two bookings or two checkouts.
  const actionGuardRef = useRef(false);

  const isBusy = phase === 'creating' || phase === 'redirecting';
  const isComplete = canConfirmPrep(fasting, app);
  const ticked = countTicks(fasting, app);
  const showWarning = isInsideFastingWindow(slotStart, Date.now());

  usePageLock(returnFocusRef);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    if (phase === 'prep' || phase === 'checkoutError') actionGuardRef.current = false;
    // The first button of the error screen gets focus.
    if (phase === 'checkoutError') (checkoutCanRetry ? retryRef.current : pickRef.current)?.focus();
  }, [phase, checkoutCanRetry]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Only the checkbox step closes on Esc (never while busy; a checkout error needs its buttons).
        if (phase !== 'prep') return;
        e.preventDefault();
        onBack();
        return;
      }
      const panel = panelRef.current;
      if (e.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter(el => !el.hasAttribute('disabled') && el.getClientRects().length > 0);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const index = items.findIndex(el => el === document.activeElement);
      if (e.shiftKey && index <= 0) {
        e.preventDefault();
        items[items.length - 1].focus();
      } else if (!e.shiftKey && (index === -1 || index === items.length - 1)) {
        e.preventDefault();
        items[0].focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [phase, onBack]);

  const handleConfirm = () => {
    if (phase !== 'prep') return;
    if (!isComplete) {
      const firstUnticked = !fasting ? fastingRef.current : appRef.current;
      firstUnticked?.scrollIntoView({ block: 'center' });
      firstUnticked?.focus({ preventScroll: true });
      return;
    }
    if (actionGuardRef.current) return;
    actionGuardRef.current = true;
    onConfirm();
  };

  const runOnce = (action: () => void) => () => {
    if (actionGuardRef.current || isReleasing) return;
    actionGuardRef.current = true;
    action();
  };

  const confirmKey = phase === 'creating' ? 'saving' : phase === 'redirecting' ? 'redirect' : isPaid ? 'confirm-paid' : 'confirm-free';
  const confirmText = phase === 'creating'
    ? KYH_PREP_DIALOG.progressSaving
    : phase === 'redirecting'
      ? KYH_PREP_DIALOG.progressRedirect
      : prepConfirmLabel(isPaid);
  const checkboxesLocked = phase !== 'prep';
  const rowClass = `flex min-h-[44px] items-start gap-3 rounded-xl bg-brand-primaryLight p-3 ${checkboxesLocked ? '' : 'cursor-pointer'}`;
  const rows = [
    { key: 'fasting', ref: fastingRef, checked: fasting, set: setFasting, label: KYH_PREP_DIALOG.fastingLabel, text: KYH_PREP_DIALOG.fastingText },
    { key: 'app', ref: appRef, checked: app, set: setApp, label: KYH_PREP_DIALOG.appLabel, text: KYH_PREP_DIALOG.appText },
  ];

  return createPortal(
    <div
      className={`fixed inset-0 z-[1000] flex overflow-y-auto overscroll-contain bg-black/50 p-4 ${SHORT_SCREEN}:p-0`}
      style={{ colorScheme: 'light' }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className={`relative mx-auto my-auto flex w-full max-w-lg flex-col overflow-y-auto overscroll-contain rounded-2xl bg-white shadow-xl max-h-[90vh] supports-[height:1dvh]:max-h-[90dvh] ${SHORT_SCREEN}:min-h-full ${SHORT_SCREEN}:max-h-none ${SHORT_SCREEN}:max-w-none ${SHORT_SCREEN}:overflow-visible ${SHORT_SCREEN}:rounded-none`}
      >
        <div className="px-5 pb-4 pt-6 sm:px-6">
          <h2 ref={titleRef} id={titleId} tabIndex={-1} className="text-xl font-bold leading-snug text-brand-text outline-none">
            {KYH_PREP_DIALOG.title}
          </h2>
          <p id={descId} className="mt-2 break-words text-sm text-brand-textLight">
            <span key={`when-${slotStart}`}>{appointmentTime}</span>
            {location && (
              <>
                {' · '}
                <span className="notranslate" translate="no">{location}</span>
              </>
            )}
            {guestTime && <span key={`guest-${slotStart}`} className="mt-0.5 block text-xs">({guestTime})</span>}
          </p>

          <div className="mt-5 space-y-3">
            {rows.map(row => (
              <label key={row.key} className={rowClass}>
                <input
                  ref={row.ref}
                  type="checkbox"
                  checked={row.checked}
                  onChange={e => row.set(e.target.checked)}
                  disabled={checkboxesLocked}
                  className="mt-0.5 h-6 w-6 shrink-0 accent-[#1F6B55]"
                />
                <span className="text-base leading-relaxed text-brand-text">
                  <strong>{row.label}</strong> {row.text}
                </span>
              </label>
            ))}
          </div>

          {showWarning && (
            <div className="mt-4 flex gap-3 rounded-xl border border-brand-secondary/60 bg-brand-secondaryLight p-3">
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#8A6516]" />
              <p className="text-sm leading-relaxed text-brand-text">{KYH_PREP_DIALOG.under4hWarning}</p>
            </div>
          )}

          {phase === 'checkoutError' && (
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3">
              <p className="text-sm text-red-700">
                <span key={`err-${checkoutError ?? ''}`}>{checkoutError || CHECKOUT_ERROR_FALLBACK}</span>
              </p>
            </div>
          )}
        </div>

        <div className={`sticky bottom-0 mt-auto border-t border-gray-100 bg-white px-5 py-4 sm:px-6 ${SHORT_SCREEN}:static`}>
          {phase === 'checkoutError' ? (
            <div key="error-actions" className="space-y-2">
              {/* aria-disabled, not disabled, while releasing: the buttons stay focusable and in the Tab order. */}
              {checkoutCanRetry && (
                <button
                  key="retry-button"
                  ref={retryRef}
                  type="button"
                  onClick={runOnce(onRetryCheckout)}
                  aria-disabled={isReleasing}
                  className={`flex min-h-[48px] w-full items-center justify-center rounded-xl px-4 py-3 text-base font-semibold ${
                    isReleasing ? 'bg-gray-200 text-gray-700' : 'bg-brand-primaryDark text-white'
                  }`}
                >
                  <span key="retry">Try again</span>
                </button>
              )}
              <button
                ref={pickRef}
                type="button"
                onClick={runOnce(onPickAnotherTime)}
                aria-disabled={isReleasing}
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 text-base ${
                  checkoutCanRetry ? 'min-h-[44px] font-medium' : 'min-h-[48px] py-3 font-semibold'
                } ${
                  isReleasing
                    ? (checkoutCanRetry ? 'text-gray-700' : 'bg-gray-200 text-gray-700')
                    : (checkoutCanRetry ? 'text-brand-primaryDark hover:underline' : 'bg-brand-primaryDark text-white')
                }`}
              >
                {isReleasing && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
                <span key="pick">Pick another time</span>
              </button>
            </div>
          ) : (
            <div key="prep-actions" className="space-y-2">
              <button
                type="button"
                aria-disabled={!isComplete || isBusy}
                onClick={handleConfirm}
                className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold ${
                  isComplete || isBusy ? 'bg-brand-primaryDark text-white' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {isBusy && <Loader2 aria-hidden="true" className="h-5 w-5 shrink-0 animate-spin" />}
                <span key={confirmKey}>{confirmText}</span>
              </button>
              <p aria-live="polite" className="min-h-[1.25rem] text-center text-sm text-brand-textLight">
                {phase === 'prep' && !isComplete && <span key={`helper-${ticked}`}>{KYH_PREP_DIALOG.helper(ticked)}</span>}
                {isBusy && <span key={`live-${confirmKey}`} className="sr-only">{confirmText}</span>}
              </p>
              <button
                type="button"
                onClick={onBack}
                disabled={isBusy}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 text-base font-medium text-brand-textLight hover:text-brand-text disabled:invisible"
              >
                <span key="back">{KYH_PREP_DIALOG.back}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
