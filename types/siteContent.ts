/**
 * Site Content CMS Types
 *
 * Comprehensive type definitions for dynamic site content management.
 * All content types follow the same base pattern for consistency.
 */

// ============================================================================
// BASE INTERFACES
// ============================================================================

/**
 * Base interface for all content items
 * Provides common fields for tracking, ordering, and visibility
 */
export interface ContentItem {
  id: string;
  order: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * CTA (Call-to-Action) button structure
 */
export interface CTAButton {
  text: string;
  href: string;
  /** On phones the button calls this number instead of opening `href` (homepage hero). Blank = no call. */
  phone?: string;
}

/**
 * Address structure for contact information
 */
export interface Address {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  country?: string;
}

// ============================================================================
// SITE SETTINGS (Global Configuration)
// ============================================================================

/**
 * Branding configuration - logos, site identity
 */
export interface BrandingSettings {
  siteName: string;
  tagline: string;
  logoLight: string;           // Logo for dark backgrounds
  logoDark: string;            // Logo for light backgrounds
  favicon?: string;
  ogImage?: string;            // Default Open Graph image
}

/**
 * Contact information
 */
export interface ContactSettings {
  email: string;
  phone: string;
  address: Address;
  hours: string;
  mapEmbedUrl?: string;
  directionsUrl?: string;
}

/**
 * Social media links
 */
export interface SocialSettings {
  facebook?: string;
  instagram?: string;
  youtube?: string;
  linkedin?: string;
  twitter?: string;
}

/**
 * Default SEO settings
 */
export interface SEOSettings {
  defaultTitle: string;
  defaultDescription: string;
  keywords?: string[];
  twitterHandle?: string;
  locale?: string;
}

/**
 * Feature flags for site-wide toggles
 */
export interface FeatureFlags {
  showStore: boolean;
  showChat: boolean;
  maintenanceMode: boolean;
  showGoogleTranslate: boolean;
  /** Gates the DYH program cross-sell promos across the store journey. Default OFF. */
  dyhStorePromo: boolean;
  /**
   * One testimonial list for the Programs page, the health pages and a stories block on every
   * program page. OFF: those pages behave as before. Default OFF. Optional, because the stored
   * settings record has no value for it until someone turns it on.
   */
  siteWideStories?: boolean;
}

/**
 * The scrolling sale strip above the navbar (Thanksgiving sale). Written by script, no admin screen.
 * Dates are "YYYY-MM-DD" in the shopper's local time, both ends inclusive, same meaning as the coupon.
 * Each line may contain `{code}`, shown as the code chip. `lines[localDate]` replaces `lines.default`
 * on that day.
 */
export interface PromoTickerSettings {
  enabled: boolean;
  /** Set by the sale watcher when something is wrong: hides the strip and every reminder, like
   * `enabled: false` (a preview link does not override it). */
  autoPaused?: boolean;
  code: string;
  /** The sale's name in the store heading and the reminders, e.g. "Holiday Sale". Default "Store Sale". */
  name?: string;
  link?: string;
  startsOn: string;
  endsOn: string;
  /** Products the code does not discount (e.g. KYH camp places). Keep in step with the coupon. */
  excludedProductIds?: string[];
  /** The code's percentage, for the "save $X" reminders before a code is applied. Default 10. */
  percentOff?: number;
  lines?: {
    default?: string[];
    [localDate: string]: string[] | undefined;
  };
}

/**
 * Global site settings - single document in Firestore
 */
/** Stored overrides for the automatic sale; read through mergeAutoSale (utils/autoSale.ts). */
export interface AutoSaleSettings {
  enabled?: boolean;
  excludedProductIds?: string[];
  phases?: Array<{
    id: 'black-friday' | 'cyber-monday';
    pill: string;
    label: string;
    from: string;
    to: string;
    rates: { store?: number; digital?: number; residential?: number };
    line: string;
    linkLabel: string;
    link: string;
    lines?: Record<string, string>;
  }>;
}

export interface SiteSettings {
  id: string;
  branding: BrandingSettings;
  contact: ContactSettings;
  social: SocialSettings;
  seo: SEOSettings;
  features: FeatureFlags;
  /** Optional: absent means no sale strip. */
  promoTicker?: PromoTickerSettings;
  /** Optional: overrides for the Black Friday automatic sale (code defaults apply when absent). */
  autoSale?: AutoSaleSettings;
  updatedAt: string;
  updatedBy?: string;
}

// ============================================================================
// HERO SLIDES
// ============================================================================

/**
 * Homepage hero carousel slide
 */
export interface HeroSlide extends ContentItem {
  subtitle: string;              // e.g., "SIMPLE HABITS. MEANINGFUL CHANGE."
  title: string;                 // e.g., "Natural Wellness Center" (H1 on the first slide, H2 on the others)
  /** Second line under the title (H2 on the first slide, H3 on the others). Blank = no second line. */
  secondHeading?: string;
  /** The title word shown in green. Blank = none. Missing (older records) = Health, Lives or Work. */
  accentWord?: string;
  description: string;
  image: string;
  cta: CTAButton;
  secondaryCta?: CTAButton;
}

// ============================================================================
// TESTIMONIALS
// ============================================================================

/**
 * Customer testimonial
 */
export interface Testimonial extends ContentItem {
  name: string;
  location?: string;
  image: string;
  text: string;
  rating: number;                // 1-5
  program: string;               // e.g., "TYH Residential"
  outcome: string;               // e.g., "Off BP medication"
  duration: string;              // e.g., "14 days"
  videoUrl?: string;
  tags?: string[];               // For filtering: ["weight-loss", "diabetes"]
}

// ============================================================================
// FAQs
// ============================================================================

/**
 * FAQ category options
 */
export type FAQCategory = 'general' | 'programs' | 'pricing' | 'technical' | 'policies';

/**
 * Frequently Asked Question
 */
export interface FAQ extends ContentItem {
  question: string;
  answer: string;
  category: FAQCategory;
  pages?: string[];              // Show on specific pages: ["/", "/programs"]
}

// ============================================================================
// HEALTH FOCUS AREAS
// ============================================================================

/**
 * Icon name options for health focus areas
 */
export type HealthFocusIcon = 'stomach' | 'heart' | 'ribbon' | 'cycle' | 'brain' | 'leaf';

/**
 * Health focus area card (displayed on homepage)
 */
export interface HealthFocusArea extends ContentItem {
  slug: string;                  // URL-friendly identifier
  title: string;                 // e.g., "Digestive & Gut Health"
  shortTitle?: string;           // Abbreviated title
  description: string;
  icon: HealthFocusIcon;
  color: string;                 // Hex color: "#7BC7B3"
  programLink: string;           // e.g., "/health/digestive-gut-health"

  // Optional landing page content for /health/:slug
  landingPage?: HealthFocusLandingPage;

  // SEO
  metaTitle?: string;
  metaDescription?: string;
}

/**
 * Full landing page content for a health focus area
 */
export interface HealthFocusLandingPage {
  heroHeadline: string;
  heroSubheadline: string;
  heroImage: string;
  heroCTA: CTAButton;

  empathyHeadline: string;
  empathyDescription: string;
  empathyImage?: string;
  painPoints: { text: string }[];

  symptoms: {
    name: string;
    description: string;
    icon: string;
  }[];

  primaryProgram: {
    id: string;
    name: string;
    shortName: string;
    description: string;
    whyItWorks: string;
    link: string;
  };

  secondaryPrograms?: {
    id: string;
    name: string;
    shortName: string;
    description: string;
    whyItWorks: string;
    link: string;
  }[];

  faqs: { question: string; answer: string }[];

  leadCaptureHeadline?: string;
  leadCaptureDescription?: string;

  finalCTAHeadline?: string;
  finalCTADescription?: string;
}

// ============================================================================
// WISDOM VIDEOS
// ============================================================================

/**
 * Educational/wisdom video
 */
export interface WisdomVideo extends ContentItem {
  title: string;
  videoUrl: string;
  thumbnail: string;
  category: string;              // e.g., "Lifestyle", "Community"
  duration?: string;             // e.g., "2:30"
  description?: string;
  tags?: string[];
}

// ============================================================================
// NAVIGATION
// ============================================================================

/**
 * Navigation dropdown child item
 */
export interface NavigationChild {
  label: string;
  labelKey?: string;             // i18n key: "nav.programs"
  href: string;
  order: number;
}

/**
 * Navigation menu item
 */
export interface NavigationItem extends ContentItem {
  label: string;
  labelKey?: string;             // i18n key
  href: string;

  // Dropdown children
  children?: NavigationChild[];

  // Visibility settings
  showInHeader: boolean;
  showInFooter: boolean;
  showInMobile: boolean;

  // Auth-based visibility
  authRequired?: boolean;
  guestOnly?: boolean;
}

// ============================================================================
// APP FEATURES
// ============================================================================

/**
 * App feature for the app showcase page
 */
export interface AppFeature extends ContentItem {
  title: string;
  description: string;
  icon: string;
  detailedDescription?: string;
  image?: string;
}

// ============================================================================
// POLICY PAGES
// ============================================================================

/**
 * Policy page section
 */
export interface PolicySection {
  id: string;
  order: number;
  heading: string;
  content: string;               // Rich text / HTML
}

/**
 * Policy page (Terms, Privacy, Shipping)
 */
export interface PolicyPage {
  id: string;
  slug: string;                  // "privacy-policy", "terms-of-use"
  isPublished: boolean;
  title: string;
  lastUpdated: string;
  sections: PolicySection[];
  seo?: {
    metaTitle: string;
    metaDescription: string;
  };
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// RESIDENTIAL PRICING
// ============================================================================

/**
 * Residential program pricing package
 */
export interface ResidentialPackage extends ContentItem {
  name: string;
  subtitle?: string;
  price: number;
  originalPrice?: number;
  discount?: string;             // e.g., "15%"
  duration: string;
  featured: boolean;
  features: string[];
  note?: string;
  companionPrice?: number;
}

// ============================================================================
// PAGE SEO CONFIGURATION
// ============================================================================

/**
 * Per-page SEO configuration
 */
export interface PageSEO {
  id: string;
  path: string;                  // "/", "/programs", "/about"
  title: string;
  description: string;
  keywords?: string[];
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  updatedAt: string;
}

// ============================================================================
// STATS / BADGES
// ============================================================================

/**
 * Stat badge item for "Why Choose Lifeline" section
 */
export interface StatBadge extends ContentItem {
  icon: string;                  // Icon key: 'calendar', 'users', 'handshake', 'chart', etc.
  value: string;                 // "20+"
  label: string;                 // "Years"
  sublabel: string;              // "Of Transforming Lives"
}

// ============================================================================
// LAWS OF NATURE
// ============================================================================

/**
 * Law of nature item
 */
export interface LawOfNature extends ContentItem {
  number: number;
  name: string;
  description: string;
  icon: string;
  color: string;
  image?: string;
}

// ============================================================================
// PROCESS STEPS (How It Works Page)
// ============================================================================

/**
 * Process step for How It Works page
 */
export interface ProcessStep extends ContentItem {
  step: number;
  title: string;
  subtitle: string;
  description: string;
  features: string[];
  image?: string;
}

// ============================================================================
// NATURAL REMEDIES (About Page - Eight Remedies)
// ============================================================================

/**
 * Natural remedy item for About page
 */
export interface NaturalRemedy extends ContentItem {
  name: string;
  icon: string;       // Icon key: 'sun', 'wind', 'leaf', 'moon', 'droplets', 'activity', 'scale', 'heart'
  color: string;      // Hex color: "#F5B041"
}

// ============================================================================
// IMPACT STATS (About Page)
// ============================================================================

/**
 * Impact stat item for About page
 */
export interface ImpactStat extends ContentItem {
  value: string;      // "20+"
  label: string;      // "Years of Impact"
}

// ============================================================================
// PAGE CONTENT (For static pages like About, Facilities)
// ============================================================================

/**
 * Generic page section types
 */
export type PageSectionType =
  | 'hero'
  | 'text'
  | 'features'
  | 'stats'
  | 'gallery'
  | 'timeline'
  | 'cta'
  | 'quote'
  | 'team'
  | 'custom';

/**
 * Base page section
 */
export interface BasePageSection {
  id: string;
  type: PageSectionType;
  order: number;
  isVisible: boolean;
}

/**
 * Hero section for static pages
 */
export interface PageHeroSection extends BasePageSection {
  type: 'hero';
  title: string;
  subtitle?: string;
  description?: string;
  backgroundImage?: string;
  height: 'short' | 'medium' | 'tall';
  centered: boolean;
}

/**
 * Text content section
 */
export interface PageTextSection extends BasePageSection {
  type: 'text';
  heading?: string;
  content: string;               // Rich text / HTML
  layout: 'full' | 'two-column';
  image?: string;
  imagePosition?: 'left' | 'right';
}

/**
 * Features list section
 */
export interface PageFeaturesSection extends BasePageSection {
  type: 'features';
  heading: string;
  subheading?: string;
  items: {
    icon: string;
    title: string;
    description: string;
  }[];
  layout: 'grid' | 'list';
  columns?: 2 | 3 | 4;
}

/**
 * Stats/metrics section
 */
export interface PageStatsSection extends BasePageSection {
  type: 'stats';
  heading?: string;
  stats: {
    value: string;
    label: string;
    description?: string;
  }[];
  backgroundColor?: 'default' | 'primary' | 'dark';
}

/**
 * Image gallery section
 */
export interface PageGallerySection extends BasePageSection {
  type: 'gallery';
  heading?: string;
  images: {
    url: string;
    caption?: string;
    alt?: string;
  }[];
  layout: 'grid' | 'carousel' | 'masonry';
  columns?: 2 | 3 | 4;
}

/**
 * Timeline section (for history/journey)
 */
export interface PageTimelineSection extends BasePageSection {
  type: 'timeline';
  heading: string;
  items: {
    year?: string;
    title: string;
    description: string;
    image?: string;
  }[];
}

/**
 * CTA section
 */
export interface PageCTASection extends BasePageSection {
  type: 'cta';
  heading: string;
  subheading?: string;
  primaryButton: CTAButton;
  secondaryButton?: CTAButton;
  backgroundColor: 'dark' | 'primary' | 'accent' | 'warm' | 'cream';
}

/**
 * Quote section
 */
export interface PageQuoteSection extends BasePageSection {
  type: 'quote';
  quote: string;
  author: string;
  authorTitle?: string;
  image?: string;
}

/**
 * Team member section
 */
export interface PageTeamSection extends BasePageSection {
  type: 'team';
  heading: string;
  subheading?: string;
  members: {
    name: string;
    title: string;
    image: string;
    bio?: string;
  }[];
}

/**
 * Custom HTML section
 */
export interface PageCustomSection extends BasePageSection {
  type: 'custom';
  html: string;
}

/**
 * Union type for all page sections
 */
export type PageSection =
  | PageHeroSection
  | PageTextSection
  | PageFeaturesSection
  | PageStatsSection
  | PageGallerySection
  | PageTimelineSection
  | PageCTASection
  | PageQuoteSection
  | PageTeamSection
  | PageCustomSection;

/**
 * Static page content (About, Facilities, etc.)
 */
export interface PageContent {
  id: string;
  slug: string;                  // "about", "facilities"
  title: string;
  isPublished: boolean;
  sections: PageSection[];
  seo?: {
    metaTitle: string;
    metaDescription: string;
    keywords?: string[];
  };
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// VERSION HISTORY
// ============================================================================

/**
 * Content change type
 */
export type ChangeType = 'create' | 'update' | 'delete' | 'restore';

/**
 * Content version for history tracking
 */
export interface ContentVersion {
  id: string;
  contentType: string;           // 'hero_slide', 'testimonial', etc.
  contentId: string;             // ID of the content item
  contentName?: string;          // Display name for the content
  version: number;               // Sequential version number
  data: Record<string, unknown>; // Snapshot of the content at this version
  changeType: ChangeType;
  changedBy: string;             // User ID
  changedByName: string;         // User display name
  changedAt: string;             // ISO timestamp
  changeDescription?: string;    // Optional description of changes
}

// ============================================================================
// CONTENT TYPE METADATA
// ============================================================================

/**
 * All content type identifiers
 */
export type SiteContentType =
  | 'site_settings'
  | 'hero_slide'
  | 'testimonial'
  | 'faq'
  | 'health_focus_area'
  | 'health_condition'
  | 'wisdom_video'
  | 'navigation_item'
  | 'app_feature'
  | 'policy_page'
  | 'residential_package'
  | 'page_seo'
  | 'stat_badge'
  | 'law_of_nature'
  | 'page_content'
  | 'process_step'
  | 'natural_remedy'
  | 'impact_stat';

/**
 * Metadata for each content type
 */
export interface ContentTypeInfo {
  label: string;
  pluralLabel: string;
  icon: string;
  description: string;
  collection: string;
}

/**
 * Content type metadata registry
 */
export const CONTENT_TYPE_INFO: Record<SiteContentType, ContentTypeInfo> = {
  site_settings: {
    label: 'Site Settings',
    pluralLabel: 'Site Settings',
    icon: 'Settings',
    description: 'Global site configuration (logos, contact, social)',
    collection: 'lifeline_site_settings',
  },
  hero_slide: {
    label: 'Hero Slide',
    pluralLabel: 'Hero Slides',
    icon: 'Image',
    description: 'Homepage hero carousel slides',
    collection: 'lifeline_hero_slides',
  },
  testimonial: {
    label: 'Testimonial',
    pluralLabel: 'Testimonials',
    icon: 'Quote',
    description: 'Customer success stories',
    collection: 'lifeline_testimonials',
  },
  faq: {
    label: 'FAQ',
    pluralLabel: 'FAQs',
    icon: 'HelpCircle',
    description: 'Frequently asked questions',
    collection: 'lifeline_faqs',
  },
  health_focus_area: {
    label: 'Health Focus Area',
    pluralLabel: 'Health Focus Areas',
    icon: 'Heart',
    description: 'Health condition categories',
    collection: 'lifeline_health_focus_areas',
  },
  health_condition: {
    label: 'Health Condition',
    pluralLabel: 'Health Conditions',
    icon: 'Stethoscope',
    description: 'Full health condition landing pages',
    collection: 'lifeline_health_conditions',
  },
  wisdom_video: {
    label: 'Wisdom Video',
    pluralLabel: 'Wisdom Videos',
    icon: 'Video',
    description: 'Educational video content',
    collection: 'lifeline_wisdom_videos',
  },
  navigation_item: {
    label: 'Navigation Item',
    pluralLabel: 'Navigation Items',
    icon: 'Menu',
    description: 'Site navigation menu items',
    collection: 'lifeline_navigation',
  },
  app_feature: {
    label: 'App Feature',
    pluralLabel: 'App Features',
    icon: 'Smartphone',
    description: 'Mobile app feature descriptions',
    collection: 'lifeline_app_features',
  },
  policy_page: {
    label: 'Policy Page',
    pluralLabel: 'Policy Pages',
    icon: 'FileText',
    description: 'Legal policy pages',
    collection: 'lifeline_policies',
  },
  residential_package: {
    label: 'Residential Package',
    pluralLabel: 'Residential Packages',
    icon: 'DollarSign',
    description: 'Residential program pricing',
    collection: 'lifeline_residential_pricing',
  },
  page_seo: {
    label: 'Page SEO',
    pluralLabel: 'Page SEO Configs',
    icon: 'Search',
    description: 'Per-page SEO configuration',
    collection: 'lifeline_page_seo',
  },
  stat_badge: {
    label: 'Stat Badge',
    pluralLabel: 'Stat Badges',
    icon: 'Award',
    description: 'Statistics and achievement badges',
    collection: 'lifeline_stat_badges',
  },
  law_of_nature: {
    label: 'Law of Nature',
    pluralLabel: 'Laws of Nature',
    icon: 'Leaf',
    description: 'Natural health principles',
    collection: 'lifeline_laws_of_nature',
  },
  page_content: {
    label: 'Page Content',
    pluralLabel: 'Page Contents',
    icon: 'FileEdit',
    description: 'Static page content (About, Facilities)',
    collection: 'lifeline_pages',
  },
  process_step: {
    label: 'Process Step',
    pluralLabel: 'Process Steps',
    icon: 'ListOrdered',
    description: 'How It Works page steps',
    collection: 'lifeline_process_steps',
  },
  natural_remedy: {
    label: 'Natural Remedy',
    pluralLabel: 'Natural Remedies',
    icon: 'Sun',
    description: 'Eight natural remedies for About page',
    collection: 'lifeline_natural_remedies',
  },
  impact_stat: {
    label: 'Impact Stat',
    pluralLabel: 'Impact Stats',
    icon: 'BarChart',
    description: 'Impact statistics for About page',
    collection: 'lifeline_impact_stats',
  },
};

// ============================================================================
// HEALTH CONDITIONS (Full Landing Pages)
// ============================================================================

/**
 * Health condition symptom item
 */
export interface HealthConditionSymptom {
  name: string;
  description: string;
  icon: string;
}

/**
 * Health condition pain point
 */
export interface HealthConditionPainPoint {
  text: string;
}

/**
 * Health condition FAQ item
 */
export interface HealthConditionFAQ {
  question: string;
  answer: string;
}

/**
 * Recommended program for health condition
 */
export interface HealthConditionProgram {
  id: string;
  name: string;
  shortName: string;
  description: string;
  whyItWorks: string;
  link: string;
}

/**
 * Health condition CTA button (uses 'link' to match existing component expectations)
 */
export interface HealthConditionCTA {
  text: string;
  link: string;
}

/**
 * Full health condition landing page content
 * Each condition has 8+ content sections that are fully editable
 */
export interface HealthCondition extends ContentItem {
  // Identification
  slug: string;                    // URL-friendly identifier: "digestive-gut-health"
  title: string;                   // Full title: "Digestive & Gut Health"
  shortTitle: string;              // Abbreviated: "Digestive Health"
  color: string;                   // Hex color for branding: "#7BC7B3"
  icon: string;                    // Lucide icon name: "stomach"

  // Hero Section
  heroHeadline: string;
  heroSubheadline: string;
  heroImage: string;
  heroCTA: HealthConditionCTA;

  // Empathy Section
  empathyHeadline: string;
  empathyDescription: string;
  empathyImage: string;
  painPoints: HealthConditionPainPoint[];

  // Symptoms (8 items typical)
  symptoms: HealthConditionSymptom[];

  // Program Recommendations
  primaryProgram: HealthConditionProgram;
  secondaryPrograms: HealthConditionProgram[];

  // FAQs (5 items typical)
  faqs: HealthConditionFAQ[];

  // Lead Capture
  leadCaptureHeadline: string;
  leadCaptureDescription: string;

  // Final CTA
  finalCTAHeadline: string;
  finalCTADescription: string;

  // SEO
  metaTitle: string;
  metaDescription: string;
}

// ============================================================================
// HELPER TYPES
// ============================================================================

/**
 * Generic list response with metadata
 */
export interface ContentListResponse<T> {
  items: T[];
  total: number;
  isFromFirestore: boolean;
}

/**
 * Content filter options
 */
export interface ContentFilterOptions {
  isActive?: boolean;
  category?: string;
  tags?: string[];
  search?: string;
  limit?: number;
  offset?: number;
}

/**
 * Reorder request item
 */
export interface ReorderItem {
  id: string;
  order: number;
}
