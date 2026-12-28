/**
 * LandingPageLayout — no-chrome layout for /lp/:slug routes.
 *
 * - Mounts ConsentProvider (the cookie banner was removed, owner 29 Oct 2026)
 * - Mounts FDA/FTC disclaimer footer
 * - NO Navbar, NO site Footer, NO FloatingAppCTA
 * - Live chat: Tawk.to (human + scripted auto-reply + WhatsApp handoff) is loaded
 *   from index.html (guarded to /lp/* + prod) so the bubble appears fast on mobile
 *   instead of waiting for the app bundle to hydrate. Welly (the AI bot) is
 *   intentionally NOT mounted here — it stays on the rest of the site, so /lp/*
 *   shows a single human-chat bubble.
 * - ErrorBoundary around the outlet so a broken variant doesn't white-screen.
 * - Retries queued leads on mount (if any localStorage queue present).
 */
import React, { Suspense, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import ErrorBoundary from '../../components/ErrorBoundary';
import { ConsentProvider, useConsent } from '../../contexts/ConsentContext';
import { LandingDisclaimerFooter } from '../../components/landing/LandingDisclaimerFooter';
import { loadAdPixelsAfterConsent } from '../../services/analytics/consentLoader';
import { retryPendingLeads } from '../../services/landing/landingLeadSubmit';

/** Inner component — reads consent, triggers pixel load on accept, mounts Welly strictly on accept. */
const LandingChrome: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { accepted } = useConsent();

  useEffect(() => {
    if (accepted) loadAdPixelsAfterConsent();
  }, [accepted]);

  useEffect(() => {
    // Retry any leads that failed to submit in a previous session.
    retryPendingLeads().catch(() => {
      // silent
    });
  }, []);

  return (
    <div className="min-h-screen bg-white text-brand-text dark:bg-dark-bg dark:text-dark-text">
      <main>{children}</main>
      <LandingDisclaimerFooter />
    </div>
  );
};

const LoadingSplash: React.FC = () => (
  <div className="flex min-h-screen items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-primary/30 border-t-brand-primary" />
  </div>
);

export const LandingPageLayout: React.FC = () => {
  return (
    <ConsentProvider>
      <LandingChrome>
        <ErrorBoundary>
          <Suspense fallback={<LoadingSplash />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </LandingChrome>
    </ConsentProvider>
  );
};

export default LandingPageLayout;
