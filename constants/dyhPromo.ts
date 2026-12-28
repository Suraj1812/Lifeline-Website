/**
 * Shared constants for the DYH ("Detox Your Health") × store cross-sell promos.
 *
 * Strategy: soft, non-pushy nudges that point store shoppers toward the DYH
 * program. All placements are gated behind the `dyhStorePromo` feature flag
 * (or the `?dyh_promo_preview=1` QA override) — see `useDyhPromo` / `DyhPromoCard`.
 */

/** Public program detail page. */
export const DYH_PROGRAM_PATH = '/programs/dyh';

/** Existing lead-gen landing page (has the value content + lead capture). */
export const DYH_LP_PATH = '/lp/detox-your-health';

/** Free, ungated educational guide page (Phase 3). */
export const DYH_GUIDE_PATH = '/detox-guide';

/** CRM tag applied to a lead who engages a DYH promo from the store. */
export const DYH_INTEREST_TAG = 'interested:dyh_from_store';

/** Identifies which store surface a promo lives on (for analytics + UTM). */
export type DyhPromoPlacement =
  | 'checkout_confirmation'
  | 'product_detail'
  | 'dashboard'
  | 'store_landing'
  | 'cart';

/**
 * Build an internal DYH URL with consistent UTM attribution.
 * Kept relative so it works with the SPA router (`navigate`/`<Link>`).
 */
export function buildDyhUrl(path: string, placement: DyhPromoPlacement): string {
  const params = new URLSearchParams({
    utm_source: 'store',
    utm_campaign: 'dyh_crosssell',
    utm_content: placement,
  });
  return `${path}?${params.toString()}`;
}

/**
 * Product categories considered relevant to DYH (gut/detox/liver/etc.).
 * Used by the product-detail nudge (Phase 2) — fail-closed: if a product
 * doesn't clearly match, no promo is shown. Verify against the live catalog
 * before relying on exact category strings; matching is case-insensitive.
 */
export const DYH_RELEVANT_CATEGORIES = [
  'detox',
  'gut',
  'digestive',
  'liver',
  'cleanse',
  'wellness',
];

/** Keywords matched (case-insensitive) against product name/description as a fallback. */
export const DYH_RELEVANT_KEYWORDS = [
  'detox',
  'cleanse',
  'gut',
  'digest',
  'liver',
  'bloat',
  'gallbladder',
];
