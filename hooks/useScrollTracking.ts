import { useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { isAnalyticsEnabled, debounce, getCurrentPageUrl, trackScrollDepthMilestone } from '@/services/analytics';
import { bufferEvent } from '@/services/journeyEventBuffer';
import { sanitizePageUrl } from '@/services/journeySession';

// Scroll depth milestones to track (percentages). Per taxonomy §3.1 we fire
// scroll_depth_25/50/75/90 as separate events. 100 is kept in the journey_events
// pipeline below for funnel analysis but is NOT fired to GA4 (not in taxonomy).
const SCROLL_MILESTONES: Array<25 | 50 | 75 | 90 | 100> = [25, 50, 75, 90, 100];
const GA4_MILESTONES: ReadonlyArray<25 | 50 | 75 | 90> = [25, 50, 75, 90];

/**
 * Hook for tracking scroll depth milestones
 */
export function useScrollTracking() {
  const location = useLocation();
  const trackedMilestonesRef = useRef<Set<number>>(new Set());
  // Gate milestone firing until the user has actually scrolled at least once.
  // Without this, the initial mount check can read documentHeight <= windowHeight
  // (page still rendering / lazy-loaded sections not in DOM yet) and report
  // 100% scrolled instantly — falsely classifying bounce visits as engaged.
  const hasScrolledRef = useRef<boolean>(false);

  // Reset tracked milestones when route changes
  useEffect(() => {
    trackedMilestonesRef.current = new Set();
    hasScrolledRef.current = false;
  }, [location.pathname]);

  // Calculate current scroll percentage
  const getScrollPercentage = useCallback((): number => {
    if (typeof window === 'undefined') return 0;

    const windowHeight = window.innerHeight;
    const documentHeight = document.documentElement.scrollHeight;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;

    // Short pages: only report 100% if the user has actually scrolled (gated below).
    if (documentHeight <= windowHeight) return 100;

    const scrollableHeight = documentHeight - windowHeight;
    const percentage = Math.round((scrollTop / scrollableHeight) * 100);

    return Math.min(100, Math.max(0, percentage));
  }, []);

  // Check and track scroll milestones
  const checkScrollMilestones = useCallback(() => {
    if (!isAnalyticsEnabled()) return;
    // Require at least one real scroll event before any milestone can fire.
    if (!hasScrolledRef.current) return;

    const currentPercentage = getScrollPercentage();

    for (const milestone of SCROLL_MILESTONES) {
      if (
        currentPercentage >= milestone &&
        !trackedMilestonesRef.current.has(milestone)
      ) {
        trackedMilestonesRef.current.add(milestone);

        // GA4: fire scroll_depth_25/50/75/90 (taxonomy §3.1). Skip 100 — not
        // in taxonomy. page_surface is auto-attached by ga4.sendEvent.
        if ((GA4_MILESTONES as ReadonlyArray<number>).includes(milestone)) {
          trackScrollDepthMilestone(milestone as 25 | 50 | 75 | 90);
        }

        // Buffer journey event for 50% and 100% milestones only (backend)
        if (milestone === 50 || milestone === 100) {
          if (!location.pathname.startsWith('/admin') && !location.pathname.startsWith('/pos')) {
            bufferEvent('scroll_depth_reached', {
              pagePath: location.pathname,
              pageUrl: sanitizePageUrl(getCurrentPageUrl()),
              metadata: { percent: milestone },
            });
          }
        }
      }
    }
  }, [getScrollPercentage, location.pathname]);

  // Debounced scroll handler
  useEffect(() => {
    if (!isAnalyticsEnabled() || typeof window === 'undefined') return;

    const onScroll = () => {
      hasScrolledRef.current = true;
      checkScrollMilestones();
    };
    const debouncedScrollHandler = debounce(onScroll, 150);

    window.addEventListener('scroll', debouncedScrollHandler, { passive: true });

    // No initial check — milestones only fire after a real scroll event.

    return () => {
      window.removeEventListener('scroll', debouncedScrollHandler);
    };
  }, [checkScrollMilestones, location.pathname]);
}

export default useScrollTracking;
