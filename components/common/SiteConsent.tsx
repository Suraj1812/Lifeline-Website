/**
 * SiteConsent — decides whether the main-site cookie sheet appears, and when.
 *
 * Mounted once in Root.tsx's main layout (pages with the site menu). The sheet appears only for a
 * visitor with no stored choice, on an allowed page (services/consentSheet.ts), when the switch is on
 * (services/featureFlags.ts), never for logged-in staff, crawlers or browsers without <dialog>.
 *
 * The provider sits inside the condition on purpose: it reads the stored choice when it mounts, so it
 * must mount again after the visitor comes back from a page without the sheet (for example after
 * choosing "Do Not Sell" on the opt-out page).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ConsentProvider, readStoredDecision, useConsent } from '@/contexts/ConsentContext';
import { useAuth } from '@/contexts/AuthContext';
import { isConsentCardEnabled } from '@/services/featureFlags';
import { isConsentCrawler, isSheetPath } from '@/services/consentSheet';
import { bufferEvent } from '@/services/journeyEventBuffer';
import ConsentDialog from './ConsentDialog';
import { usePageOpen } from '@/hooks/usePageLoading';

// The sheet waits for the page content (the page's own heading), then 1 second more, so the visitor
// sees what they came for first. On a slow page it opens 2.5 seconds after the page starts at most.
// Both count from the moment the loading screen is gone.
const AFTER_CONTENT_MS = 1000;
const LATEST_MS = 2500;

function canShowModal(): boolean {
  return typeof window !== 'undefined'
    && typeof window.HTMLDialogElement === 'function'
    && typeof window.HTMLDialogElement.prototype.showModal === 'function';
}

function isTypingInAField(): boolean {
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  return !!active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);
}

function SheetWhenNoChoice({ pathname }: { pathname: string }) {
  const { decision, acceptAnalyticsOnly } = useConsent();
  const [isReady, setIsReady] = useState(false);
  const [closedOnPath, setClosedOnPath] = useState<string | null>(null);
  const isPageOpen = usePageOpen();

  // A sheet the browser force-closed comes back on the next page.
  useEffect(() => {
    if (closedOnPath !== null && closedOnPath !== pathname) setClosedOnPath(null);
  }, [pathname, closedOnPath]);

  useEffect(() => {
    if (!isPageOpen || decision !== 'pending' || closedOnPath !== null) return;
    let isCancelled = false;
    let openTimer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();
    const open = () => {
      if (isCancelled) return;
      if (isTypingInAField()) {
        // Look again just after the field loses focus: a Tab to the next field keeps the visitor typing.
        document.activeElement?.addEventListener('blur', () => setTimeout(open, 0), { once: true });
        return;
      }
      setIsReady(true);
    };
    const poll = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const hasContent = !!document.querySelector('main h1');
      if (!hasContent && elapsed < LATEST_MS - AFTER_CONTENT_MS) return;
      clearInterval(poll);
      openTimer = setTimeout(open, Math.max(0, Math.min(AFTER_CONTENT_MS, LATEST_MS - elapsed)));
    }, 100);
    return () => {
      isCancelled = true;
      clearInterval(poll);
      if (openTimer) clearTimeout(openTimer);
      setIsReady(false);
    };
  }, [isPageOpen, decision, closedOnPath]);

  const handleAccept = useCallback(() => {
    acceptAnalyticsOnly();
    try {
      bufferEvent('cta_clicked', { metadata: { placement: 'consent_card', choice: 'accept' } });
    } catch {
      // first-party record only; never block the choice
    }
  }, [acceptAnalyticsOnly]);

  const handleClosedWithoutChoice = useCallback(() => setClosedOnPath(pathname), [pathname]);

  if (decision !== 'pending' || !isReady || closedOnPath !== null) return null;
  return (
    <ConsentDialog returnPath={pathname} onAccept={handleAccept} onClosedWithoutChoice={handleClosedWithoutChoice} />
  );
}

interface Props {
  /** Mounted by the site chrome on a server-rendered blog page (site-chrome/SiteChrome.tsx). */
  onBlogDocument?: boolean;
}

export default function SiteConsent({ onBlogDocument = false }: Props) {
  const { pathname } = useLocation();
  const { loading, isStaff, isAdmin } = useAuth();

  const isAllowedHere = isSheetPath(pathname, { onBlogDocument })
    && isConsentCardEnabled()
    && canShowModal()
    && !isConsentCrawler(typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (!isAllowedHere || loading || isStaff || isAdmin) return null;
  // On the blog the provider exists only to ask: mounted for a stored "accepted" it would push ad consent,
  // and blog pages measure analytics only (site-chrome/analyticsLoader.ts). Each blog page is a new document,
  // so the stored choice is read again on the next page.
  if (onBlogDocument && readStoredDecision() !== 'pending') return null;

  return (
    <ConsentProvider>
      <SheetWhenNoChoice pathname={pathname} />
    </ConsentProvider>
  );
}
