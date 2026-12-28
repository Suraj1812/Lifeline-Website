import { useMemo } from 'react';
import { PROGRAM_PAGE_TESTIMONIALS, TESTIMONIALS } from '@/constants';
import { useSiteSettings, useTestimonials } from '@/contexts/SiteContentContext';
import { buildSiteStories, type SiteStory } from '@/utils/stories';

const PREVIEW_PARAM = 'stories_preview';

/**
 * QA override: opening any page with `?stories_preview=1` turns the site-wide stories on for
 * this browser tab (kept in sessionStorage). `?stories_preview=0` turns the override off again.
 * The switch itself lives in the settings record that the real site and the test site share,
 * so this is how the feature is checked on either site without turning it on for everyone.
 */
function hasPreviewOverride(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const value = new URLSearchParams(window.location.search).get(PREVIEW_PARAM);
    if (value === '1') sessionStorage.setItem(PREVIEW_PARAM, '1');
    if (value === '0') sessionStorage.removeItem(PREVIEW_PARAM);
    return sessionStorage.getItem(PREVIEW_PARAM) === '1';
  } catch {
    return false;
  }
}

/**
 * The switch for the site-wide stories: one testimonial list for the Programs page, the health
 * pages and a stories block on every program page. Fail-closed: no value means off, and off
 * means those pages behave exactly as they did before.
 */
export function useSiteWideStoriesEnabled(): boolean {
  const { settings } = useSiteSettings();
  return settings?.features?.siteWideStories === true || hasPreviewOverride();
}

// The context's own fallback records carry ids of the form testimonial_<n>. Seeing only those
// means the admin list was not reached.
const isFallbackId = (id: unknown): boolean => typeof id === 'string' && /^testimonial_\d+$/.test(id);

export interface SiteStories {
  /** Admin stories first, then the code-only stories. Empty until `ready`. */
  stories: SiteStory[];
  /** False while the admin list is still loading. Pages hold their place until it is true. */
  ready: boolean;
}

/** The one testimonial list, cleaned and ready to draw. See utils/stories.ts for the rules. */
export function useSiteStories(): SiteStories {
  const { testimonials, loading } = useTestimonials();

  return useMemo(() => {
    if (loading) return { stories: [], ready: false };
    const adminAvailable = testimonials.some((story) => !isFallbackId(story.id));
    const codeStories = [...TESTIMONIALS, ...PROGRAM_PAGE_TESTIMONIALS];
    return { stories: buildSiteStories(testimonials, codeStories, adminAvailable), ready: true };
  }, [testimonials, loading]);
}
