// Analytics type definitions for GA4 and Microsoft Clarity

// E-commerce item for GA4
export interface GA4Item {
  item_id: string;
  item_name: string;
  item_brand?: string;
  item_category?: string;
  item_category2?: string;
  item_category3?: string;
  item_variant?: string;
  price: number;
  quantity: number;
  currency?: string;
  discount?: number;
  index?: number;
}

// E-commerce events
export interface ViewItemEvent {
  currency: string;
  value: number;
  items: GA4Item[];
}

export interface ViewItemListEvent {
  item_list_id?: string;
  item_list_name?: string;
  items: GA4Item[];
}

export interface AddToCartEvent {
  currency: string;
  value: number;
  items: GA4Item[];
}

export interface RemoveFromCartEvent {
  currency: string;
  value: number;
  items: GA4Item[];
}

export interface ViewCartEvent {
  currency: string;
  value: number;
  items: GA4Item[];
}

export interface BeginCheckoutEvent {
  currency: string;
  value: number;
  coupon?: string;
  items: GA4Item[];
}

export interface AddShippingInfoEvent {
  currency: string;
  value: number;
  coupon?: string;
  shipping_tier?: string;
  items: GA4Item[];
}

export interface AddPaymentInfoEvent {
  currency: string;
  value: number;
  coupon?: string;
  payment_type?: string;
  items: GA4Item[];
}

export interface PurchaseEvent {
  transaction_id: string;
  currency: string;
  value: number;
  tax?: number;
  shipping?: number;
  coupon?: string;
  items: GA4Item[];
}

// Lead generation events
export interface GenerateLeadEvent {
  currency?: string;
  value?: number;
  lead_source?: string;
  form_name?: string;
  form_id?: string;
  program_name?: string;
}

// Form tracking events
export interface FormStartEvent {
  form_name: string;
  form_id?: string;
}

export interface FormSubmitEvent {
  form_name: string;
  form_id?: string;
  success: boolean;
  error_message?: string;
}

// Search event
export interface SearchEvent {
  search_term: string;
  search_category?: string;
  results_count?: number;
}

// Landing-page (/lp/*) events — fired from adPixels.ts + useKeywordVariant.
// `kw_variant` is registered as a user-scoped custom dimension in GA4.
export interface LpViewEvent {
  landing_page_slug: string;
  kw_variant: string;
}

export interface LpKwVariantSeenEvent {
  kw_variant: string;
  landing_page_slug: string;
  matched: boolean;
}

export interface LpFormSubmitEvent {
  landing_page_slug: string;
  kw_variant: string;
  form_id?: string;
  success: boolean;
  error_message?: string;
}

export interface LpExitIntentShownEvent {
  landing_page_slug: string;
}

export interface LpExitIntentConvertedEvent {
  landing_page_slug: string;
}

export interface LpPaymentClickedEvent {
  landing_page_slug: string;
  kw_variant: string;
}

export interface LpCheckoutFailedEvent {
  landing_page_slug: string;
  reason: string;
}

// Quiz events (taxonomy §3.7). Event names use object_action with -ed suffix.
export interface QuizStartEvent {
  quiz_name: string;
  quiz_id?: string;
}

export interface QuizCompleteEvent {
  quiz_name: string;
  quiz_id?: string;
  score?: number;
  result?: string;
}

export interface QuizProgramRecommendationClickedEvent {
  quiz_id: string;
  recommended_program_slug: string;
  recommended_program_name: string;
  score?: number;
}

export interface AssessmentStartedEvent {
  assessment_id: string;
  assessment_name?: string;
}

export interface AssessmentCompletedEvent {
  assessment_id: string;
  assessment_name?: string;
  // Numeric domain scores per Aditya's taxonomy §10 decision (2026-05-16).
  // Aggregate signals only, no patient identifiers.
  domain_scores?: Record<string, number>;
  overall_score?: number;
  score_level?: string;
}

// Booking events
export interface BookingStartedEvent {
  event_type_name: string;
  event_type_id?: string;
  duration?: number;
}

export interface BookingCompletedEvent {
  event_type_name: string;
  event_type_id?: string;
  booking_id: string;
  duration?: number;
  scheduled_date?: string;
}

// CTA click event
export interface CTAClickEvent {
  cta_text: string;
  cta_location: string;
  cta_destination?: string;
}

// Video play event
export interface VideoPlayEvent {
  video_title: string;
  video_url?: string;
  video_provider?: string;
  video_current_time?: number;
  video_duration?: number;
  video_percent?: number;
}

// Scroll depth event
export interface ScrollDepthEvent {
  percent_scrolled: number;
  page_location: string;
}

// User properties
export interface UserProperties {
  user_id?: string;
  user_type?: 'guest' | 'customer' | 'staff' | 'admin' | 'superadmin';
  email?: string;
}

// Page view event
export interface PageViewEvent {
  page_title?: string;
  page_location?: string;
  page_path?: string;
  page_referrer?: string;
}

// Auth events
export interface SignUpEvent {
  method: 'email' | 'google' | 'phone';
}

export interface LoginEvent {
  method: 'email' | 'google' | 'phone';
}

// Favorite toggle event
export interface FavoriteToggleEvent {
  item_id: string;
  item_name: string;
  item_category?: string;
  action: 'add' | 'remove';
}

// Clarity custom tag types
export interface ClarityTags {
  user_type?: string;
  page_category?: string;
  cart_value?: string;
  conversion_flow?: string;
  [key: string]: string | undefined;
}

// Analytics config
export interface AnalyticsConfig {
  ga4MeasurementId: string;
  clarityProjectId: string;
  debug: boolean;
  enabled: boolean;
}

// Program Enrollment Events
//
// `program_slug` is the canonical readable identifier per taxonomy §10 decision
// (2026-05-16): slugs over Firestore doc IDs for GA4 report readability.
// `program_id` is kept as a secondary param when available for cross-reference
// against backend logs.
export interface ViewProgramEvent {
  program_slug: string;
  program_id?: string;
  program_name: string;
  program_type: 'digital' | 'residential';
  value?: number;
  currency?: string;
}

export interface BeginEnrollmentEvent {
  program_slug: string;
  program_id?: string;
  program_name: string;
  schedule_id?: string;
  value?: number;
  currency?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
}

export interface EnrollmentCompleteEvent {
  program_slug: string;
  program_id?: string;
  program_name: string;
  transaction_id: string;
  value: number;
  currency: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
}

// Program detail page section interactions (taxonomy §3.3)
export interface ProgramSectionVisibleEvent {
  program_slug: string;
  section_name: string;
}

export interface ProgramFaqExpandedEvent {
  program_slug: string;
  question_index: number;
  question_text?: string;
}

export interface ProgramEnrollCtaClickedEvent {
  program_slug: string;
  program_name: string;
  cta_location: 'hero' | 'pricing' | 'final' | 'sticky' | 'section';
}

// Enrollment funnel intermediate events (taxonomy §3.4)
export interface EnrollmentCouponAppliedEvent {
  program_slug: string;
  coupon: string;
  discount_value: number;
  currency?: string;
}

export interface EnrollmentPaymentInfoAddedEvent {
  program_slug: string;
  value: number;
  currency: string;
  payment_type: 'card' | 'apple_pay' | 'google_pay' | string;
}

// Homepage events (taxonomy §3.2). Each carries an implicit page_surface='homepage'
// which is auto-attached by sendEvent based on pathname.
export interface HomepageHeroCtaClickedEvent {
  cta_text: string;
  cta_destination: string;
  slide_index: number;
  is_secondary?: boolean;
}

export interface HomepageHeroSlideChangedEvent {
  slide_index: number;
  direction: 'prev' | 'next' | 'dot' | 'auto';
}

export interface HomepageHealthFocusClickedEvent {
  focus_area: string;
  destination: string;
}

export interface HomepageProgramCardClickedEvent {
  program_slug: string;
  program_name: string;
  program_type: 'digital' | 'residential';
  card_position: number;
}

export interface HomepageQuizCtaClickedEvent {
  cta_text?: string;
  destination?: string;
}

export interface HomepageSectionVisibleEvent {
  section_name: string;
}

export interface HomepageFaqExpandedEvent {
  question_index: number;
  question_text?: string;
}

// Sitewide scroll depth (taxonomy §3.1). One event per milestone per page.
export interface ScrollDepthMilestoneEvent {
  percent_scrolled: 25 | 50 | 75 | 90;
}

// Navigation Events
export interface NavigationClickEvent {
  nav_item: string;
  nav_destination: string;
  nav_type: 'direct' | 'dropdown' | 'mobile';
  is_logged_in: boolean;
}

export interface MenuOpenEvent {
  menu_type: 'mobile' | 'dropdown';
}

// Hero Events
export interface HeroSlideChangeEvent {
  slide_index: number;
  direction: 'prev' | 'next' | 'dot';
}

export interface HealthFocusClickEvent {
  focus_area: string;
  destination: string;
}

// Chatbot Events
export interface ChatbotInteractionEvent {
  action: 'open' | 'close' | 'message_sent' | 'callback_requested' | 'minimize';
  message_count?: number;
}

// Cart Enhancement Events
export interface CartQuantityChangeEvent {
  item_id: string;
  item_name: string;
  direction: 'increase' | 'decrease';
  old_quantity: number;
  new_quantity: number;
}

export interface CartClearEvent {
  items_count: number;
  total_value: number;
}

// Contact Section Events
export interface ContactTabClickEvent {
  tab_id: string;
  tab_label: string;
}

export interface ContactInfoClickEvent {
  contact_type: 'email' | 'phone';
}

// Testimonials Events
export interface TestimonialScrollEvent {
  direction: 'left' | 'right';
}

export interface TestimonialVideoClickEvent {
  testimonial_name: string;
  video_url: string;
}

// Upcoming Events
export interface EventRegisterClickEvent {
  program_id: string;
  program_name: string;
  schedule_date: string;
}

// Dashboard Events
export interface DashboardViewEvent {
  user_id?: string;
}

export interface DashboardActionClickEvent {
  action_label: string;
}

export interface AppDownloadClickEvent {
  platform: 'ios' | 'android';
}

// ==================== Tier 2 Batch 6b: Auth + Account ====================
// Auth method selection — fires when user clicks one of the auth provider
// buttons on the login screen (Google / Email / Phone). Captured separately
// from `login` so we can measure intent vs successful auth (taxonomy §5).
export interface LoginMethodSelectedEvent {
  method: 'email' | 'google' | 'phone';
}

// Password reset request — fires when the forgot-password form is submitted
// successfully (after sendPasswordResetEmail resolves). No PII in props.
export interface PasswordResetStartedEvent {
  // Intentionally empty: no email/phone/uid in event params.
  // setUserId is handled separately via setUserId().
  method?: 'email';
}

// Verification email triggered — fires after sendEmailVerification succeeds
// (signup or resend on the email-verification screen). No PII in props.
export interface EmailVerificationSentEvent {
  // Empty by design — no identifiers.
  source?: 'signup' | 'resend';
}

// Logout — fires when user clicks sign-out. No PII in props.
export interface LogoutEvent {
  // Empty by design.
  source?: 'header' | 'account_page' | 'verification_screen' | 'admin' | 'other';
}

// ==================== Tier 2 Batch 6a: Navigation + Footer ====================
// Distinct from the Tier 1 NavigationClickEvent / MenuOpenEvent / AppDownloadClickEvent
// above — these map to the documented-optional events in taxonomy §5 (Navigation).

export interface NavLinkClickedEvent {
  nav_item: string;
  nav_destination: string;
  nav_type: 'primary' | 'dropdown' | 'mobile' | 'footer';
  is_authenticated: boolean;
}

export interface MobileMenuOpenedEvent {
  menu_type: 'mobile';
}

export interface ThemeToggledEvent {
  new_theme: 'light' | 'dark';
}

export interface DropdownOpenedEvent {
  menu_name: string;
}

export type ProfileMenuOpenedEvent = Record<string, never>;

export interface CartIconClickedEvent {
  cart_item_count: number;
  cart_value: number;
}

export interface AppDownloadClickedEvent {
  platform: 'ios' | 'android';
  cta_location: string;
}

export interface FloatingCtaDismissedEvent {
  scroll_depth_at_dismiss: number;
}

// ==================== Tier 2 Batch 6c: Store + Cart ====================
// Store / product / cart edge-case events (taxonomy §5). Custom events fired
// alongside the GA4 spec events (view_item / add_to_cart / remove_from_cart /
// add_to_wishlist) that Batch 1 already wired.

export interface StoreSearchEvent {
  search_term: string;
  results_count: number;
}

export interface StoreFilterAppliedEvent {
  filter_type: string;
  filter_value: string;
}

export interface ProductCardClickedEvent {
  item_id: string;
  item_name: string;
  item_category?: string;
  card_position: number;
}

export interface ProductVariantSelectedEvent {
  item_id: string;
  variant_id: string;
  variant_name?: string;
}

export interface ProductQuantityChangedEvent {
  item_id: string;
  direction: 'increase' | 'decrease';
  old_qty: number;
  new_qty: number;
}

export interface ProductFavoriteToggledEvent {
  item_id: string;
  item_name: string;
  action: 'add' | 'remove';
}

export interface ProductSubscriptionToggledEvent {
  item_id: string;
  subscription_interval?: string;
  is_subscription: boolean;
}

// ==================== Tier 2 Batch 6d: Workshops + Contact + LP forms ====================
// Taxonomy §5 — workshops list/detail filtering, contact form micro-events,
// and LP form started/field-focus/submission-failed enhancements.
//
// PHI safety: `field_name` events carry the field LABEL only, never the user's
// typed VALUE. `contact_info_clicked` carries an enum, never the actual address.

// Workshops (taxonomy §5.1)
export interface WorkshopsFilterAppliedEvent {
  status_filter: 'all' | 'live' | 'upcoming' | 'past';
  tags?: string[];
}

export interface WorkshopCardClickedEvent {
  workshop_id: string;
  workshop_name: string;
}

export interface WorkshopRegisterClickedEvent {
  workshop_id: string;
  workshop_name?: string;
  /**
   * 'hero' and 'sticky' were added with the workshop page redesign. Previously the
   * event fired ONLY for the `live` state's Join CTA ('detail'), so register intent
   * on an upcoming workshop — the state that actually converts — was unmeasurable.
   * Expect a step-change in this event's volume from that release onward.
   */
  cta_location?: 'card' | 'featured' | 'detail' | 'hero' | 'sticky' | 'section' | 'poster';
}

/** Fires once per section per session on the workshop detail page. */
export interface WorkshopSectionVisibleEvent {
  workshop_id: string;
  section_type: string;
}

export interface WorkshopSubscribeSubmittedEvent {
  // Intentionally no PII — just a marker that the form was submitted.
  form_id?: string;
}

// Contact form micro-events (taxonomy §5.2)
export type ContactFormType = 'individual' | 'care_partner' | 'partnership' | 'media' | 'volunteer';

export interface FormStartedEvent {
  form_id: string;
  form_name: string;
}

export interface FormFieldFocusedEvent {
  form_id: string;
  // ONLY the field label/name (e.g. "email", "phone"). NEVER the value.
  field_name: string;
}

export interface ContactFormTypeSelectedEvent {
  form_type: ContactFormType;
}

export interface ContactFormSubmittedEvent {
  form_type: ContactFormType;
}

export interface ContactInfoClickedEvent {
  // enum — NEVER the actual email/phone string
  contact_type: 'email' | 'phone';
}

// LP form enhancements (taxonomy §5.3)
export interface LpFormStartedEvent {
  landing_page_slug: string;
  form_id: string;
}

export interface LpFormFieldFocusedEvent {
  landing_page_slug: string;
  // ONLY the field label/name (e.g. "email", "phone"). NEVER the value.
  field_name: string;
  form_id?: string;
}

export interface LpFormSubmissionFailedEvent {
  landing_page_slug: string;
  error_code?: string | number;
  form_id?: string;
}

// ==================== Tier 2 Batch 6e: Booking + Donations + Misc ====================
// Taxonomy §5. NOTE: existing BookingStartedEvent + BookingCompletedEvent
// (defined earlier in this file) are reused for the booking_started and
// booking_completed events. Wiring lives elsewhere — these events MUST NOT
// fire from inside /book/* (PHI-gated routes); they fire only from public
// surfaces if/when those CTAs exist. See task notes.

// Booking — calendar date selection. Only fires from public surfaces.
export interface BookingDateSelectedEvent {
  event_type_id?: string;
  selected_date: string; // ISO yyyy-mm-dd, no PHI.
}

// Booking — time slot selection.
export interface BookingTimeSelectedEvent {
  event_type_id?: string;
  selected_time: string; // ISO time string, no PHI.
  timezone?: string;
}

// Booking — final-step form submitted.
export interface BookingFormSubmittedEvent {
  event_type_id?: string;
}

// Booking — reschedule flow entry.
export interface BookingRescheduleStartedEvent {
  booking_id: string;
}

// Booking — cancellation confirmed.
export interface BookingCancelledEvent {
  booking_id: string;
  reason?: string;
}

// Donations — frequency toggle (one-time vs monthly).
export interface DonationFrequencySelectedEvent {
  frequency: 'one_time' | 'monthly';
}

// Donations — amount selection (preset or custom).
export interface DonationAmountSelectedEvent {
  amount: number;
  source: 'preset' | 'custom';
}

// Donations — donate button click → Stripe redirect.
export interface DonationInitiatedEvent {
  amount: number;
  frequency: 'one_time' | 'monthly';
}

// Donations — return from Stripe with success.
export interface DonationCompletedEvent {
  transaction_id: string;
  amount: number;
  frequency: 'one_time' | 'monthly';
}

// Sitewide — outbound link click. link_url is external by definition (not PHI);
// link_text is truncated to 100 chars by the helper.
export interface OutboundLinkClickEvent {
  link_url: string;
  link_text: string;
  page_surface?: string;
}

// Sitewide — social link in footer/nav.
export interface SocialLinkClickedEvent {
  platform: 'facebook' | 'instagram' | 'youtube' | 'linkedin';
}

// Sitewide — ErrorBoundary caught render error. Messages and stacks are
// redacted (emails / phones stripped) by the helper before reaching here.
export interface ErrorBoundaryCaughtEvent {
  error_message_redacted: string;
  component_stack_redacted: string;
  page_surface?: string;
}

// Declare global window types for GA4 and Clarity
declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
    clarity: (...args: unknown[]) => void;
    /** Meta Pixel (services/analytics/metaPixel.ts). */
    fbq?: import('../services/analytics/metaPixel').FbqFunction;
    _fbq?: import('../services/analytics/metaPixel').FbqFunction;
  }
}
