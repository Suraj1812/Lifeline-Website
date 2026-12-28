/**
 * Landing-page registry — single lookup point for config + keyword variants.
 *
 * Adding a new LP (KYH, TYH, SYH) = 1 new config file + 1 line here.
 * Root.tsx, SEO renderer, and sitemap.ts all read from this registry.
 */

import type { LandingPageEntry, LandingPageSlug } from './types';
import { dyhLandingPage } from './detox-your-health';
import { dyhIndiaLandingPage } from './detox-your-health-india';

const REGISTRY: Record<string, LandingPageEntry> = {
  'detox-your-health': dyhLandingPage,
  'detox-your-health-india': dyhIndiaLandingPage,
  // 'know-your-health': kyhLandingPage,    // Phase 4
  // 'transform-your-health': tyhLandingPage, // Phase 4
  // 'seniors-health': syhLandingPage,        // Phase 4
};

/** Lookup a landing-page entry by slug. Returns undefined for unknown slugs (→ 404). */
export function getLandingPageEntry(slug: string): LandingPageEntry | undefined {
  return REGISTRY[slug];
}

/** Lookup just the config (without variants). */
export function getLandingPageConfig(slug: string) {
  return REGISTRY[slug]?.config;
}

/** List all registered LP slugs — used by sitemap.ts and SEO renderer dispatch. */
export function getAllLandingPageSlugs(): LandingPageSlug[] {
  return Object.keys(REGISTRY) as LandingPageSlug[];
}

/** List all indexable (seoIndex: true) LP slugs for sitemap generation. */
export function getIndexableLandingPageSlugs(): LandingPageSlug[] {
  return getAllLandingPageSlugs().filter(slug => REGISTRY[slug]?.config.seo.seoIndex);
}
