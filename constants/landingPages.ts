/**
 * Shared constants for the /lp/:slug landing-page framework.
 *
 * Magic strings belong here. Never hardcode IDs/slugs/sources at call sites.
 */

/** Pseudo care-partner id used for Ramon-central paid-campaign lead assignment. */
export const CENTRAL_PAID_CAMPAIGN_CP_ID = 'central-paid-campaign';
export const CENTRAL_PAID_CAMPAIGN_CP_NAME = 'Paid Campaign (Central)';

/** Lead source literal for all /lp/* submissions. Must match types/lead.ts LeadSource union. */
export const LANDING_PAGE_LEAD_SOURCE = 'landing-page-ads' as const;

/**
 * Allowlist for ?kw= URL parameter — must match this regex before being used as a variant key.
 * Prevents XSS / HTML injection / reflected attacks against DKI.
 */
export const KW_PARAM_REGEX = /^[a-z0-9-]{1,40}$/;

/** Landing-page slug → campaign source tag (for attribution). */
export const CAMPAIGN_SOURCE_BY_SLUG: Record<string, string> = {
  'detox-your-health': 'gads-dyh-us-apr26',
  'detox-your-health-india': 'share-dyh-in-apr26',
  'know-your-health': 'gads-kyh-us',
  'transform-your-health': 'gads-tyh-us',
  'seniors-health': 'gads-syh-us',
};

/** Cookie name for remembered consent choice (site-wide). */
export const CONSENT_COOKIE_NAME = 'll_lp_consent';

/**
 * sessionStorage/localStorage keys for the landing-page framework.
 * Centralized so tests/dev tools can enumerate them.
 */
export const LP_STORAGE_KEYS = {
  firstTouchUtm: 'll_lp_first_touch_utm',
  lastTouchUtm: 'll_lp_last_touch_utm',
  conversionFired: 'll_lp_conversion_fired', // keyed by leadId or session_id
  exitIntentShown: 'll_lp_exit_intent_shown',
  pendingLeadsQueue: 'll_lp_pending_leads',
  /** Rev 3: personal-best meters for the thank-you Detox Runner game. */
  runnerBestScore: 'll_lp_runner_best',
} as const;

/** FDA/FTC-required disclaimer shown at the bottom of every /lp/* page. */
export const LP_LEGAL_DISCLAIMER =
  'These statements have not been evaluated by the Food and Drug Administration. This program is not intended to diagnose, treat, cure, or prevent any disease. Results may vary. Testimonials reflect individual experiences and are not typical. Consult your physician before starting any detox program, especially if pregnant, nursing, or taking medication.';
