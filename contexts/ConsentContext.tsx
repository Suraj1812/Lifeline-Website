/**
 * ConsentContext — CCPA-safe consent state for ad/analytics pixels.
 *
 * Implements Google Consent Mode v2 via `gtag('consent', 'update', ...)`.
 * Default state (set in index.html BEFORE any pixel) = all denied.
 * On accept: pushes `granted` for ad_storage, analytics_storage, ad_user_data,
 * ad_personalization. Remembers choice in localStorage.
 *
 * Should be mounted INSIDE AnalyticsProvider so analytics code can read consent.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CONSENT_COOKIE_NAME } from '../constants/landingPages';
import { LANDING_QUERY } from '../services/analytics/campaignParams';

// 'analytics-only' comes from the main-site sheet: analytics on, ads never asked about (so the /lp/*
// banner still asks). 'essential-only' is the /lp/* banner's "refused ads". 'do-not-sell' is written by
// pages/privacy/DoNotSellPage.tsx and must never be overwritten by an implied choice.
type ConsentDecision = 'pending' | 'accepted' | 'essential-only' | 'analytics-only' | 'do-not-sell';
type ConsentChoice = 'accept_all' | 'essential_only' | 'form_submit' | 'analytics_only';
const KNOWN_DECISIONS: ReadonlySet<string> = new Set(['accepted', 'essential-only', 'analytics-only', 'do-not-sell']);
/** Names what collected the stored choice, so a later release can clear only the sheet's choices. */
const CONSENT_SOURCE_KEY = 'll_consent_src';

interface ConsentContextValue {
  decision: ConsentDecision;
  /** True if user clicked Accept All — ads + analytics both allowed. */
  accepted: boolean;
  /** True if user opted essential-only — analytics only (no ads). */
  essentialOnly: boolean;
  accept: () => void;
  essentialOnlyChoice: () => void;
  /** The main-site sheet's "Accept and continue": analytics only, ads not asked about. */
  acceptAnalyticsOnly: () => void;
  /** Reset (for test / DSAR — revoke all). */
  revoke: () => void;
}

const ConsentContext = createContext<ConsentContextValue | undefined>(undefined);

// The choice made on this page load when storage is blocked (Safari "Block all cookies"), so the sheet
// does not come back on every route and consent_granted is not sent twice.
let memoryDecision: ConsentDecision | null = null;

export function readStoredDecision(): ConsentDecision {
  try {
    // Inside the try: with site data blocked, even reading `localStorage` throws.
    if (typeof localStorage === 'undefined') return memoryDecision ?? 'pending';
    const raw = localStorage.getItem(CONSENT_COOKIE_NAME);
    return raw !== null && KNOWN_DECISIONS.has(raw) ? (raw as ConsentDecision) : 'pending';
  } catch {
    // Storage blocked: the choice made on this page load, if any.
    return memoryDecision ?? 'pending';
  }
}

/**
 * Sent on window when the visitor says no to ads ("Essential only" or "Do Not Sell"). The Meta Pixel
 * (services/analytics/metaPixel.ts) listens and stops. This file must not import the pixel: the blog's
 * site chrome loads this file too.
 */
export const AD_OPTOUT_EVENT = 'll:ad-optout';

function storeDecision(value: ConsentDecision): void {
  memoryDecision = value;
  try {
    localStorage.setItem(CONSENT_COOKIE_NAME, value);
    // The marker belongs to the sheet's own choice only.
    if (value !== 'analytics-only') localStorage.removeItem(CONSENT_SOURCE_KEY);
  } catch {
    // storage blocked: kept in memory for this page load
  }
  if ((value === 'essential-only' || value === 'do-not-sell')
    && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event(AD_OPTOUT_EVENT));
  }
}

/** "Do Not Sell" from pages/privacy/DoNotSellPage.tsx. Kept in memory too when storage is blocked. */
export function storeDoNotSell(): void {
  storeDecision('do-not-sell');
}

/** "Change my choice": forget the stored choice, so the site asks again. */
export function clearStoredChoice(): void {
  memoryDecision = null;
  try {
    localStorage.removeItem(CONSENT_COOKIE_NAME);
    localStorage.removeItem(CONSENT_SOURCE_KEY);
  } catch {
    // storage blocked: nothing stored to remove
  }
}

function pushAnalyticsOnlyConsent(): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag !== 'function') return;
  w.gtag('consent', 'update', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
}

function pushConsentUpdate(granted: boolean): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag !== 'function') return;
  w.gtag('consent', 'update', {
    ad_storage: granted ? 'granted' : 'denied',
    ad_user_data: granted ? 'granted' : 'denied',
    ad_personalization: granted ? 'granted' : 'denied',
    analytics_storage: granted ? 'granted' : 'denied',
  });
}

/** True when the stored choice already lets Google Analytics count this browser. */
export function isAnalyticsAlreadyAllowed(): boolean {
  const decision = readStoredDecision();
  return decision === 'accepted' || decision === 'essential-only' || decision === 'analytics-only';
}

/** Sent on window when the visitor lets Google Analytics count them; GA4 waits for it (services/analytics/ga4.ts). */
export const ANALYTICS_CONSENT_EVENT = 'll:analytics-consent';

/** Starts GA4 if it was waiting. Call it after the consent update, before consent_granted. */
function announceAnalyticsConsent(): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  window.dispatchEvent(new Event(ANALYTICS_CONSENT_EVENT));
}

/**
 * Tell GA4 that consent just started, with the campaign tags the visitor arrived with.
 *
 * GA4 starts at this moment (announceAnalyticsConsent) and counts the current page with the landing
 * tags; this event also carries them, and names the choice. It is not a page_view, so it cannot count
 * a page twice. Call it after the consent update, and only when analytics goes from not allowed to
 * allowed.
 */
function sendConsentGranted(choice: ConsentChoice): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag !== 'function') return;
  w.gtag('event', 'consent_granted', {
    consent_choice: choice,
    page_location: `${window.location.origin}${window.location.pathname}${LANDING_QUERY}`,
  });
}

/**
 * Treat a lead-form submission as consent (implied consent, US/CCPA): granting a
 * form with your name/email/phone is an affirmative act, so we grant ad +
 * analytics consent and persist it — this is what lets the conversion that fires
 * on the thank-you page reach Google Ads with full cookie attribution instead of
 * a cookieless/modeled ping.
 *
 * Respects an explicit "Essential only" opt-out (does not override it). Safe to
 * call outside ConsentProvider — it touches localStorage + gtag directly and
 * does not depend on React context. The banner auto-hides on the next render
 * because the stored decision now reads 'accepted'.
 */
export function grantConsentImplicit(): void {
  if (typeof window === 'undefined') return;
  const wasAllowed = isAnalyticsAlreadyAllowed();
  // Respect a deliberate ad opt-out or a "Do Not Sell"; only treat any other visitor's form submission
  // as consent. A blocked storage reads as "no choice", as before.
  const current = readStoredDecision();
  if (current === 'essential-only' || current === 'do-not-sell') return;
  storeDecision('accepted');
  pushConsentUpdate(true);
  announceAnalyticsConsent();
  if (!wasAllowed) sendConsentGranted('form_submit');
}

/**
 * The main-site sheet's "Accept and continue": Google Analytics on, ad storage left denied. Safe to call
 * outside ConsentProvider, like grantConsentImplicit.
 */
export function storeAnalyticsOnlyChoice(): void {
  if (typeof window === 'undefined') return;
  const wasAllowed = isAnalyticsAlreadyAllowed();
  storeDecision('analytics-only');
  try {
    localStorage.setItem(CONSENT_SOURCE_KEY, 'site_sheet_v1');
  } catch {
    // storage blocked
  }
  pushAnalyticsOnlyConsent();
  announceAnalyticsConsent();
  if (!wasAllowed) sendConsentGranted('analytics_only');
}

export const ConsentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Read the stored choice before the first render, so a visitor who already chose never sees a flash.
  const [decision, setDecision] = useState<ConsentDecision>(readStoredDecision);

  // Initialize from localStorage on mount.
  useEffect(() => {
    const stored = readStoredDecision();
    setDecision(stored);
    // The old sheet's "Accept and continue" now means the same as everyone else: ads on too (owner, 6 Nov 2026).
    if (stored === 'accepted' || stored === 'analytics-only') pushConsentUpdate(true);
    else if (stored === 'essential-only') {
      // Analytics only — grant analytics_storage but keep ad storage denied.
      if (typeof window === 'undefined') return;
      const w = window as unknown as { gtag?: (...args: unknown[]) => void };
      if (typeof w.gtag !== 'function') return;
      w.gtag('consent', 'update', {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'granted',
      });
    }
  }, []);

  // A choice made in another tab, or a page restored by the Back button, must not leave a stale prompt
  // open (it could overwrite a "Do Not Sell" made in between).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => setDecision(readStoredDecision());
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) sync();
    };
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  const accept = useCallback(() => {
    const wasAllowed = isAnalyticsAlreadyAllowed();
    setDecision('accepted');
    storeDecision('accepted');
    pushConsentUpdate(true);
    announceAnalyticsConsent();
    if (!wasAllowed) sendConsentGranted('accept_all');
  }, []);

  const essentialOnlyChoice = useCallback(() => {
    const wasAllowed = isAnalyticsAlreadyAllowed();
    setDecision('essential-only');
    storeDecision('essential-only');
    if (typeof window !== 'undefined') {
      const w = window as unknown as { gtag?: (...args: unknown[]) => void };
      if (typeof w.gtag === 'function') {
        w.gtag('consent', 'update', {
          ad_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied',
          analytics_storage: 'granted',
        });
      }
    }
    announceAnalyticsConsent();
    if (!wasAllowed) sendConsentGranted('essential_only');
  }, []);

  const acceptAnalyticsOnly = useCallback(() => {
    storeAnalyticsOnlyChoice();
    setDecision('analytics-only');
  }, []);

  const revoke = useCallback(() => {
    setDecision('pending');
    clearStoredChoice();
    pushConsentUpdate(false);
  }, []);

  const value = useMemo<ConsentContextValue>(
    () => ({
      decision,
      accepted: decision === 'accepted',
      essentialOnly: decision === 'essential-only',
      accept,
      essentialOnlyChoice,
      acceptAnalyticsOnly,
      revoke,
    }),
    [decision, accept, essentialOnlyChoice, acceptAnalyticsOnly, revoke]
  );

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
};

export function useConsent(): ConsentContextValue {
  const ctx = useContext(ConsentContext);
  if (!ctx) throw new Error('useConsent must be used within ConsentProvider');
  return ctx;
}
