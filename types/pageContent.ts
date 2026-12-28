/**
 * Page Content CMS Types
 *
 * Type definitions for editable page sections, facility content,
 * app content, and homepage section headers.
 */

import { ContentItem } from './siteContent';

// ============================================================================
// PAGE SECTIONS (For any page's editable text/content sections)
// ============================================================================

/**
 * Generic page section for editable text blocks on any page
 * Used for: About hero, Origins, Philosophy, Impact, Digitisation
 *           Contact hero, form types, Testimonials hero, etc.
 */
export interface PageSection extends ContentItem {
  pageId: string;           // Page identifier: 'about', 'facilities', 'contact', etc.
  sectionId: string;        // Section identifier: 'hero', 'origins', 'philosophy', etc.
  title?: string;
  subtitle?: string;
  description?: string;
  content?: string;         // Rich text / HTML content
  imageUrl?: string;
  buttonText?: string;
  buttonLink?: string;
  items?: PageSectionItem[];
  metadata?: Record<string, unknown>;
}

/**
 * Item within a page section (for lists, features, etc.)
 */
export interface PageSectionItem {
  id: string;
  title?: string;
  description?: string;
  icon?: string;
  imageUrl?: string;
  linkText?: string;
  linkUrl?: string;
  order: number;
}

// ============================================================================
// FACILITY CONTENT
// ============================================================================

/**
 * Facility gallery item for the Facilities page
 */
export interface FacilityGalleryItem extends ContentItem {
  title: string;
  description?: string;
  imageUrl: string;
  category: string;         // 'campus', 'dining', 'garden', 'accommodation', etc.
  alt?: string;
}

/**
 * Facility service for the "What We Offer" section
 */
export interface FacilityService extends ContentItem {
  title: string;
  description?: string;
  icon?: string;            // Lucide icon name
  features: string[];
  imageUrl?: string;
}

// ============================================================================
// APP PAGE CONTENT
// ============================================================================

/**
 * App page stat (for the 3 stats shown on the App page)
 */
export interface AppStat extends ContentItem {
  value: string;            // "4.9"
  label: string;            // "App Store Rating"
  icon?: string;            // Lucide icon name
  description?: string;
}

/**
 * App page testimonial (for the 3 testimonials on App page)
 */
export interface AppTestimonial extends ContentItem {
  quote: string;
  author: string;
  authorTitle?: string;     // "TYH Graduate"
  rating: number;           // 1-5
  imageUrl?: string;
}

// ============================================================================
// HOMEPAGE SECTION HEADERS
// ============================================================================

/**
 * Section header for homepage components
 * Used for: FAQ, Testimonials, WisdomVideos, WhyChoose section headers
 */
export interface HomepageSectionHeader extends ContentItem {
  sectionId: string;        // 'faq', 'testimonials', 'wisdomVideos', 'whyChoose'
  title: string;
  subtitle?: string;
  description?: string;
  highlightedWord?: string; // For colored highlight in title
}

// ============================================================================
// CONTACT PAGE CONTENT
// ============================================================================

/**
 * Contact form type option
 */
export interface ContactFormType extends ContentItem {
  title: string;
  description: string;
  icon: string;             // Lucide icon name
  formFields?: string[];    // List of required fields
  recipientEmail?: string;  // Where form submissions go
}

// ============================================================================
// TESTIMONIALS PAGE CONTENT
// ============================================================================

/**
 * Testimonials page outcome stat
 */
export interface TestimonialOutcome extends ContentItem {
  value: string;            // "85%"
  label: string;            // "Report improved energy"
  icon?: string;
}

// ============================================================================
// CONTENT TYPE METADATA EXTENSION
// ============================================================================

/**
 * Extended site content types for the new collections
 */
export type PageContentType =
  | 'page_section'
  | 'facility_gallery'
  | 'facility_service'
  | 'app_stat'
  | 'app_testimonial'
  | 'homepage_section_header'
  | 'contact_form_type'
  | 'testimonial_outcome';

/**
 * Collection mappings for new content types
 */
export const PAGE_CONTENT_COLLECTIONS: Record<PageContentType, string> = {
  page_section: 'lifeline_page_sections',
  facility_gallery: 'lifeline_facility_gallery',
  facility_service: 'lifeline_facility_services',
  app_stat: 'lifeline_app_stats',
  app_testimonial: 'lifeline_app_testimonials',
  homepage_section_header: 'lifeline_homepage_sections',
  contact_form_type: 'lifeline_contact_form_types',
  testimonial_outcome: 'lifeline_testimonial_outcomes',
};
