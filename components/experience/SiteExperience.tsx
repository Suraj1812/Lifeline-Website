import React, { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import ErrorBoundary from '@/components/ErrorBoundary';
import { usePageOpen } from '@/hooks/usePageLoading';
import '@/styles/site.css';
import '@/styles/inner.css';
import '@/styles/pages.css';
import '@/styles/shop.css';
import Leaves from './Leaves';
import SoundToggle from './SoundToggle';
import { hasSound, makeWayForVideos, startSoundByItself, stopSound } from './sound';

/** Pages to read and look at. Not the store, the forms or the account: nothing drifts where people fill in or pay. */
const LEAF_PAGE = /^\/($|programs(\/[^/]+)?$|how-it-works|care-partners|laws-of-nature|app$|testimonials|facilities|pricing|about|workshops$|assessments|health\/)/;

/** Switches the public website's look on (html.site) and holds the leaves and the music button. Admin, POS and landing pages keep theirs. */
export default function SiteExperience() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    document.documentElement.classList.add('site');
    return () => document.documentElement.classList.remove('site');
  }, []);

  const isWithExtras = hasSound(pathname);
  const isOpen = usePageOpen();
  // The music starts once the first page is open; on pages to pay or fill in it stops.
  useEffect(() => {
    if (!isWithExtras) stopSound();
    else if (isOpen) return startSoundByItself();
  }, [isWithExtras, isOpen]);
  useEffect(() => makeWayForVideos(), [pathname]);
  useEffect(() => stopSound, []);

  if (!isWithExtras) return null;
  // Its own boundary: if either ever fails, the page stays (fallback <></>, not null: see Root.tsx).
  return (
    <ErrorBoundary fallback={<></>}>
      {LEAF_PAGE.test(pathname) && <Leaves />}
      <SoundToggle />
    </ErrorBoundary>
  );
}
