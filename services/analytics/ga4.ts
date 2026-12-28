// Google Analytics 4 service

import { analyticsConfig, isGA4Enabled } from './config';
import { sanitizeEventProperties, getPageSurface } from './utils';

/** Sent on window once GA4 has started, so the page tracker can count the page the visitor is on. */
export const GA4_STARTED_EVENT = 'll:ga4-started';
import type {
  PageViewEvent,
  ViewItemEvent,
  ViewItemListEvent,
  AddToCartEvent,
  RemoveFromCartEvent,
  ViewCartEvent,
  BeginCheckoutEvent,
  AddShippingInfoEvent,
  AddPaymentInfoEvent,
  PurchaseEvent,
  GenerateLeadEvent,
  FormStartEvent,
  FormSubmitEvent,
  SearchEvent,
  QuizStartEvent,
  QuizCompleteEvent,
  BookingStartedEvent,
  BookingCompletedEvent,
  CTAClickEvent,
  VideoPlayEvent,
  ScrollDepthEvent,
  SignUpEvent,
  LoginEvent,
  FavoriteToggleEvent,
  UserProperties,
  // Program events
  ViewProgramEvent,
  BeginEnrollmentEvent,
  EnrollmentCompleteEvent,
  ProgramSectionVisibleEvent,
  ProgramFaqExpandedEvent,
  ProgramEnrollCtaClickedEvent,
  EnrollmentCouponAppliedEvent,
  EnrollmentPaymentInfoAddedEvent,
  // Homepage events
  HomepageHeroCtaClickedEvent,
  HomepageHeroSlideChangedEvent,
  HomepageHealthFocusClickedEvent,
  HomepageProgramCardClickedEvent,
  HomepageQuizCtaClickedEvent,
  HomepageSectionVisibleEvent,
  HomepageFaqExpandedEvent,
  // Sitewide scroll
  ScrollDepthMilestoneEvent,
  // Quiz / assessment additions
  QuizProgramRecommendationClickedEvent,
  AssessmentStartedEvent,
  AssessmentCompletedEvent,
  // Navigation events
  NavigationClickEvent,
  MenuOpenEvent,
  // Hero events
  HeroSlideChangeEvent,
  HealthFocusClickEvent,
  // Chatbot events
  ChatbotInteractionEvent,
  // Auth/Account additions (Batch 6b)
  LoginMethodSelectedEvent,
  PasswordResetStartedEvent,
  EmailVerificationSentEvent,
  LogoutEvent,
  // Cart enhancement events
  CartQuantityChangeEvent,
  CartClearEvent,
  // Contact events
  ContactTabClickEvent,
  ContactInfoClickEvent,
  // Testimonials events
  TestimonialScrollEvent,
  TestimonialVideoClickEvent,
  // Upcoming events
  EventRegisterClickEvent,
  // Dashboard events
  DashboardViewEvent,
  DashboardActionClickEvent,
  AppDownloadClickEvent,
  // Tier 2 Batch 6a: Navigation + Footer
  NavLinkClickedEvent,
  MobileMenuOpenedEvent,
  ThemeToggledEvent,
  DropdownOpenedEvent,
  ProfileMenuOpenedEvent,
  CartIconClickedEvent,
  AppDownloadClickedEvent,
  FloatingCtaDismissedEvent,
  // Tier 2 Batch 6c: Store + Cart
  StoreSearchEvent,
  StoreFilterAppliedEvent,
  ProductCardClickedEvent,
  ProductVariantSelectedEvent,
  ProductQuantityChangedEvent,
  ProductFavoriteToggledEvent,
  ProductSubscriptionToggledEvent,
  // Tier 2 Batch 6d: Workshops + Contact + LP forms
  WorkshopsFilterAppliedEvent,
  WorkshopCardClickedEvent,
  WorkshopRegisterClickedEvent,
  WorkshopSectionVisibleEvent,
  WorkshopSubscribeSubmittedEvent,
  FormStartedEvent,
  FormFieldFocusedEvent,
  ContactFormTypeSelectedEvent,
  ContactFormSubmittedEvent,
  ContactInfoClickedEvent,
  LpFormStartedEvent,
  LpFormFieldFocusedEvent,
  LpFormSubmissionFailedEvent,
  // Tier 2 Batch 6e: Booking + Donations + Misc
  BookingDateSelectedEvent,
  BookingTimeSelectedEvent,
  BookingFormSubmittedEvent,
  BookingRescheduleStartedEvent,
  BookingCancelledEvent,
  DonationFrequencySelectedEvent,
  DonationAmountSelectedEvent,
  DonationInitiatedEvent,
  DonationCompletedEvent,
  OutboundLinkClickEvent,
  SocialLinkClickedEvent,
  ErrorBoundaryCaughtEvent,
} from '@/types/analytics';

class GA4Service {
  private initialized = false;
  private userId: string | null = null;

  /**
   * Initialize GA4 (called after script loads)
   *
   * GA4 counts every visitor from the first hit; there is no cookie sheet and no wait for consent
   * (owner, 29 Oct 2026). PHI routes stay blocked by the route gate in index.html.
   */
  initialize(): void {
    if (!isGA4Enabled() || this.initialized || typeof window === 'undefined') return;
    this.start();
  }

  /** True once GA4 measures this page load. */
  isStarted(): boolean {
    return this.initialized;
  }

  private start(): void {
    if (this.initialized || !window.gtag) return;
    window.gtag('config', analyticsConfig.ga4MeasurementId, {
      // GA4 treats the mere presence of debug_mode as "debug traffic", even when it is false.
      ...(analyticsConfig.debug ? { debug_mode: true } : {}),
      ...(this.userId ? { user_id: this.userId } : {}),
      send_page_view: false, // We'll handle page views manually
    });
    this.initialized = true;
    this.log('GA4 initialized');
    window.dispatchEvent(new Event(GA4_STARTED_EVENT));
  }

  /**
   * Send event to GA4. Properties are:
   *   - auto-augmented with `page_surface` (taxonomy §2.3) when not explicitly
   *     provided. This ensures every event carries the surface label without
   *     requiring every call site to pass it.
   *   - passed through sanitizeEventProperties() as defense in depth against
   *     PHI leaking even when a call site forgets.
   */
  private sendEvent(eventName: string, params?: Record<string, unknown>): void {
    if (!isGA4Enabled() || typeof window === 'undefined' || !window.gtag) {
      this.log(`GA4 not available, skipping event: ${eventName}`, params);
      return;
    }
    // Before the visitor agrees, GA4 has not started: nothing is measured.
    if (!this.initialized) {
      this.log(`GA4 waiting for consent, skipping event: ${eventName}`);
      return;
    }

    const pathname = typeof window !== 'undefined' && window.location ? window.location.pathname : '/';
    const enriched: Record<string, unknown> = {
      ...(params || {}),
    };
    if (!('page_surface' in enriched)) {
      enriched.page_surface = getPageSurface(pathname);
    }

    const safe = sanitizeEventProperties(enriched);
    window.gtag('event', eventName, safe);
    this.log(`GA4 event sent: ${eventName}`, safe);
  }

  /**
   * Debug logging
   */
  private log(message: string, data?: unknown): void {
    if (analyticsConfig.debug) {
      console.log(`[GA4] ${message}`, data ?? '');
    }
  }

  // ==================== User Properties ====================

  /**
   * Set user properties
   */
  setUserProperties(properties: UserProperties): void {
    if (!isGA4Enabled() || typeof window === 'undefined' || !window.gtag) return;

    window.gtag('set', 'user_properties', properties);
    this.log('User properties set', properties);
  }

  /**
   * Set user ID
   */
  setUserId(userId: string | null): void {
    if (!isGA4Enabled() || typeof window === 'undefined' || !window.gtag) return;

    this.userId = userId;
    // A config call starts GA4, so before consent the id waits for start().
    if (!this.initialized) return;
    window.gtag('config', analyticsConfig.ga4MeasurementId, {
      user_id: userId,
    });
    this.log('User ID set', userId);
  }

  // ==================== Page Tracking ====================

  /**
   * Track page view
   */
  pageView(event: PageViewEvent): void {
    this.sendEvent('page_view', {
      page_title: event.page_title,
      page_location: event.page_location,
      page_path: event.page_path,
      page_referrer: event.page_referrer,
    });
  }

  // ==================== E-commerce Events ====================

  /**
   * Track view_item (product detail page)
   */
  viewItem(event: ViewItemEvent): void {
    this.sendEvent('view_item', {
      currency: event.currency,
      value: event.value,
      items: event.items,
    });
  }

  /**
   * Track view_item_list (store/category page)
   */
  viewItemList(event: ViewItemListEvent): void {
    this.sendEvent('view_item_list', {
      item_list_id: event.item_list_id,
      item_list_name: event.item_list_name,
      items: event.items,
    });
  }

  /**
   * Track add_to_cart
   */
  addToCart(event: AddToCartEvent): void {
    this.sendEvent('add_to_cart', {
      currency: event.currency,
      value: event.value,
      items: event.items,
    });
  }

  /**
   * Track remove_from_cart
   */
  removeFromCart(event: RemoveFromCartEvent): void {
    this.sendEvent('remove_from_cart', {
      currency: event.currency,
      value: event.value,
      items: event.items,
    });
  }

  /**
   * Track view_cart
   */
  viewCart(event: ViewCartEvent): void {
    this.sendEvent('view_cart', {
      currency: event.currency,
      value: event.value,
      items: event.items,
    });
  }

  /**
   * Track begin_checkout
   */
  beginCheckout(event: BeginCheckoutEvent): void {
    this.sendEvent('begin_checkout', {
      currency: event.currency,
      value: event.value,
      coupon: event.coupon,
      items: event.items,
    });
  }

  /**
   * Track add_shipping_info
   */
  addShippingInfo(event: AddShippingInfoEvent): void {
    this.sendEvent('add_shipping_info', {
      currency: event.currency,
      value: event.value,
      coupon: event.coupon,
      shipping_tier: event.shipping_tier,
      items: event.items,
    });
  }

  /**
   * Track add_payment_info
   */
  addPaymentInfo(event: AddPaymentInfoEvent): void {
    this.sendEvent('add_payment_info', {
      currency: event.currency,
      value: event.value,
      coupon: event.coupon,
      payment_type: event.payment_type,
      items: event.items,
    });
  }

  /**
   * Track checkout_coupon_applied — fires when handleApplyCoupon succeeds.
   * Distinct from begin_checkout's coupon param: this event fires the moment
   * a code is accepted, regardless of step transition.
   */
  checkoutCouponApplied(params: { coupon: string; discount_value: number; currency?: string }): void {
    this.sendEvent('checkout_coupon_applied', {
      coupon: params.coupon,
      discount_value: params.discount_value,
      currency: params.currency || 'USD',
    });
  }

  /**
   * Track checkout_shipping_method_selected — fires when user picks a
   * shipping method (standard / pickup). Different from add_shipping_info
   * which fires at the step transition. This is needed to measure how
   * many users hover/toggle between shipping options.
   */
  checkoutShippingMethodSelected(params: { shipping_tier: string }): void {
    this.sendEvent('checkout_shipping_method_selected', {
      shipping_tier: params.shipping_tier,
    });
  }

  /**
   * Track checkout_error_shown — fires when an error message is rendered
   * to the user during checkout. error_message is truncated and PII-stripped
   * by sanitizeForAnalytics() in sendEvent.
   */
  checkoutErrorShown(params: { error_code?: string; error_message?: string; step: string }): void {
    this.sendEvent('checkout_error_shown', {
      error_code: params.error_code || 'unknown',
      error_message: params.error_message,
      step: params.step,
    });
  }

  /**
   * Track purchase
   */
  purchase(event: PurchaseEvent): void {
    this.sendEvent('purchase', {
      transaction_id: event.transaction_id,
      currency: event.currency,
      value: event.value,
      tax: event.tax,
      shipping: event.shipping,
      coupon: event.coupon,
      items: event.items,
    });
  }

  // ==================== Lead Generation ====================

  /**
   * Track generate_lead
   */
  generateLead(event: GenerateLeadEvent): void {
    this.sendEvent('generate_lead', {
      currency: event.currency,
      value: event.value,
      lead_source: event.lead_source,
      form_name: event.form_name,
      form_id: event.form_id,
      program_name: event.program_name,
    });
  }

  // ==================== Form Tracking ====================

  /**
   * Track form_start (first interaction)
   */
  formStart(event: FormStartEvent): void {
    this.sendEvent('form_start', {
      form_name: event.form_name,
      form_id: event.form_id,
    });
  }

  /**
   * Track form_submit
   */
  formSubmit(event: FormSubmitEvent): void {
    this.sendEvent('form_submit', {
      form_name: event.form_name,
      form_id: event.form_id,
      success: event.success,
      error_message: event.error_message,
    });
  }

  // ==================== Search ====================

  /**
   * Track search
   */
  search(event: SearchEvent): void {
    this.sendEvent('search', {
      search_term: event.search_term,
      search_category: event.search_category,
      results_count: event.results_count,
    });
  }

  // ==================== Quiz Events ====================

  /**
   * Track quiz_started (taxonomy §3.7). Event name uses -ed suffix per
   * object_action convention.
   */
  quizStart(event: QuizStartEvent): void {
    this.sendEvent('quiz_started', {
      quiz_name: event.quiz_name,
      quiz_id: event.quiz_id,
    });
  }

  /**
   * Track quiz_completed (taxonomy §3.7).
   */
  quizComplete(event: QuizCompleteEvent): void {
    this.sendEvent('quiz_completed', {
      quiz_name: event.quiz_name,
      quiz_id: event.quiz_id,
      score: event.score,
      result: event.result,
    });
  }

  /**
   * Track quiz_program_recommendation_clicked — user clicked the "Enroll in X"
   * CTA on the quiz results screen. Links quiz outcome to enrollment intent.
   */
  quizProgramRecommendationClicked(event: QuizProgramRecommendationClickedEvent): void {
    this.sendEvent('quiz_program_recommendation_clicked', {
      quiz_id: event.quiz_id,
      recommended_program_slug: event.recommended_program_slug,
      recommended_program_name: event.recommended_program_name,
      score: event.score,
    });
  }

  /**
   * Track assessment_started (taxonomy §3.7).
   */
  assessmentStarted(event: AssessmentStartedEvent): void {
    this.sendEvent('assessment_started', {
      assessment_id: event.assessment_id,
      assessment_name: event.assessment_name,
    });
  }

  /**
   * Track assessment_completed (taxonomy §3.7). Per Aditya's §10 decision,
   * sends numeric domain scores only (anonymous aggregates).
   */
  assessmentCompleted(event: AssessmentCompletedEvent): void {
    this.sendEvent('assessment_completed', {
      assessment_id: event.assessment_id,
      assessment_name: event.assessment_name,
      domain_scores: event.domain_scores,
      overall_score: event.overall_score,
      score_level: event.score_level,
    });
  }

  // ==================== Booking Events ====================

  /**
   * Track booking_started
   */
  bookingStarted(event: BookingStartedEvent): void {
    this.sendEvent('booking_started', {
      event_type_name: event.event_type_name,
      event_type_id: event.event_type_id,
      duration: event.duration,
    });
  }

  /**
   * Track booking_completed
   */
  bookingCompleted(event: BookingCompletedEvent): void {
    this.sendEvent('booking_completed', {
      event_type_name: event.event_type_name,
      event_type_id: event.event_type_id,
      booking_id: event.booking_id,
      duration: event.duration,
      scheduled_date: event.scheduled_date,
    });
  }

  // ==================== Engagement Events ====================

  /**
   * Track CTA click
   */
  ctaClick(event: CTAClickEvent): void {
    this.sendEvent('cta_click', {
      cta_text: event.cta_text,
      cta_location: event.cta_location,
      cta_destination: event.cta_destination,
    });
  }

  /**
   * Track video play
   */
  videoPlay(event: VideoPlayEvent): void {
    this.sendEvent('video_play', {
      video_title: event.video_title,
      video_url: event.video_url,
      video_provider: event.video_provider,
      video_current_time: event.video_current_time,
      video_duration: event.video_duration,
      video_percent: event.video_percent,
    });
  }

  /**
   * Track scroll depth
   */
  scrollDepth(event: ScrollDepthEvent): void {
    this.sendEvent('scroll', {
      percent_scrolled: event.percent_scrolled,
      page_location: event.page_location,
    });
  }

  // ==================== Auth Events ====================

  /**
   * Track sign_up
   */
  signUp(event: SignUpEvent): void {
    this.sendEvent('sign_up', {
      method: event.method,
    });
  }

  /**
   * Track login
   */
  login(event: LoginEvent): void {
    this.sendEvent('login', {
      method: event.method,
    });
  }

  // ==================== Favorites ====================

  /**
   * Track favorite toggle
   */
  favoriteToggle(event: FavoriteToggleEvent): void {
    const eventName = event.action === 'add' ? 'add_to_wishlist' : 'remove_from_wishlist';
    this.sendEvent(eventName, {
      currency: 'USD',
      items: [{
        item_id: event.item_id,
        item_name: event.item_name,
        item_category: event.item_category,
      }],
    });
  }

  // ==================== Program Enrollment Events ====================

  /**
   * Track view_program (program detail page)
   */
  viewProgram(event: ViewProgramEvent): void {
    this.sendEvent('view_program', {
      program_slug: event.program_slug,
      program_id: event.program_id,
      program_name: event.program_name,
      program_type: event.program_type,
      value: event.value,
      currency: event.currency || 'USD',
    });
  }

  /**
   * Track begin_enrollment (enrollment page load). UTM params are captured at
   * this step and persisted to sessionStorage so enrollment_complete can replay
   * them for source attribution (taxonomy Q1).
   */
  beginEnrollment(event: BeginEnrollmentEvent): void {
    this.sendEvent('begin_enrollment', {
      program_slug: event.program_slug,
      program_id: event.program_id,
      program_name: event.program_name,
      schedule_id: event.schedule_id,
      value: event.value,
      currency: event.currency || 'USD',
      utm_source: event.utm_source,
      utm_medium: event.utm_medium,
      utm_campaign: event.utm_campaign,
      utm_term: event.utm_term,
      utm_content: event.utm_content,
    });
  }

  /**
   * Track enrollment_complete (success page). UTM params come from the
   * sessionStorage carry set at begin_enrollment time.
   */
  enrollmentComplete(event: EnrollmentCompleteEvent): void {
    this.sendEvent('enrollment_complete', {
      program_slug: event.program_slug,
      program_id: event.program_id,
      program_name: event.program_name,
      transaction_id: event.transaction_id,
      value: event.value,
      currency: event.currency,
      utm_source: event.utm_source,
      utm_medium: event.utm_medium,
      utm_campaign: event.utm_campaign,
      utm_term: event.utm_term,
      utm_content: event.utm_content,
    });
  }

  /**
   * Track program_section_visible — IntersectionObserver-based, fires once per
   * section per session. Used to measure section drop-off on program detail.
   */
  programSectionVisible(event: ProgramSectionVisibleEvent): void {
    this.sendEvent('program_section_visible', {
      program_slug: event.program_slug,
      section_name: event.section_name,
    });
  }

  /**
   * Track program_stories_shown — the stories block of a program page came on
   * screen with its stories. Fires at most once per page view. GA4 keeps 100
   * characters of a text value, so each story id travels as its own value,
   * story_1 to story_6.
   */
  programStoriesShown(params: {
    program_slug: string;
    story_count: number;
    selection: 'pinned' | 'automatic';
    story_1?: string;
    story_2?: string;
    story_3?: string;
    story_4?: string;
    story_5?: string;
    story_6?: string;
  }): void {
    this.sendEvent('program_stories_shown', { ...params });
  }

  /**
   * Track program_faq_expanded — click on a FAQ accordion item on program page.
   */
  programFaqExpanded(event: ProgramFaqExpandedEvent): void {
    this.sendEvent('program_faq_expanded', {
      program_slug: event.program_slug,
      question_index: event.question_index,
      question_text: event.question_text,
    });
  }

  /**
   * Track program_enroll_cta_clicked — click on any "Enroll Now" CTA on the
   * program detail page. cta_location reflects which placement was clicked.
   */
  programEnrollCtaClicked(event: ProgramEnrollCtaClickedEvent): void {
    this.sendEvent('program_enroll_cta_clicked', {
      program_slug: event.program_slug,
      program_name: event.program_name,
      cta_location: event.cta_location,
    });
  }

  /**
   * Track enrollment_coupon_applied — coupon validated on enrollment page.
   */
  enrollmentCouponApplied(event: EnrollmentCouponAppliedEvent): void {
    this.sendEvent('enrollment_coupon_applied', {
      program_slug: event.program_slug,
      coupon: event.coupon,
      discount_value: event.discount_value,
      currency: event.currency || 'USD',
    });
  }

  /**
   * Track enrollment_payment_info_added — fires when payment method selected
   * and Stripe element validated, before user submits.
   */
  enrollmentPaymentInfoAdded(event: EnrollmentPaymentInfoAddedEvent): void {
    this.sendEvent('enrollment_payment_info_added', {
      program_slug: event.program_slug,
      value: event.value,
      currency: event.currency,
      payment_type: event.payment_type,
    });
  }

  // ==================== Homepage Events (taxonomy §3.2) ====================

  homepageHeroCtaClicked(event: HomepageHeroCtaClickedEvent): void {
    this.sendEvent('homepage_hero_cta_clicked', {
      cta_text: event.cta_text,
      cta_destination: event.cta_destination,
      slide_index: event.slide_index,
      is_secondary: event.is_secondary,
    });
  }

  homepageHeroSlideChanged(event: HomepageHeroSlideChangedEvent): void {
    this.sendEvent('homepage_hero_slide_changed', {
      slide_index: event.slide_index,
      direction: event.direction,
    });
  }

  homepageHealthFocusClicked(event: HomepageHealthFocusClickedEvent): void {
    this.sendEvent('homepage_health_focus_clicked', {
      focus_area: event.focus_area,
      destination: event.destination,
    });
  }

  homepageProgramCardClicked(event: HomepageProgramCardClickedEvent): void {
    this.sendEvent('homepage_program_card_clicked', {
      program_slug: event.program_slug,
      program_name: event.program_name,
      program_type: event.program_type,
      card_position: event.card_position,
    });
  }

  homepageQuizCtaClicked(event: HomepageQuizCtaClickedEvent): void {
    this.sendEvent('homepage_quiz_cta_clicked', {
      cta_text: event.cta_text,
      destination: event.destination,
    });
  }

  homepageSectionVisible(event: HomepageSectionVisibleEvent): void {
    this.sendEvent('homepage_section_visible', {
      section_name: event.section_name,
    });
  }

  homepageFaqExpanded(event: HomepageFaqExpandedEvent): void {
    this.sendEvent('homepage_faq_expanded', {
      question_index: event.question_index,
      question_text: event.question_text,
    });
  }

  // ==================== Sitewide scroll depth (taxonomy §3.1) ============

  /**
   * Fire scroll_depth_25 / 50 / 75 / 90. Sitewide; the page_surface auto-attach
   * in sendEvent labels which surface the milestone hit on.
   */
  scrollDepthMilestone(event: ScrollDepthMilestoneEvent): void {
    this.sendEvent(`scroll_depth_${event.percent_scrolled}`, {
      percent_scrolled: event.percent_scrolled,
    });
  }

  // ==================== Navigation Events ====================

  /**
   * Track navigation click
   */
  navigationClick(event: NavigationClickEvent): void {
    this.sendEvent('navigation_click', {
      nav_item: event.nav_item,
      nav_destination: event.nav_destination,
      nav_type: event.nav_type,
      is_logged_in: event.is_logged_in,
    });
  }

  /**
   * Track menu open
   */
  menuOpen(event: MenuOpenEvent): void {
    this.sendEvent('menu_open', {
      menu_type: event.menu_type,
    });
  }

  // ==================== Hero Events ====================

  /**
   * Track hero slide change
   */
  heroSlideChange(event: HeroSlideChangeEvent): void {
    this.sendEvent('hero_slide_change', {
      slide_index: event.slide_index,
      direction: event.direction,
    });
  }

  /**
   * Track health focus area click
   */
  healthFocusClick(event: HealthFocusClickEvent): void {
    this.sendEvent('health_focus_click', {
      focus_area: event.focus_area,
      destination: event.destination,
    });
  }

  // ==================== Chatbot Events ====================

  /**
   * Track chatbot interaction
   */
  chatbotInteraction(event: ChatbotInteractionEvent): void {
    this.sendEvent('chatbot_interaction', {
      action: event.action,
      message_count: event.message_count,
    });
  }

  // ==================== Cart Enhancement Events ====================

  /**
   * Track cart quantity change
   */
  cartQuantityChange(event: CartQuantityChangeEvent): void {
    // Batch 6c (taxonomy §5): align event name with past-tense convention.
    this.sendEvent('cart_quantity_changed', {
      item_id: event.item_id,
      item_name: event.item_name,
      direction: event.direction,
      old_quantity: event.old_quantity,
      new_quantity: event.new_quantity,
    });
  }

  /**
   * Track cart clear
   */
  cartClear(event: CartClearEvent): void {
    // Batch 6c (taxonomy §5): align event name with past-tense convention.
    this.sendEvent('cart_cleared', {
      items_count: event.items_count,
      total_value: event.total_value,
    });
  }

  // ==================== Contact Events ====================

  /**
   * Track contact tab click
   */
  contactTabClick(event: ContactTabClickEvent): void {
    this.sendEvent('contact_tab_click', {
      tab_id: event.tab_id,
      tab_label: event.tab_label,
    });
  }

  /**
   * Track contact info click (email/phone)
   */
  contactInfoClick(event: ContactInfoClickEvent): void {
    this.sendEvent('contact_info_click', {
      contact_type: event.contact_type,
    });
  }

  // ==================== Testimonials Events ====================

  /**
   * Track testimonial scroll
   */
  testimonialScroll(event: TestimonialScrollEvent): void {
    this.sendEvent('testimonial_scroll', {
      direction: event.direction,
    });
  }

  /**
   * Track testimonial video click
   */
  testimonialVideoClick(event: TestimonialVideoClickEvent): void {
    this.sendEvent('testimonial_video_click', {
      testimonial_name: event.testimonial_name,
      video_url: event.video_url,
    });
  }

  // ==================== Upcoming Events Tracking ====================

  /**
   * Track event register click
   */
  eventRegisterClick(event: EventRegisterClickEvent): void {
    this.sendEvent('event_register_click', {
      program_id: event.program_id,
      program_name: event.program_name,
      schedule_date: event.schedule_date,
    });
  }

  // ==================== Dashboard Events ====================

  /**
   * Track dashboard view
   */
  dashboardView(event: DashboardViewEvent): void {
    this.sendEvent('dashboard_view', {
      user_id: event.user_id,
    });
  }

  /**
   * Track dashboard action click
   */
  dashboardActionClick(event: DashboardActionClickEvent): void {
    this.sendEvent('dashboard_action_click', {
      action_label: event.action_label,
    });
  }

  /**
   * Track app download click
   */
  appDownloadClick(event: AppDownloadClickEvent): void {
    this.sendEvent('app_download_click', {
      platform: event.platform,
    });
  }

  // ==================== Tier 2 Batch 6b: Auth + Account (taxonomy §5) ====================
  // PHI safety: these methods accept `method` enum only. No email/phone/uid
  // is ever forwarded into event params. setUserId() handles the special
  // user-property; event params here stay identifier-free.

  /**
   * Track login_method_selected — fires when user clicks the Email / Google /
   * Phone button on the login screen, BEFORE the auth call is made. Captures
   * intent regardless of whether auth succeeds.
   */
  loginMethodSelected(event: LoginMethodSelectedEvent): void {
    this.sendEvent('login_method_selected', {
      method: event.method,
    });
  }

  /**
   * Track password_reset_started — fires on successful submit of the forgot
   * password form (after sendPasswordResetEmail resolves). No email in params.
   */
  passwordResetStarted(event?: PasswordResetStartedEvent): void {
    this.sendEvent('password_reset_started', {
      method: event?.method || 'email',
    });
  }

  /**
   * Track email_verification_sent — fires when sendEmailVerification is
   * triggered (signup auto-send or resend on verification screen). No PII.
   */
  emailVerificationSent(event?: EmailVerificationSentEvent): void {
    this.sendEvent('email_verification_sent', {
      trigger: event?.source || 'signup',
    });
  }

  /**
   * Track logout — fires on sign-out. No PII in params.
   */
  logout(event?: LogoutEvent): void {
    this.sendEvent('logout', {
      cta_location: event?.source || 'other',
    });
  }

  // ==================== Tier 2 Batch 6a: Navigation + Footer (taxonomy §5) ====================

  /** Any nav link click (primary, dropdown child, mobile, or footer). */
  navLinkClicked(event: NavLinkClickedEvent): void {
    this.sendEvent('nav_link_clicked', {
      nav_item: event.nav_item,
      nav_destination: event.nav_destination,
      nav_type: event.nav_type,
      is_authenticated: event.is_authenticated,
    });
  }

  /** Hamburger tap — mobile menu opened. */
  mobileMenuOpened(event: MobileMenuOpenedEvent): void {
    this.sendEvent('mobile_menu_opened', {
      menu_type: event.menu_type,
    });
  }

  /** Dark/light theme switch. */
  themeToggled(event: ThemeToggledEvent): void {
    this.sendEvent('theme_toggled', {
      new_theme: event.new_theme,
    });
  }

  /** Programs / About dropdown opened (not closed). */
  dropdownOpened(event: DropdownOpenedEvent): void {
    this.sendEvent('dropdown_opened', {
      menu_name: event.menu_name,
    });
  }

  /** Avatar click in nav — profile dropdown opened. */
  profileMenuOpened(_event?: ProfileMenuOpenedEvent): void {
    this.sendEvent('profile_menu_opened', {});
  }

  /** Cart icon clicked in nav. */
  cartIconClicked(event: CartIconClickedEvent): void {
    this.sendEvent('cart_icon_clicked', {
      cart_item_count: event.cart_item_count,
      cart_value: event.cart_value,
    });
  }

  /** "Get the App" / store badge click (anywhere on site). */
  appDownloadClicked(event: AppDownloadClickedEvent): void {
    this.sendEvent('app_download_clicked', {
      platform: event.platform,
      cta_location: event.cta_location,
    });
  }

  /** X-dismiss on the floating app CTA. */
  floatingCtaDismissed(event: FloatingCtaDismissedEvent): void {
    this.sendEvent('floating_cta_dismissed', {
      scroll_depth_at_dismiss: event.scroll_depth_at_dismiss,
    });
  }

  // ==================== Tier 2 Batch 6c: Store + Cart (taxonomy §5) ====================
  // Store / product / cart edge-case events. GA4 spec events (view_item,
  // add_to_cart, remove_from_cart, view_cart, begin_checkout, add_to_wishlist,
  // remove_from_wishlist) are already wired by Batch 1 + existing helpers; these
  // are the custom companion events that capture extra context.

  /**
   * Track store_search — fires after debounce on the store page search input.
   */
  storeSearch(event: StoreSearchEvent): void {
    this.sendEvent('store_search', {
      search_term: event.search_term,
      results_count: event.results_count,
    });
  }

  /**
   * Track store_filter_applied — fires when category filter changes on store.
   */
  storeFilterApplied(event: StoreFilterAppliedEvent): void {
    this.sendEvent('store_filter_applied', {
      filter_type: event.filter_type,
      filter_value: event.filter_value,
    });
  }

  /**
   * Track product_card_clicked — fires when a product card is clicked on the
   * store list (before navigation to the detail page).
   */
  productCardClicked(event: ProductCardClickedEvent): void {
    this.sendEvent('product_card_clicked', {
      item_id: event.item_id,
      item_name: event.item_name,
      item_category: event.item_category,
      card_position: event.card_position,
    });
  }

  /**
   * Track product_variant_selected — fires on variant change on product detail.
   */
  productVariantSelected(event: ProductVariantSelectedEvent): void {
    this.sendEvent('product_variant_selected', {
      item_id: event.item_id,
      variant_id: event.variant_id,
      variant_name: event.variant_name,
    });
  }

  /**
   * Track product_quantity_changed — fires on +/- on product detail page.
   */
  productQuantityChanged(event: ProductQuantityChangedEvent): void {
    this.sendEvent('product_quantity_changed', {
      item_id: event.item_id,
      direction: event.direction,
      old_qty: event.old_qty,
      new_qty: event.new_qty,
    });
  }

  /**
   * Track product_favorite_toggled — fires the custom event alongside the GA4
   * spec event (add_to_wishlist / remove_from_wishlist) that favoriteToggle()
   * already emits. Both events fire to satisfy taxonomy §5.
   */
  productFavoriteToggled(event: ProductFavoriteToggledEvent): void {
    this.sendEvent('product_favorite_toggled', {
      item_id: event.item_id,
      item_name: event.item_name,
      action: event.action,
    });
  }

  /**
   * Track product_subscription_toggled — fires when the subscribe checkbox is
   * toggled on product detail.
   */
  productSubscriptionToggled(event: ProductSubscriptionToggledEvent): void {
    this.sendEvent('product_subscription_toggled', {
      item_id: event.item_id,
      subscription_interval: event.subscription_interval,
      is_subscription: event.is_subscription,
    });
  }

  // ==================== Tier 2 Batch 6d: Workshops + Contact + LP forms (taxonomy §5) ====================
  // PHI safety: field_name events carry the field LABEL, never the typed VALUE.

  workshopsFilterApplied(event: WorkshopsFilterAppliedEvent): void {
    this.sendEvent('workshops_filter_applied', {
      status_filter: event.status_filter,
      tags: event.tags && event.tags.length > 0 ? event.tags : undefined,
    });
  }

  workshopCardClicked(event: WorkshopCardClickedEvent): void {
    this.sendEvent('workshop_card_clicked', {
      workshop_id: event.workshop_id,
      workshop_name: event.workshop_name,
    });
  }

  workshopSectionVisible(event: WorkshopSectionVisibleEvent): void {
    this.sendEvent('workshop_section_visible', {
      workshop_id: event.workshop_id,
      section_type: event.section_type,
    });
  }

  workshopRegisterClicked(event: WorkshopRegisterClickedEvent): void {
    this.sendEvent('workshop_register_clicked', {
      workshop_id: event.workshop_id,
      workshop_name: event.workshop_name,
      cta_location: event.cta_location,
    });
  }

  workshopSubscribeSubmitted(event?: WorkshopSubscribeSubmittedEvent): void {
    this.sendEvent('workshop_subscribe_submitted', {
      form_id: event?.form_id || 'workshop-subscription',
    });
  }

  formStarted(event: FormStartedEvent): void {
    this.sendEvent('form_started', {
      form_id: event.form_id,
      form_name: event.form_name,
    });
  }

  formFieldFocused(event: FormFieldFocusedEvent): void {
    // PHI-safe: field_name only. Never include the field value.
    this.sendEvent('form_field_focused', {
      form_id: event.form_id,
      field_name: event.field_name,
    });
  }

  contactFormTypeSelected(event: ContactFormTypeSelectedEvent): void {
    this.sendEvent('contact_form_type_selected', {
      form_type: event.form_type,
    });
  }

  contactFormSubmitted(event: ContactFormSubmittedEvent): void {
    this.sendEvent('contact_form_submitted', {
      form_type: event.form_type,
    });
  }

  contactInfoClicked(event: ContactInfoClickedEvent): void {
    // PHI-safe: enum only — never the actual email/phone string.
    this.sendEvent('contact_info_clicked', {
      contact_type: event.contact_type,
    });
  }

  lpFormStarted(event: LpFormStartedEvent): void {
    this.sendEvent('lp_form_started', {
      landing_page_slug: event.landing_page_slug,
      form_id: event.form_id,
    });
  }

  lpFormFieldFocused(event: LpFormFieldFocusedEvent): void {
    // PHI-safe: field_name only. Never include the field value.
    this.sendEvent('lp_form_field_focused', {
      landing_page_slug: event.landing_page_slug,
      field_name: event.field_name,
      form_id: event.form_id,
    });
  }

  lpFormSubmissionFailed(event: LpFormSubmissionFailedEvent): void {
    this.sendEvent('lp_form_submission_failed', {
      landing_page_slug: event.landing_page_slug,
      error_code: event.error_code,
      form_id: event.form_id,
    });
  }

  // ==================== Tier 2 Batch 6e: Booking + Donations + Misc (taxonomy §5) ====================
  // 🚨 PHI gate: Booking events MUST only fire from public surfaces (not /book/*).
  // The methods are defined here for completeness but callers in the booking
  // PHI-gated routes must NOT invoke them. See pages/booking/* + usePhiPageGate.

  bookingDateSelected(event: BookingDateSelectedEvent): void {
    this.sendEvent('booking_date_selected', {
      event_type_id: event.event_type_id,
      selected_date: event.selected_date,
    });
  }

  bookingTimeSelected(event: BookingTimeSelectedEvent): void {
    this.sendEvent('booking_time_selected', {
      event_type_id: event.event_type_id,
      selected_time: event.selected_time,
      timezone: event.timezone,
    });
  }

  bookingFormSubmitted(event: BookingFormSubmittedEvent): void {
    this.sendEvent('booking_form_submitted', {
      event_type_id: event.event_type_id,
    });
  }

  bookingRescheduleStarted(event: BookingRescheduleStartedEvent): void {
    this.sendEvent('booking_reschedule_started', {
      booking_id: event.booking_id,
    });
  }

  bookingCancelled(event: BookingCancelledEvent): void {
    this.sendEvent('booking_cancelled', {
      booking_id: event.booking_id,
      reason: event.reason,
    });
  }

  // ---- Donations ----

  donationFrequencySelected(event: DonationFrequencySelectedEvent): void {
    this.sendEvent('donation_frequency_selected', {
      frequency: event.frequency,
    });
  }

  donationAmountSelected(event: DonationAmountSelectedEvent): void {
    this.sendEvent('donation_amount_selected', {
      amount: event.amount,
      amount_type: event.source,
    });
  }

  donationInitiated(event: DonationInitiatedEvent): void {
    this.sendEvent('donation_initiated', {
      amount: event.amount,
      frequency: event.frequency,
    });
  }

  /**
   * Track donation_completed (CONVERSION per taxonomy §5).
   */
  donationCompleted(event: DonationCompletedEvent): void {
    this.sendEvent('donation_completed', {
      transaction_id: event.transaction_id,
      amount: event.amount,
      frequency: event.frequency,
    });
  }

  // ---- Misc / sitewide ----

  outboundLinkClick(event: OutboundLinkClickEvent): void {
    this.sendEvent('outbound_link_click', {
      link_url: event.link_url,
      link_text: event.link_text,
      page_surface: event.page_surface,
    });
  }

  socialLinkClicked(event: SocialLinkClickedEvent): void {
    this.sendEvent('social_link_clicked', {
      platform: event.platform,
    });
  }

  /**
   * Track ErrorBoundary catches. Caller MUST pre-redact PHI (emails, phone
   * numbers, names) from `error_message_redacted` and `component_stack_redacted`
   * before invoking this method. See engagement.ts trackErrorBoundaryCaught.
   */
  errorBoundaryCaught(event: ErrorBoundaryCaughtEvent): void {
    this.sendEvent('error_boundary_caught', {
      error_message_redacted: event.error_message_redacted,
      component_stack_redacted: event.component_stack_redacted,
      page_surface: event.page_surface,
    });
  }
}

// Export singleton instance
export const ga4 = new GA4Service();
