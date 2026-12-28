/**
 * Program CMS Types - Page Builder System
 */

import { ProgramOffer } from './programOffer';

// Email template configuration for enrollment confirmation emails
export interface ProgramEmailConfig {
  // Primary Welcome Email
  welcomeSubject?: string;
  heroTagline?: string;
  greetingText?: string;
  startDateLabel?: string;
  startDateSubtext?: string;
  appDownloadHeading?: string;
  appDownloadText?: string;
  whatsNextSteps?: { title: string; description: string }[];
  whatsIncluded?: string[];
  reminderTitle?: string;
  reminderText?: string;
  helpPhone?: string;
  closingText?: string;

  // Partner Welcome Email overrides (falls back to primary values if not set)
  partnerSubject?: string;
  partnerGreetingText?: string;
  partnerExplanationItems?: string[];
  partnerWhatsNextSteps?: { title: string; description: string }[];
  partnerReminderText?: string;

  // Custom HTML email templates (takes precedence over structured fields above)
  welcomeHtml?: string;
  partnerHtml?: string;
}

// Enrollment configuration types
export type EnrollmentModel = 'contact' | 'scheduled' | 'payment' | 'kyh-booking';

export interface EnrollmentConfig {
  model: EnrollmentModel;

  // For 'contact' model
  contactButtonText?: string;       // Default: "Talk to Us"

  // For 'scheduled' model
  showUpcomingDates?: boolean;      // Default: true
  maxDatesToShow?: number;          // Default: 3

  // For 'payment' model (Stripe)
  stripePriceId?: string;           // e.g., "price_1234..."
  priceInCents?: number;            // e.g., 97500 for $975
  paymentButtonText?: string;       // Default: "Enroll Now"

  // Shipping
  requiresShipping?: boolean;       // Collect shipping address for physical materials

  // A residential stay sold online. Its prices replace priceInCents / stripePriceId.
  stay?: StayPricing;
}

/** Prices of a residential stay, in cents. The server prices every booking from these. */
export interface StayPricing {
  soloCents: number;                // one guest
  pairCents: number;                // two guests sharing a room, paid together
  depositCents: number;             // per room, to reserve; the balance is paid at the institute
}

/** A text link from one program page to another; hidden when the target has no open batch. */
export interface ProgramCrossLink {
  toSlug: string;
  line: string;
}

// Base section interface all sections extend
export interface BaseSection {
  id: string;
  type: string;
  order: number;
  isVisible: boolean;
}

// Hero Section
export interface HeroSection extends BaseSection {
  type: 'hero';
  title?: string;           // Override program name
  subtitle?: string;        // Override tagline
  backgroundImage?: string; // Override heroImage
  showBadges: boolean;      // Duration, location badges
}

// Description Section
export interface DescriptionSection extends BaseSection {
  type: 'description';
  heading: string;          // 'About This Program'
  content: string;          // Rich text / HTML
  highlightedContent?: string; // Secondary box
  highlightNote?: string;   // Small note with icon
}

// Features Section
export interface FeatureItem {
  icon: string;
  title: string;
  subtitle?: string;
  items?: string[];         // Expandable sub-items
}

export interface FeaturesSection extends BaseSection {
  type: 'features';
  heading: string;          // 'What's Included'
  subheading?: string;
  layout: 'grid' | 'list';  // 4-col grid or vertical list
  features: FeatureItem[];
}

// Outcomes Section
export interface OutcomesSection extends BaseSection {
  type: 'outcomes';
  heading: string;          // 'Expected Outcomes'
  subheading?: string;      // Optional subheading
  outcomes: string[];
  showLeadForm: boolean;    // Show "Ready to Transform?" form
}

// Pricing Section
export interface PricingPlan {
  name: string;
  price: string;
  originalPrice?: string;
  features: string[];
  ctaText: string;
  highlighted?: boolean;
}

export interface PricingSection extends BaseSection {
  type: 'pricing';
  heading: string;
  plans: PricingPlan[];
}

// FAQ Section
export interface FAQItem {
  question: string;
  answer: string;
}

export interface FAQSection extends BaseSection {
  type: 'faq';
  heading: string;
  faqs: FAQItem[];
}

// Testimonials Section
export interface TestimonialsSection extends BaseSection {
  type: 'testimonials';
  heading: string;
  testimonialIds?: string[]; // Reference specific testimonials
  limit?: number;            // Or just show N recent
}

// CTA Section
export interface CTAButton {
  text: string;
  link: string;
}

export interface CTASection extends BaseSection {
  type: 'cta';
  heading: string;
  subheading?: string;
  primaryButton: CTAButton;
  secondaryButton?: CTAButton;
  backgroundColor: 'dark' | 'primary' | 'accent' | 'warm' | 'cream';
}

// Image Gallery Section
export interface GalleryImage {
  url: string;
  caption?: string;
}

export interface ImageGallerySection extends BaseSection {
  type: 'gallery';
  heading?: string;
  images: GalleryImage[];
  layout: 'grid' | 'carousel';
}

// Custom HTML Section
export interface CustomHTMLSection extends BaseSection {
  type: 'custom';
  html: string;  // Raw HTML for embeds, videos, etc.
}

// Story Section - Narrative blocks with side images
export interface StoryBlock {
  heading: string;
  content: string;
  image?: string;
  imagePosition: 'left' | 'right';
  highlight?: string;
}

export interface StorySection extends BaseSection {
  type: 'story';
  eyebrow?: string;           // Small text above main heading
  heading: string;
  subheading?: string;
  blocks: StoryBlock[];
  theme: 'light' | 'warm' | 'sage' | 'cream';
}

// Journey Section - Day-by-day program timeline
export interface JourneyDay {
  day: string;                 // "Day 1" or "Week 1"
  title: string;
  description: string;
  activities: string[];
  image?: string;
  highlight?: boolean;
}

export interface JourneySection extends BaseSection {
  type: 'journey';
  eyebrow?: string;
  heading: string;
  subheading?: string;
  days: JourneyDay[];
  layout: 'timeline' | 'cards' | 'immersive';
}

// Transformation Section - Before/After stories
export interface TransformationStory {
  name: string;
  image?: string;
  condition: string;
  duration: string;
  beforeStats: { label: string; value: string }[];
  afterStats: { label: string; value: string }[];
  quote: string;
  program: string;
}

export interface TransformationSection extends BaseSection {
  type: 'transformation';
  eyebrow?: string;
  heading: string;
  subheading?: string;
  stories: TransformationStory[];
}

// Quote Section - Full-width inspirational quotes
export interface QuoteSection extends BaseSection {
  type: 'quote';
  quote: string;
  author?: string;
  authorTitle?: string;
  backgroundImage?: string;
  theme: 'dark' | 'light' | 'image' | 'minimal';
}

// Immersive Gallery Section - Magazine-style layout
export interface ImmersiveGalleryImage {
  url: string;
  caption?: string;
  size: 'large' | 'medium' | 'small';
  span?: number;  // Grid column span
}

export interface ImmersiveGallerySection extends BaseSection {
  type: 'immersive-gallery';
  heading?: string;
  subheading?: string;
  images: ImmersiveGalleryImage[];
  style: 'magazine' | 'mosaic' | 'editorial';
}

// Philosophy Section - Core principles/values
export interface PhilosophyPrinciple {
  number: number;
  title: string;
  description: string;
  icon: string;
  image?: string;
}

export interface PhilosophySection extends BaseSection {
  type: 'philosophy';
  eyebrow?: string;
  heading: string;
  subheading?: string;
  principles: PhilosophyPrinciple[];
  layout: 'cards' | 'accordion' | 'scroll';
}

// Stats Section - Key metrics/numbers
export interface StatItem {
  value: string;
  label: string;
  suffix?: string;
  prefix?: string;
}

export interface StatsSection extends BaseSection {
  type: 'stats';
  heading?: string;
  stats: StatItem[];
  theme: 'dark' | 'light' | 'accent' | 'warm' | 'cream';
}

// Union type of all section types
export type ProgramSection =
  | HeroSection
  | DescriptionSection
  | FeaturesSection
  | OutcomesSection
  | PricingSection
  | FAQSection
  | TestimonialsSection
  | CTASection
  | ImageGallerySection
  | CustomHTMLSection
  | StorySection
  | JourneySection
  | TransformationSection
  | QuoteSection
  | ImmersiveGallerySection
  | PhilosophySection
  | StatsSection;

// Section type literal union
export type SectionType = ProgramSection['type'];

// Main Program interface
export interface Program {
  id: string;
  slug: string;                    // URL-friendly ID: 'transform-your-health'

  // Basic Info
  name: string;                    // 'Transform Your Health'
  shortName?: string;              // 'TYH'
  tagline: string;                 // 'Pause. Reset. Restore.'
  type: 'residential' | 'digital';

  // Location (for residential programs)
  location?: {
    city: string;
    state: string;
  };

  // Pricing & Duration
  duration: string;                // '14 Days'
  price?: string;                  // '$975'
  originalPrice?: string;          // For discounts

  // Target Audience
  forWhom: string;                 // 'Those seeking full immersion...'

  // Media
  heroImage?: string;              // URL for hero section
  galleryImages?: string[];        // Optional image gallery

  // Rich content fields (from constants)
  description?: string;            // Full program description
  extendedDescription?: string;    // Extended narrative text
  schedule?: string;               // Schedule info (e.g., "Friday to Monday")
  alumni?: boolean;                // Alumni-only flag
  includesNote?: string;           // "Includes the same as..." note
  color?: 'primary' | 'secondary' | 'accent';  // Color theme
  cta?: string;                    // Call-to-action button text

  // Page Sections (ordered array)
  sections: ProgramSection[];

  // Display Options
  isPublished: boolean;
  isFeatured: boolean;
  showInNavigation: boolean;

  // SEO
  metaTitle?: string;
  metaDescription?: string;

  // Timestamps
  createdAt: string;
  updatedAt: string;

  // Quiz matching criteria (for program recommendation quiz)
  matchCriteria?: {
    goals: string[];
    format: string[];
    urgency: string[];
  };

  // Enrollment configuration
  enrollmentConfig?: EnrollmentConfig;

  // Text link to a related program, shown under the price box
  crossLink?: ProgramCrossLink;

  // Special offers
  offers?: ProgramOffer[];

  // Email template configuration
  emailConfig?: ProgramEmailConfig;
}

// Type for creating/updating programs (omit auto-generated fields)
export type ProgramInput = Omit<Program, 'id' | 'createdAt' | 'updatedAt'>;

// Section type info for the editor UI
export interface SectionTypeInfo {
  type: SectionType;
  label: string;
  icon: string;
  description: string;
}

// Available section types with metadata
export const SECTION_TYPES: SectionTypeInfo[] = [
  { type: 'hero', label: 'Hero', icon: 'image', description: 'Full-width cinematic hero banner with title and badges' },
  { type: 'story', label: 'Story', icon: 'book-open', description: 'Narrative blocks with side images for storytelling' },
  { type: 'journey', label: 'Journey', icon: 'map', description: 'Day-by-day program timeline with visuals' },
  { type: 'transformation', label: 'Transformation', icon: 'sparkles', description: 'Before/after success stories with stats' },
  { type: 'quote', label: 'Quote', icon: 'quote', description: 'Full-width inspirational quote section' },
  { type: 'immersive-gallery', label: 'Immersive Gallery', icon: 'layout', description: 'Magazine-style image gallery' },
  { type: 'philosophy', label: 'Philosophy', icon: 'compass', description: 'Core principles and values showcase' },
  { type: 'stats', label: 'Stats', icon: 'bar-chart', description: 'Key metrics and numbers display' },
  { type: 'description', label: 'Description', icon: 'file-text', description: 'Rich text content block with optional highlight' },
  { type: 'features', label: 'Features', icon: 'list', description: 'Feature grid or list with icons' },
  { type: 'outcomes', label: 'Outcomes', icon: 'target', description: 'Expected outcomes list with optional lead form' },
  { type: 'pricing', label: 'Pricing', icon: 'credit-card', description: 'Pricing plans comparison' },
  { type: 'faq', label: 'FAQ', icon: 'help-circle', description: 'Frequently asked questions accordion' },
  { type: 'testimonials', label: 'Testimonials', icon: 'message-square', description: 'Customer testimonials carousel' },
  { type: 'cta', label: 'Call to Action', icon: 'megaphone', description: 'Action banner with buttons' },
  { type: 'gallery', label: 'Image Gallery', icon: 'images', description: 'Image gallery grid or carousel' },
  { type: 'custom', label: 'Custom HTML', icon: 'code', description: 'Raw HTML for embeds and custom content' },
];

// Helper function to create a new section with defaults
export function createDefaultSection(type: SectionType, order: number): ProgramSection {
  const id = `section_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const base = { id, order, isVisible: true };

  switch (type) {
    case 'hero':
      return { ...base, type: 'hero', showBadges: true };
    case 'description':
      return { ...base, type: 'description', heading: 'About This Program', content: '' };
    case 'features':
      return { ...base, type: 'features', heading: "What's Included", layout: 'grid', features: [] };
    case 'outcomes':
      return { ...base, type: 'outcomes', heading: 'Expected Outcomes', outcomes: [], showLeadForm: false };
    case 'pricing':
      return { ...base, type: 'pricing', heading: 'Pricing', plans: [] };
    case 'faq':
      return { ...base, type: 'faq', heading: 'Frequently Asked Questions', faqs: [] };
    case 'testimonials':
      return { ...base, type: 'testimonials', heading: 'What Our Participants Say', limit: 3 };
    case 'cta':
      return {
        ...base,
        type: 'cta',
        heading: 'Ready to Get Started?',
        primaryButton: { text: 'Contact Us', link: '/contact' },
        backgroundColor: 'primary',
      };
    case 'gallery':
      return { ...base, type: 'gallery', images: [], layout: 'grid' };
    case 'custom':
      return { ...base, type: 'custom', html: '' };
    case 'story':
      return {
        ...base,
        type: 'story',
        heading: 'Your Journey Begins Here',
        blocks: [],
        theme: 'light'
      };
    case 'journey':
      return {
        ...base,
        type: 'journey',
        heading: 'Your Program Journey',
        days: [],
        layout: 'timeline'
      };
    case 'transformation':
      return {
        ...base,
        type: 'transformation',
        heading: 'Real Transformations',
        stories: []
      };
    case 'quote':
      return {
        ...base,
        type: 'quote',
        quote: 'Health is the gracious gift of God.',
        theme: 'dark'
      };
    case 'immersive-gallery':
      return {
        ...base,
        type: 'immersive-gallery',
        images: [],
        style: 'magazine'
      };
    case 'philosophy':
      return {
        ...base,
        type: 'philosophy',
        heading: 'Our Philosophy',
        principles: [],
        layout: 'cards'
      };
    case 'stats':
      return {
        ...base,
        type: 'stats',
        stats: [],
        theme: 'dark'
      };
    default:
      throw new Error(`Unknown section type: ${type}`);
  }
}

// Helper to create an empty program
export function createEmptyProgram(): Omit<Program, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    slug: '',
    name: '',
    tagline: '',
    type: 'digital',
    duration: '',
    forWhom: '',
    // Rich content fields
    description: '',
    extendedDescription: '',
    schedule: '',
    alumni: false,
    includesNote: '',
    color: undefined,
    cta: '',
    sections: [],
    isPublished: false,
    isFeatured: false,
    showInNavigation: false,
  };
}
