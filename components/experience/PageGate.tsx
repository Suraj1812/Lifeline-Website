import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useSiteContent } from '@/contexts/SiteContentContext';
import { PageOpenContext, useHoldPage } from '@/hooks/usePageLoading';
import { startedWithServerScreen } from '@/services/workshopPreload';
import { dropCover, fillCover, isCoverUp, liftCover, raiseCover } from '@/utils/pageCover';
import { waitForPage } from '@/utils/waitForPage';

const FIRST_PAGE = { all: 9000, needed: 14000 };
const NEXT_PAGE = { all: 5000, needed: 10000 };

/**
 * Keeps the loading screen over a public page until everything on it is there, then lifts it and only then lets the
 * entrance animations start (usePageOpen). A workshop page that the page server already painted opens at once.
 */
export default function PageGate({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { loading: isSignInLoading } = useAuth();
  const { loading: isContentLoading } = useSiteContent();
  const [openPath, setOpenPath] = useState(() => (startedWithServerScreen() ? pathname : null));
  const isFirstPage = useRef(isCoverUp());
  const isOpen = openPath === pathname;
  useHoldPage(isSignInLoading || isContentLoading);

  useLayoutEffect(() => {
    if (isOpen) return;
    const visit = new AbortController();
    const isFirst = isFirstPage.current;
    raiseCover(isFirst);
    // Back on the last page before the next one was ready: it is built again, so it is not open any more.
    setOpenPath(null);
    void (async () => {
      await waitForPage(pathname, {
        startedAt: isFirst ? 0 : performance.now(),
        limits: isFirst ? FIRST_PAGE : NEXT_PAGE,
        signal: visit.signal,
        onProgress: fillCover,
      });
      if (visit.signal.aborted) return;
      await liftCover();
      if (visit.signal.aborted) return;
      isFirstPage.current = false;
      setOpenPath(pathname);
    })();
    return () => visit.abort();
  }, [pathname, isOpen]);

  // For the entrances in styles/site.css. Set here, so that opening does not draw the whole site again.
  useLayoutEffect(() => {
    if (isOpen) document.querySelectorAll(`[data-page="${CSS.escape(pathname)}"]`).forEach((page) => page.setAttribute('data-open', 'true'));
  }, [pathname, isOpen]);

  useEffect(() => dropCover, []);

  return <PageOpenContext.Provider value={isOpen}>{children}</PageOpenContext.Provider>;
}
