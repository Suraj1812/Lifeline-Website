/**
 * Landing Page Framework — TypeScript types for /lp/:slug routes.
 *
 * Structure-in-TS, copy-overridable-via-Firestore-later (Phase 4 CMS).
 * KeywordVariant is Partial<LandingPageConfig> merged over DEFAULT.
 */

export type LandingPageSlug =
  | 'detox-your-health'
  | 'detox-your-health-india'
  | 'know-your-health'
  | 'transform-your-health'
  | 'seniors-health';

export interface LandingPageHeroConfig {
  /** Large headline text (H1). DKI variants override this. */
  h1: string;
  /** Secondary line under H1. DKI variants may override. */
  subhead: string;
  /** Bulleted proof points above CTAs. */
  bullets: string[];
  /** Hero image url (WebP/AVIF preferred). */
  imageUrl: string;
  /** Short alt text for screen readers. */
  imageAlt: string;
  /** Primary CTA (right button) — opens Stripe checkout. */
  primaryCtaLabel: string;
  /** Secondary CTA (left button) — opens lead-form modal. */
  secondaryCtaLabel: string;
  /** Small label over the price block. */
  priceLabel?: string;
  /**
   * Hero CTA mode. 'form' (default) renders the inline lead form (US flow).
   * 'whatsapp' renders a WhatsApp Register button + QR scanner instead
   * (India flow — leads go straight to WhatsApp inbox, no lead-DB capture).
   */
  ctaMode?: 'form' | 'whatsapp';
  /** Hero copy + asset for ctaMode === 'whatsapp'. Ignored when ctaMode is 'form'/undefined. */
  whatsappCta?: LandingPageWhatsAppHeroCta;
  /** Optional contact strip shown at the top of the hero lead form (above the heading). */
  contactBar?: {
    /** Display phone, e.g. "309-289-2150". */
    phone: string;
    /** tel: href, e.g. "+13092892150". */
    phoneHref: string;
    /** Display + mailto email, e.g. "Contact@atlifeline.org". */
    email: string;
  };
  /**
   * Price-reveal posture for the hero (lead-capture/call-close strategy).
   * 'soft' (recommended) = value-forward badge ("2-for-1 · $1,800+ value"), NO hard
   * number — protects lead volume while the rep frames price on the call.
   * 'full' = show the struck-through original → offer price from `offer`.
   * 'hidden' = no price badge at all. Single flag → flip/rollback in minutes.
   * Undefined renders no badge (back-compat for other LPs).
   */
  priceDisplay?: 'soft' | 'full' | 'hidden';
  /**
   * Optional free-text "your #1 goal" / health-challenge field on the hero lead
   * form. When present, renders a textarea (with `label` as a helper line above
   * it); the value is stored on the lead so the rep has context and the nurture
   * drip can personalize. Set `required: true` to make it mandatory (hero form
   * only — gives callers context + blocks auto-filled/bot submits). Omit to hide.
   */
  goalField?: { label: string; placeholder?: string; required?: boolean };
  /**
   * Optional "preferred callback time" step shown AFTER the hero form submits
   * (the lead is already captured first — this is a non-blocking second step the
   * lead may Skip). When `enabled`, the form success renders LandingCallbackStep,
   * which offers slots from the admin-configured window (GET /api/landing/callback-config)
   * and stamps the lead's chosen time (POST /api/landing/callback) for the rep to see on
   * the LP-Conversions card. NOT a booking. DYH (US) only — omit on other LPs.
   */
  callbackPreference?: { enabled: boolean; heading?: string; subheading?: string };
  /**
   * Optional soft price/value expectation shown beneath the hero lead form so
   * leads arrive expecting the investment (moderate pre-qualification). Keep it
   * honest and non-committal, e.g. "Programs start at $600 for two — your coach
   * confirms your offer on the call." Omit to show no price near the form.
   */
  priceNote?: string;
  /**
   * When true, renders a trust/security line beneath the hero form
   * ("HIPAA Compliant · Your information is private & secure"). Opt-in per LP.
   */
  securityBadge?: boolean;
  /**
   * When true, shows a slim secondary "ready to enroll now?" link beneath the
   * hero form that deep-links to the enrollment/payment page for the next
   * cohort (for buyers who don't want to wait for the call). Hidden when no
   * enrollable batch exists. Opt-in per LP.
   */
  payNow?: boolean;
  /**
   * Hero layout. 'classic' (default/undefined) = the original headline-left,
   * image+form-right banner shared by all LPs. 'gallery' = the lead-capture
   * "2A" layout: a square image GALLERY on the left (big image + floating
   * badges + clickable thumbnail strip) and eyebrow + H1 + subhead + rating +
   * lead form on the right. No price in the hero (lead-first). DYH (US) only.
   */
  layout?: 'classic' | 'gallery';
  /**
   * Small uppercase eyebrow above the H1. Used by both layouts. When omitted,
   * the classic layout falls back to its built-in default. Keep it TRUTHFUL
   * (e.g. "Nature-Based · 7-Day Programme" — never "Physician-Designed").
   */
  eyebrow?: string;
  /**
   * Square gallery images for the 'gallery' layout. First image is shown big;
   * the rest render as a clickable thumbnail strip below. 1 image = no strip.
   * `callouts` = in-image infographic labels (live HTML, brand green) pinned to
   * the image edges with a connector dot. `top` is a CSS top % (e.g. '45%');
   * `side` decides which edge the pill sits on. Per-image so each picture gets
   * its own infographic (kit = products, call = people/support, etc.).
   */
  gallery?: {
    imageUrl: string;
    imageAlt: string;
    /**
     * Overlay style for `callouts`:
     * 'pinned' (default) = each pill sits on an edge with a connector dot at `top`/`side`
     *   (use for product/feature maps — kit, app, call).
     * 'stacked' = a checklist of pills stacked in the top-left open space, no connectors
     *   (use for program-level hooks — the summary image). `top`/`side` ignored.
     */
    calloutStyle?: 'pinned' | 'stacked';
    callouts?: { label: string; sub?: string; top?: string; side?: 'left' | 'right' }[];
  }[];
  /** Floating trust badges over the gallery image (emoji + short label). Keep truthful. */
  badges?: { icon: string; label: string }[];
  /** Caption under the gallery thumbnail strip, e.g. "The kit · the app · daily plan — tap to view". */
  galleryCaption?: string;
}

export interface LandingPageWhatsAppHeroCta {
  /** Big primary button label, e.g. "Register Now". */
  primaryButtonLabel: string;
  /** Small reassurance line under the button, e.g. "We reply within minutes". */
  primaryButtonNote?: string;
  /** Caption above/beside the QR, e.g. "Or scan to chat". */
  scanLabel: string;
  /** Path to QR PNG, e.g. /landing/dyh-india-wa-qr.png. */
  qrImageUrl: string;
  /** Alt text for the QR image. */
  qrImageAlt: string;
}

export interface LandingPageWhatsAppLink {
  /** Full wa.me / WhatsApp short link (e.g. https://wa.me/message/...). */
  url: string;
  /** Open in a new tab. Default true. */
  newTab?: boolean;
}

export interface LandingPagePricingTier {
  /** Tier label, e.g. "1 person" or "2 people together". */
  label: string;
  /** Display price string, e.g. "₹15,000". Hardcoded in config so marketing
   *  controls exact formatting (₹ vs Rs. vs INR). */
  priceText: string;
  /** Sub-line under the price, e.g. "Solo journey" or "~₹10,000 each". */
  priceNote?: string;
  /** Optional ribbon, e.g. "Best Value". */
  badge?: string;
  /** Tier-specific CTA label (still opens whatsappLink.url). */
  ctaLabel: string;
}

export interface LandingPagePricingBlockConfig {
  eyebrow: string;
  headline: string;
  subline?: string;
  tiers: LandingPagePricingTier[];
  /** De-emphasised reference line, e.g. "Regular price ₹20,000 per person". */
  regularPriceText?: string;
  /** Small footnote, e.g. "Promo valid Apr–Jun 2026". */
  footnote?: string;
}

export interface LandingPageOfferConfig {
  /** Original pre-discount price shown struck-through (in cents). */
  originalPriceCents: number;
  /** Current offer price (in cents). */
  offerPriceCents: number;
  /** Currency code, e.g. "USD". */
  currency: string;
  /** Short promo line (e.g. "2 People Can Join for the Price of 1"). */
  promoLine?: string;
  /** Stripe price ID for checkout (env-specific). */
  stripePriceId?: string;
  /** Stripe coupon/promotion code for 1+1 (optional). */
  stripeCouponCode?: string;
}

export interface LandingPagePainPointsConfig {
  eyebrow: string;
  headline: string;
  subline?: string;
  painItems: { icon?: string; text: string }[];
  solutionHeadline: string;
  solutionPoints: { icon?: string; text: string }[];
  ctaLabel?: string;
  /**
   * Layout for the pain points. 'split' (default) = the red pain / green solution
   * two-column. 'numbered' = Maharishi-style numbered pain cards (01, 02, …) with
   * the solution block kept below. Undefined → 'split' (other LPs unchanged).
   */
  variant?: 'split' | 'numbered';
}

export interface LandingPageOutcomeItem {
  title: string;
  description?: string;
  icon?: string;
}

export interface LandingPageFeatureItem {
  title: string;
  description: string;
  icon?: string;
}

export interface LandingPagePathItem {
  id: string;
  title: string;
  description: string;
  bullets: string[];
  icon?: string;
  ctaLabel: string;
}

export interface LandingPageStepItem {
  number: number;
  title: string;
  description?: string;
  icon?: string;
}

export interface LandingPageTestimonial {
  id: string;
  quote: string;
  attribution: string;
  subAttribution?: string;
  result?: string;
  imageUrl?: string;
}

/**
 * Video testimonial — rendered by LandingVideoTestimonials with lazy-mount,
 * preload=metadata, custom play overlay, single-player policy, and error fallback.
 * `summary` is REQUIRED (not optional) — it's the accessibility + muted-viewer
 * substrate, and the text fallback shown if the video fails to load.
 */
export interface LandingPageVideoTestimonial {
  id: string;
  videoMp4Url: string;
  videoWebmUrl?: string;
  posterUrl: string;
  posterAlt: string;
  /** Display name. Can be empty string if unknown — renders role only. */
  name: string;
  /** e.g. "7-day DYH participant", "Lifeline care partner". */
  role: string;
  /** 1-line factual caption — required for a11y + muted viewers + error fallback. */
  summary: string;
  /** Optional verbatim pull-quote. FTC: only include if substantiable. */
  quote?: string;
  /** Determines object-fit + aspect handling. Default 'video' = 16:9 behavior. */
  aspectRatio?: 'video' | 'portrait' | 'square';
  durationSeconds?: number;
}

export interface LandingPageFAQItem {
  id: string;
  question: string;
  answer: string;
}

export interface LandingPageTrustBarConfig {
  items: { value: string; label: string; ariaLabel?: string }[];
  rating?: { value: number; outOf: number; label: string };
}

export interface LandingPageSEOConfig {
  metaTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  ogImageUrl?: string;
  keywords?: string[];
  /** Whether this page should be in sitemap.xml + indexable. */
  seoIndex: boolean;
}

export interface LandingPageSpec {
  /** lucide icon name (mapped in LandingSpecsStrip). */
  icon?: string;
  label: string;
  value: string;
}

export interface LandingPageValueRow {
  item: string;
  /** Optional second line under the item. */
  subtext?: string;
  /** Real-value column, shown struck-through, e.g. "$150" or "Doubles all". */
  realValue: string;
  /** Right column, e.g. "Included" or "Free". */
  youPay: string;
}

export interface LandingPageValueTableConfig {
  eyebrow: string;
  headline: string;
  subline?: string;
  rows: LandingPageValueRow[];
  /** Total real value, e.g. "$1,800+". */
  totalValueText: string;
  /** Price the user pays, e.g. "$600". */
  youPayText: string;
  /** Optional savings/explainer, e.g. "for two people · you save $1,200+". */
  savingsText?: string;
  /** Reassurance under the total — frames the call-close (no on-page checkout). */
  footnote?: string;
  ctaLabel: string;
}

export interface LandingPageTimelinePhase {
  /** e.g. "Days 1–2". */
  dayRange: string;
  title: string;
  body: string;
  /** Heading for the bullet list, e.g. "What Your Body Experiences". */
  experiencesLabel?: string;
  experiences: string[];
  /** Optional closing line under the bullets. */
  note?: string;
}

export interface LandingPageTimelineConfig {
  eyebrow: string;
  headline: string;
  subline?: string;
  phases: LandingPageTimelinePhase[];
  /** Optional course-preview video shown beside the timeline. */
  video?: {
    mp4Url: string;
    webmUrl?: string;
    posterUrl: string;
    posterAlt: string;
    label?: string;
    /** 'portrait' for vertical (9:16) clips → renders at phone width, centered.
     *  Defaults to landscape (fills the column). */
    orientation?: 'portrait' | 'landscape';
  };
}

export interface LandingPageConsultCtaConfig {
  eyebrow?: string;
  headline: string;
  body: string;
  ctaLabel: string;
  imageUrl: string;
  imageAlt: string;
}

export interface LandingPageCareTeamMember {
  name: string;
  title: string;
  bio?: string;
  imageUrl: string;
  imageAlt: string;
}

export interface LandingPageCareTeamConfig {
  eyebrow?: string;
  headline: string;
  subline?: string;
  members: LandingPageCareTeamMember[];
}

/**
 * "About Lifeline" credibility section — copy + stats + a small gallery of real
 * facility/team photos for trust. DYH-only; omit elsewhere.
 */
export interface LandingPageAboutConfig {
  eyebrow?: string;
  headline: string;
  body: string[]; // one or more paragraphs
  stats?: { value: string; label: string }[];
  images: { url: string; alt: string; caption?: string }[];
}

/**
 * "Why this works" comparison — two columns (ours vs the alternative), each a
 * list of short points. Rendered as a designed HTML section (NOT a baked image):
 * `ours` rows get ✓ ticks, `theirs` rows get ✗. DYH-only; omit elsewhere.
 */
export interface LandingPageComparisonConfig {
  eyebrow?: string;
  headline: string;
  ours: { title: string; rows: string[] };
  theirs: { title: string; rows: string[] };
}

export interface LandingPageConfig {
  slug: LandingPageSlug;
  programSlug: string;
  hero: LandingPageHeroConfig;
  trustBar: LandingPageTrustBarConfig;
  painSolution: LandingPagePainPointsConfig;
  whatChanges: {
    eyebrow: string;
    headline: string;
    items: LandingPageOutcomeItem[];
  };
  howItWorks: {
    eyebrow: string;
    headline: string;
    subline?: string;
    features: LandingPageFeatureItem[];
  };
  choosePath: {
    eyebrow: string;
    headline: string;
    paths: LandingPagePathItem[];
  };
  fourSteps: {
    eyebrow: string;
    headline: string;
    steps: LandingPageStepItem[];
  };
  testimonials: {
    eyebrow: string;
    headline: string;
    items: LandingPageTestimonial[];
    /** If set and non-empty AND useVideoTestimonials !== false, render video grid instead of text grid. */
    videoItems?: LandingPageVideoTestimonial[];
    /** Rollback flag. Default true when videoItems present. Flip to false for emergency revert. */
    useVideoTestimonials?: boolean;
    /** Small italic line under the grid, e.g. "*Individual experiences. Results may vary." */
    microDisclaimer?: string;
  };
  offer: LandingPageOfferConfig;
  finalCta: {
    eyebrow: string;
    headline: string;
    subline?: string;
    ctaLabel: string;
  };
  faq: {
    eyebrow: string;
    headline: string;
    items: LandingPageFAQItem[];
  };
  seo: LandingPageSEOConfig;
  /** Shipping required for this offering (physical kit)? */
  requiresShipping: boolean;
  /** What source value to write on lead submission. */
  leadSource: 'landing-page-ads';
  /** Campaign source tag — e.g. 'gads-dyh-us-apr26'. */
  campaignSource: string;
  /**
   * Single WhatsApp destination shared by hero CTA and every section CTA
   * when hero.ctaMode === 'whatsapp'. Required when ctaMode === 'whatsapp',
   * ignored otherwise.
   */
  whatsappLink?: LandingPageWhatsAppLink;
  /**
   * Optional pricing block. When present, rendered between trust-bar and
   * pain/solution. Each tier CTA opens whatsappLink.url (when set), or
   * scrolls to the hero form otherwise.
   */
  pricingBlock?: LandingPagePricingBlockConfig;
  /** When true, the auto-firing exit-intent modal is not mounted on this LP. */
  disableExitIntent?: boolean;
  /** Specs strip (icon facts row). DYH-only; omit elsewhere. */
  specs?: { items: LandingPageSpec[] };
  /** Day-by-day transformation timeline (+ optional preview video). When present,
   *  rendered in place of the whatChanges grid. */
  timeline?: LandingPageTimelineConfig;
  /** "What's included" value-stack table. */
  valueTable?: LandingPageValueTableConfig;
  /** "Why this works" comparison (ours vs fad diets). DYH-only. */
  whyThisWorks?: LandingPageComparisonConfig;
  /** "Not sure where to start?" consult CTA → opens the lead form. */
  consultCta?: LandingPageConsultCtaConfig;
  /** "Your care team" expert cards. Unset until real names/photos/bios provided. */
  careTeam?: LandingPageCareTeamConfig;
  about?: LandingPageAboutConfig;
  /**
   * When true, shows a slim sanitized "Searching for '<term>'?" banner under the
   * hero, echoing the visitor's Google utm_term for message-match. Opt-in per LP.
   */
  keywordEcho?: boolean;
  /** Cohort countdown offer display. When showOffer is true, the block also shows
   *  the price (from `offer`) + promo + ctaLabel. Lead-capture: CTA scrolls to form. */
  cohort?: { showOffer?: boolean; ctaLabel?: string };
}

/**
 * Keyword variant — used with ?kw=liver-detox etc.
 * Partial merge over DEFAULT. Only fields that differ need to be specified.
 */
export interface KeywordVariant {
  /** Must match /^[a-z0-9-]{1,40}$/ */
  kw: string;
  heroH1?: string;
  heroSubhead?: string;
  metaTitle?: string;
  metaDescription?: string;
  /** FAQ item IDs in preferred display order. Items not listed append after. */
  faqOrder?: string[];
}

export interface LandingPageEntry {
  config: LandingPageConfig;
  variants: KeywordVariant[];
}
