// Engagement analytics helpers

import { ga4 } from './ga4';
import { clarity } from './clarity';
import type { Program } from '@/types/program';
import type { ProgramSchedule } from '@/types/programSchedule';

// sessionStorage key for UTM carry from begin_enrollment to enrollment_complete.
// Taxonomy §3.4: enrollment funnel is multi-page, so source attribution must
// survive the Stripe round-trip. Captured once at begin_enrollment, replayed on
// enrollment_complete.
const ENROLLMENT_UTM_STORAGE_KEY = 'll_enrollment_utm';

interface EnrollmentUTMCarry {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  program_slug?: string;
  saved_at: number;
}

function captureUtmFromUrl(): Omit<EnrollmentUTMCarry, 'saved_at' | 'program_slug'> {
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      utm_source: params.get('utm_source') || undefined,
      utm_medium: params.get('utm_medium') || undefined,
      utm_campaign: params.get('utm_campaign') || undefined,
      utm_term: params.get('utm_term') || undefined,
      utm_content: params.get('utm_content') || undefined,
    };
  } catch {
    return {};
  }
}

function saveEnrollmentUtmCarry(programSlug: string, utms: Omit<EnrollmentUTMCarry, 'saved_at' | 'program_slug'>): void {
  try {
    const carry: EnrollmentUTMCarry = { ...utms, program_slug: programSlug, saved_at: Date.now() };
    sessionStorage.setItem(ENROLLMENT_UTM_STORAGE_KEY, JSON.stringify(carry));
  } catch {
    /* ignore quota / privacy errors */
  }
}

function readEnrollmentUtmCarry(programSlug: string): Omit<EnrollmentUTMCarry, 'saved_at' | 'program_slug'> {
  try {
    const raw = sessionStorage.getItem(ENROLLMENT_UTM_STORAGE_KEY);
    if (!raw) return {};
    const carry = JSON.parse(raw) as EnrollmentUTMCarry;
    // Expire after 7 days — protects against very-stale carry if user lingers.
    if (Date.now() - carry.saved_at > 7 * 24 * 60 * 60 * 1000) return {};
    // Only replay if the program matches — defensive against bleed between funnels.
    if (carry.program_slug && carry.program_slug !== programSlug) return {};
    return {
      utm_source: carry.utm_source,
      utm_medium: carry.utm_medium,
      utm_campaign: carry.utm_campaign,
      utm_term: carry.utm_term,
      utm_content: carry.utm_content,
    };
  } catch {
    return {};
  }
}

/**
 * Track when user views a program detail page
 */
export function trackViewProgram(
  program: Program,
  priceInCents?: number
): void {
  ga4.viewProgram({
    program_slug: program.slug,
    program_id: program.id,
    program_name: program.name,
    program_type: program.type,
    value: priceInCents ? priceInCents / 100 : undefined,
    currency: 'USD',
  });

  clarity.setTag('viewed_program', program.name);
  clarity.setTag('program_type', program.type);
}

/**
 * Track when user begins enrollment process. Captures UTM params from the
 * current URL and persists them to sessionStorage so enrollment_complete can
 * replay them for source attribution.
 */
export function trackBeginEnrollment(
  program: Program,
  scheduleId?: string,
  priceInCents?: number
): void {
  const utms = captureUtmFromUrl();
  saveEnrollmentUtmCarry(program.slug, utms);

  ga4.beginEnrollment({
    program_slug: program.slug,
    program_id: program.id,
    program_name: program.name,
    schedule_id: scheduleId,
    value: priceInCents ? priceInCents / 100 : undefined,
    currency: 'USD',
    ...utms,
  });

  clarity.event('begin_enrollment');
  clarity.setTag('enrolling_program', program.name);
}

/**
 * Track enrollment completion. Replays UTMs from sessionStorage so the
 * conversion event carries the original campaign attribution.
 */
export function trackEnrollmentComplete(
  programSlug: string,
  programId: string | undefined,
  programName: string,
  transactionId: string,
  amountInCents: number
): void {
  const utms = readEnrollmentUtmCarry(programSlug);

  ga4.enrollmentComplete({
    program_slug: programSlug,
    program_id: programId,
    program_name: programName,
    transaction_id: transactionId,
    value: amountInCents / 100,
    currency: 'USD',
    ...utms,
  });

  clarity.event('enrollment_complete');
  clarity.setTag('enrolled_program', programName);
  clarity.setTag('enrollment_value', `$${Math.round(amountInCents / 100)}`);

  // Clear the carry after a successful conversion fires.
  try { sessionStorage.removeItem(ENROLLMENT_UTM_STORAGE_KEY); } catch {/* ignore */}
}

/**
 * Track program_section_visible — fires once per section per session.
 */
export function trackProgramSectionVisible(programSlug: string, sectionName: string): void {
  ga4.programSectionVisible({ program_slug: programSlug, section_name: sectionName });
}

const STORY_SLOTS = ['story_1', 'story_2', 'story_3', 'story_4', 'story_5', 'story_6'] as const;
type StorySlot = (typeof STORY_SLOTS)[number];

/**
 * Track program_stories_shown — which stories a program page showed, and whether
 * staff picked them ('pinned') or the page chose them ('automatic').
 */
export function trackProgramStoriesShown(
  programSlug: string,
  storyIds: string[],
  selection: 'pinned' | 'automatic'
): void {
  // GA4 keeps 100 characters of a text value, and six admin ids joined are longer than that.
  // Each story travels as its own value: story_1 to story_6 (a block never shows more).
  const stories: Partial<Record<StorySlot, string>> = {};
  storyIds.slice(0, STORY_SLOTS.length).forEach((id, index) => {
    stories[STORY_SLOTS[index]] = id;
  });
  ga4.programStoriesShown({
    program_slug: programSlug,
    story_count: storyIds.length,
    selection,
    ...stories,
  });
}

/**
 * Track program_faq_expanded.
 */
export function trackProgramFaqExpanded(programSlug: string, questionIndex: number, questionText?: string): void {
  ga4.programFaqExpanded({ program_slug: programSlug, question_index: questionIndex, question_text: questionText });
}

/**
 * Track program_enroll_cta_clicked.
 */
export function trackProgramEnrollCtaClicked(
  programSlug: string,
  programName: string,
  ctaLocation: 'hero' | 'pricing' | 'final' | 'sticky' | 'section'
): void {
  ga4.programEnrollCtaClicked({ program_slug: programSlug, program_name: programName, cta_location: ctaLocation });
}

/**
 * Track a soft program cross-sell promo click from within the store journey
 * (DYH × store cross-sell). `placement` identifies the surface, e.g.
 * 'checkout_confirmation' | 'product_detail' | 'dashboard' | 'store_landing' | 'cart'.
 */
export function trackProgramPromoClicked(placement: string, destination: string): void {
  ga4.ctaClick({
    cta_text: `dyh_promo:${placement}`,
    cta_location: placement,
    cta_destination: destination,
  });
}

/**
 * Track enrollment_coupon_applied — coupon accepted on enrollment page.
 */
export function trackEnrollmentCouponApplied(programSlug: string, coupon: string, discountValue: number): void {
  ga4.enrollmentCouponApplied({
    program_slug: programSlug,
    coupon,
    discount_value: Math.round(discountValue * 100) / 100,
  });
}

/**
 * Track enrollment_payment_info_added — payment method selected on enrollment.
 */
export function trackEnrollmentPaymentInfoAdded(
  programSlug: string,
  amountInCents: number,
  paymentType: string
): void {
  ga4.enrollmentPaymentInfoAdded({
    program_slug: programSlug,
    value: amountInCents / 100,
    currency: 'USD',
    payment_type: paymentType,
  });
}

// ==================== Homepage helpers (taxonomy §3.2) ====================

export function trackHomepageHeroCtaClicked(
  ctaText: string,
  ctaDestination: string,
  slideIndex: number,
  isSecondary: boolean = false,
): void {
  ga4.homepageHeroCtaClicked({ cta_text: ctaText, cta_destination: ctaDestination, slide_index: slideIndex, is_secondary: isSecondary });
  clarity.event('homepage_hero_cta_clicked');
}

export function trackHomepageHeroSlideChanged(
  slideIndex: number,
  direction: 'prev' | 'next' | 'dot' | 'auto',
): void {
  ga4.homepageHeroSlideChanged({ slide_index: slideIndex, direction });
}

export function trackHomepageHealthFocusClicked(focusArea: string, destination: string): void {
  ga4.homepageHealthFocusClicked({ focus_area: focusArea, destination });
  clarity.setTag('homepage_health_focus_clicked', focusArea);
}

export function trackHomepageProgramCardClicked(
  programSlug: string,
  programName: string,
  programType: 'digital' | 'residential',
  cardPosition: number,
): void {
  ga4.homepageProgramCardClicked({ program_slug: programSlug, program_name: programName, program_type: programType, card_position: cardPosition });
  clarity.event('homepage_program_card_clicked');
}

export function trackHomepageQuizCtaClicked(ctaText?: string, destination?: string): void {
  ga4.homepageQuizCtaClicked({ cta_text: ctaText, destination });
  clarity.event('homepage_quiz_cta_clicked');
}

export function trackHomepageSectionVisible(sectionName: string): void {
  ga4.homepageSectionVisible({ section_name: sectionName });
}

export function trackHomepageFaqExpanded(questionIndex: number, questionText?: string): void {
  ga4.homepageFaqExpanded({ question_index: questionIndex, question_text: questionText });
}

// ==================== Sitewide scroll depth ============

export function trackScrollDepthMilestone(percent: 25 | 50 | 75 | 90): void {
  ga4.scrollDepthMilestone({ percent_scrolled: percent });
}

// ==================== Quiz / Assessment (taxonomy §3.7) ====================

export function trackQuizStarted(quizId: string, quizName?: string): void {
  ga4.quizStart({ quiz_id: quizId, quiz_name: quizName || quizId });
  clarity.event('quiz_started');
}

export function trackQuizCompleted(
  quizId: string,
  quizName: string | undefined,
  score: number | undefined,
  result: string | undefined,
): void {
  ga4.quizComplete({ quiz_id: quizId, quiz_name: quizName || quizId, score, result });
  clarity.event('quiz_completed');
  if (result) clarity.setTag('quiz_result', result);
}

export function trackQuizProgramRecommendationClicked(
  quizId: string,
  recommendedProgramSlug: string,
  recommendedProgramName: string,
  score?: number,
): void {
  ga4.quizProgramRecommendationClicked({
    quiz_id: quizId,
    recommended_program_slug: recommendedProgramSlug,
    recommended_program_name: recommendedProgramName,
    score,
  });
  clarity.event('quiz_program_recommendation_clicked');
}

export function trackAssessmentStarted(assessmentId: string, assessmentName?: string): void {
  ga4.assessmentStarted({ assessment_id: assessmentId, assessment_name: assessmentName });
  clarity.event('assessment_started');
}

export function trackAssessmentCompleted(
  assessmentId: string,
  options: {
    assessmentName?: string;
    domainScores?: Record<string, number>;
    overallScore?: number;
    scoreLevel?: string;
  } = {},
): void {
  ga4.assessmentCompleted({
    assessment_id: assessmentId,
    assessment_name: options.assessmentName,
    domain_scores: options.domainScores,
    overall_score: options.overallScore,
    score_level: options.scoreLevel,
  });
  clarity.event('assessment_completed');
  if (options.scoreLevel) clarity.setTag('assessment_score_level', options.scoreLevel);
}

/**
 * Track navigation click
 */
export function trackNavigationClick(
  navItem: string,
  navDestination: string,
  navType: 'direct' | 'dropdown' | 'mobile',
  isLoggedIn: boolean
): void {
  ga4.navigationClick({
    nav_item: navItem,
    nav_destination: navDestination,
    nav_type: navType,
    is_logged_in: isLoggedIn,
  });
}

/**
 * Track mobile menu open
 */
export function trackMenuOpen(menuType: 'mobile' | 'dropdown'): void {
  ga4.menuOpen({ menu_type: menuType });
}

/**
 * Track hero slide change
 */
export function trackHeroSlideChange(
  slideIndex: number,
  direction: 'prev' | 'next' | 'dot'
): void {
  ga4.heroSlideChange({
    slide_index: slideIndex,
    direction,
  });
}

/**
 * Track health focus area click
 */
export function trackHealthFocusClick(
  focusArea: string,
  destination: string
): void {
  ga4.healthFocusClick({
    focus_area: focusArea,
    destination,
  });
}

/**
 * Track chatbot interactions
 */
export function trackChatbotInteraction(
  action: 'open' | 'close' | 'message_sent' | 'callback_requested' | 'minimize',
  messageCount?: number
): void {
  ga4.chatbotInteraction({
    action,
    message_count: messageCount,
  });

  clarity.event(`chatbot_${action}`);
}

/**
 * Track cart quantity change
 */
export function trackCartQuantityChange(
  itemId: string,
  itemName: string,
  oldQuantity: number,
  newQuantity: number
): void {
  ga4.cartQuantityChange({
    item_id: itemId,
    item_name: itemName,
    direction: newQuantity > oldQuantity ? 'increase' : 'decrease',
    old_quantity: oldQuantity,
    new_quantity: newQuantity,
  });
}

/**
 * Track cart clear
 */
export function trackCartClear(itemsCount: number, totalValue: number): void {
  ga4.cartClear({
    items_count: itemsCount,
    total_value: totalValue,
  });

  clarity.event('cart_cleared');
}

/**
 * Track contact section tab click
 */
export function trackContactTabClick(tabId: string, tabLabel: string): void {
  ga4.contactTabClick({
    tab_id: tabId,
    tab_label: tabLabel,
  });
}

/**
 * Track contact info click (email or phone)
 */
export function trackContactInfoClick(contactType: 'email' | 'phone'): void {
  ga4.contactInfoClick({
    contact_type: contactType,
  });

  clarity.event(`contact_${contactType}_click`);
}

/**
 * Track testimonial carousel scroll
 */
export function trackTestimonialScroll(direction: 'left' | 'right'): void {
  ga4.testimonialScroll({ direction });
}

/**
 * Track testimonial video click
 */
export function trackTestimonialVideoClick(
  testimonialName: string,
  videoUrl: string
): void {
  ga4.testimonialVideoClick({
    testimonial_name: testimonialName,
    video_url: videoUrl,
  });

  clarity.event('testimonial_video_click');
}

/**
 * Track event/program registration click
 */
export function trackEventRegisterClick(schedule: ProgramSchedule): void {
  ga4.eventRegisterClick({
    program_id: schedule.programId,
    program_name: schedule.programName,
    schedule_date: schedule.startDate,
  });

  clarity.event('event_register_click');
}

/**
 * Track dashboard view
 */
export function trackDashboardView(userId?: string): void {
  ga4.dashboardView({ user_id: userId });
}

/**
 * Track dashboard action click
 */
export function trackDashboardActionClick(actionLabel: string): void {
  ga4.dashboardActionClick({ action_label: actionLabel });
}

/**
 * Track app download click
 */
export function trackAppDownloadClick(platform: 'ios' | 'android'): void {
  ga4.appDownloadClick({ platform });

  clarity.event(`app_download_${platform}`);
}

// ==================== Tier 2 Batch 6b: Auth + Account ====================
// PHI-safe helpers. All accept `method` enum only — never email/phone/uid.
// AuthContext / LoginPage / AdminLoginPage call these at the success boundary
// of the corresponding Firebase Auth operation. setUserId() is handled
// separately in AuthContext and is not duplicated here.

/**
 * Track sign_up — successful account creation.
 * Wire at the awaited-success point of:
 *   - createUserWithEmailAndPassword (method='email')
 *   - signInWithPopup new user (method='google')
 *   - verifyOTP first-time user (method='phone')
 */
export function trackSignUp(method: 'email' | 'google' | 'phone'): void {
  ga4.signUp({ method });
  clarity.event('sign_up');
}

/**
 * Track login — successful authentication.
 * Wire at the awaited-success point of:
 *   - signInWithEmailAndPassword (method='email')
 *   - signInWithPopup (method='google')
 *   - verifyOTP returning user (method='phone')
 */
export function trackLogin(method: 'email' | 'google' | 'phone'): void {
  ga4.login({ method });
  clarity.event('login');
}

/**
 * Track login_method_selected — fires when the user clicks an auth-provider
 * button (or submits the corresponding form) BEFORE the auth call is made.
 * Captures intent regardless of whether auth ultimately succeeds.
 */
export function trackLoginMethodSelected(method: 'email' | 'google' | 'phone'): void {
  ga4.loginMethodSelected({ method });
}

/**
 * Track password_reset_started — fires after sendPasswordResetEmail resolves.
 * No email/phone/uid is forwarded.
 */
export function trackPasswordResetStarted(): void {
  ga4.passwordResetStarted({ method: 'email' });
  clarity.event('password_reset_started');
}

/**
 * Track email_verification_sent — fires after sendEmailVerification resolves
 * (signup auto-send or user-triggered resend). No PII forwarded.
 */
export function trackEmailVerificationSent(source: 'signup' | 'resend' = 'signup'): void {
  ga4.emailVerificationSent({ source });
}

/**
 * Track logout — fires on sign-out success. No PII forwarded.
 */
export function trackLogout(
  source: 'header' | 'account_page' | 'verification_screen' | 'admin' | 'other' = 'other',
): void {
  ga4.logout({ source });
  clarity.event('logout');
}

// ==================== Tier 2 Batch 6a: Navigation + Footer ====================
// Taxonomy §5 (Navigation). Distinct from the older `trackNavigationClick` /
// `trackMenuOpen` / `trackAppDownloadClick` helpers above — those fire the
// Tier-1 events (`navigation_click`, `menu_open`, `app_download_click`).
// These helpers fire the documented-optional event names (`nav_link_clicked`,
// `mobile_menu_opened`, etc.) so future GA4 reports can switch over cleanly.

export function trackNavLinkClicked(
  navItem: string,
  navDestination: string,
  navType: 'primary' | 'dropdown' | 'mobile' | 'footer',
  isAuthenticated: boolean,
): void {
  ga4.navLinkClicked({
    nav_item: navItem,
    nav_destination: navDestination,
    nav_type: navType,
    is_authenticated: isAuthenticated,
  });
}

export function trackMobileMenuOpened(): void {
  ga4.mobileMenuOpened({ menu_type: 'mobile' });
  clarity.event('mobile_menu_opened');
}

export function trackThemeToggled(newTheme: 'light' | 'dark'): void {
  ga4.themeToggled({ new_theme: newTheme });
  clarity.event(`theme_${newTheme}`);
}

export function trackDropdownOpened(menuName: string): void {
  ga4.dropdownOpened({ menu_name: menuName });
}

export function trackProfileMenuOpened(): void {
  ga4.profileMenuOpened();
}

export function trackCartIconClicked(cartItemCount: number, cartValue: number): void {
  ga4.cartIconClicked({
    cart_item_count: cartItemCount,
    cart_value: cartValue,
  });
}

export function trackAppDownloadClicked(
  platform: 'ios' | 'android',
  ctaLocation: string,
): void {
  ga4.appDownloadClicked({ platform, cta_location: ctaLocation });
  clarity.event(`app_download_clicked_${platform}`);
}

export function trackFloatingCtaDismissed(scrollDepthAtDismiss: number): void {
  ga4.floatingCtaDismissed({ scroll_depth_at_dismiss: scrollDepthAtDismiss });
  clarity.event('floating_cta_dismissed');
}

// ==================== Tier 2 Batch 6d: Workshops + Contact + LP forms ====================
// Taxonomy §5 helpers. PHI safety: helpers that take a `fieldName` argument
// expect the field LABEL (e.g. "email", "phone"), never the user-typed value.
// `contact_info_clicked` takes an enum, never the actual email/phone string.

import type { ContactFormType } from '@/types/analytics';

// Dedupe key pattern (matches useSectionVisibility convention):
//   ll_form_start:<formId>
//   ll_form_field:<formId>:<fieldName>
// Once-per-session dedupe — covers tab refresh same-session, scrolling away
// and back, re-render churn. New tab / new session resets.
const FORM_STARTED_KEY = (formId: string) => `ll_form_start:${formId}`;
const FORM_FIELD_KEY = (formId: string, fieldName: string) => `ll_form_field:${formId}:${fieldName}`;

function sessionGuardOnce(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
    return true;
  } catch {
    // sessionStorage may be unavailable (Safari private mode etc.) — fire
    // on first call but accept the duplicate risk.
    return true;
  }
}

/** Workshops list — filter (status tab or tag) applied. */
export function trackWorkshopsFilterApplied(
  statusFilter: 'all' | 'live' | 'upcoming' | 'past',
  tags: string[] = [],
): void {
  ga4.workshopsFilterApplied({ status_filter: statusFilter, tags });
}

/** Workshop card clicked (anywhere a card body link is followed). */
export function trackWorkshopCardClicked(workshopId: string, workshopName: string): void {
  ga4.workshopCardClicked({ workshop_id: workshopId, workshop_name: workshopName });
}

/** Register CTA clicked on a workshop card or detail page. */
export function trackWorkshopRegisterClicked(
  workshopId: string,
  workshopName?: string,
  ctaLocation: 'card' | 'featured' | 'detail' | 'hero' | 'sticky' | 'section' | 'poster' = 'card',
): void {
  ga4.workshopRegisterClicked({
    workshop_id: workshopId,
    workshop_name: workshopName,
    cta_location: ctaLocation,
  });
}

/**
 * Workshop detail section scrolled into view — fires once per section per session.
 * Shows which parts of an authored page people actually reach.
 */
export function trackWorkshopSectionVisible(workshopId: string, sectionType: string): void {
  ga4.workshopSectionVisible({ workshop_id: workshopId, section_type: sectionType });
}

/** Workshop notification subscribe form successfully submitted. */
export function trackWorkshopSubscribeSubmitted(formId?: string): void {
  ga4.workshopSubscribeSubmitted({ form_id: formId });
  clarity.event('workshop_subscribe_submitted');
}

/**
 * form_started — fires once per form per session on FIRST field focus.
 * Caller should invoke this from every field's onFocus; the guard handles dedupe.
 */
export function trackFormStarted(formId: string, formName: string): void {
  if (!sessionGuardOnce(FORM_STARTED_KEY(formId))) return;
  ga4.formStarted({ form_id: formId, form_name: formName });
}

/**
 * form_field_focused — fires once per (form, field) per session.
 * PHI-safe: callers MUST pass the field LABEL/ID (e.g. "email"), NEVER the value.
 */
export function trackFormFieldFocused(formId: string, fieldName: string): void {
  if (!sessionGuardOnce(FORM_FIELD_KEY(formId, fieldName))) return;
  ga4.formFieldFocused({ form_id: formId, field_name: fieldName });
}

/** Contact section audience tab changed. */
export function trackContactFormTypeSelected(formType: ContactFormType): void {
  ga4.contactFormTypeSelected({ form_type: formType });
}

/** Contact form successful submit. */
export function trackContactFormSubmitted(formType: ContactFormType): void {
  ga4.contactFormSubmitted({ form_type: formType });
  clarity.event('contact_form_submitted');
}

/**
 * contact_info_clicked — tap on the email or phone link in the contact card.
 * PHI-safe: only the enum is sent, never the actual email/phone string.
 */
export function trackContactInfoClicked(contactType: 'email' | 'phone'): void {
  ga4.contactInfoClicked({ contact_type: contactType });
  clarity.event(`contact_info_clicked_${contactType}`);
}

/**
 * lp_form_started — fires once per LP form per session on FIRST field focus.
 * Batch 6d adds an LP-specific variant alongside the legacy `form_started`
 * journey event so GA4 reports can isolate LP funnel starts.
 */
export function trackLpFormStarted(landingPageSlug: string, formId: string): void {
  if (!sessionGuardOnce(FORM_STARTED_KEY(`lp:${landingPageSlug}:${formId}`))) return;
  ga4.lpFormStarted({ landing_page_slug: landingPageSlug, form_id: formId });
}

/**
 * lp_form_field_focused — once per (lp form, field) per session.
 * PHI-safe: callers MUST pass field LABEL only.
 */
export function trackLpFormFieldFocused(
  landingPageSlug: string,
  fieldName: string,
  formId: string,
): void {
  if (!sessionGuardOnce(FORM_FIELD_KEY(`lp:${landingPageSlug}:${formId}`, fieldName))) return;
  ga4.lpFormFieldFocused({
    landing_page_slug: landingPageSlug,
    field_name: fieldName,
    form_id: formId,
  });
}

/** lp_form_submission_failed — 4xx/5xx response from the LP submit endpoint. */
export function trackLpFormSubmissionFailed(
  landingPageSlug: string,
  errorCode?: string | number,
  formId?: string,
): void {
  ga4.lpFormSubmissionFailed({
    landing_page_slug: landingPageSlug,
    error_code: errorCode,
    form_id: formId,
  });
  clarity.event('lp_form_submission_failed');
}

// ==================== Tier 2 Batch 6c: Store + Cart ====================
// Helpers that fan out to ga4. The favorite + remove-from-cart GA4 spec events
// continue to be emitted via the existing trackFavoriteToggle /
// trackRemoveFromCart helpers in ecommerce.ts; the wrappers below are the
// custom Batch 6c companion events.

export function trackStoreSearch(searchTerm: string, resultsCount: number): void {
  ga4.storeSearch({ search_term: searchTerm, results_count: resultsCount });
}

export function trackStoreFilterApplied(filterType: string, filterValue: string): void {
  ga4.storeFilterApplied({ filter_type: filterType, filter_value: filterValue });
}

export function trackProductCardClicked(
  itemId: string,
  itemName: string,
  itemCategory: string | undefined,
  cardPosition: number,
): void {
  ga4.productCardClicked({
    item_id: itemId,
    item_name: itemName,
    item_category: itemCategory,
    card_position: cardPosition,
  });
}

export function trackProductVariantSelected(
  itemId: string,
  variantId: string,
  variantName?: string,
): void {
  ga4.productVariantSelected({ item_id: itemId, variant_id: variantId, variant_name: variantName });
}

export function trackProductQuantityChanged(
  itemId: string,
  oldQty: number,
  newQty: number,
): void {
  ga4.productQuantityChanged({
    item_id: itemId,
    direction: newQty > oldQty ? 'increase' : 'decrease',
    old_qty: oldQty,
    new_qty: newQty,
  });
}

/**
 * Fires the custom `product_favorite_toggled` event. The GA4 spec event
 * (`add_to_wishlist` / `remove_from_wishlist`) is fired separately by
 * trackFavoriteToggle in ecommerce.ts — call both to satisfy taxonomy §5.
 */
export function trackProductFavoriteToggled(
  itemId: string,
  itemName: string,
  action: 'add' | 'remove',
): void {
  ga4.productFavoriteToggled({ item_id: itemId, item_name: itemName, action });
}

export function trackProductSubscriptionToggled(
  itemId: string,
  isSubscription: boolean,
  subscriptionInterval?: string,
): void {
  ga4.productSubscriptionToggled({
    item_id: itemId,
    is_subscription: isSubscription,
    subscription_interval: subscriptionInterval,
  });
}

// ==================== Tier 2 Batch 6e: Booking + Donations + Misc ====================
// 🚨 PHI gate: booking events must ONLY be invoked from public surfaces.
// Pages under /book/* are PHI-gated; do NOT call these helpers from there.
// (See hooks/usePhiPageGate.ts PHI_PATH_PREFIXES.)

// ---- Booking helpers (public-surface only) ----

/**
 * Track booking_started — fire from a public CTA (e.g. "Schedule a Call" on
 * /programs/<slug> or /contact) BEFORE the user navigates into /book/*.
 */
export function trackBookingStarted(
  eventTypeName: string,
  eventTypeId?: string,
  duration?: number,
): void {
  ga4.bookingStarted({
    event_type_name: eventTypeName,
    event_type_id: eventTypeId,
    duration,
  });
}

export function trackBookingDateSelected(
  selectedDate: string,
  eventTypeId?: string,
): void {
  ga4.bookingDateSelected({
    event_type_id: eventTypeId,
    selected_date: selectedDate,
  });
}

export function trackBookingTimeSelected(
  selectedTime: string,
  timezone?: string,
  eventTypeId?: string,
): void {
  ga4.bookingTimeSelected({
    event_type_id: eventTypeId,
    selected_time: selectedTime,
    timezone,
  });
}

export function trackBookingFormSubmitted(eventTypeId?: string): void {
  ga4.bookingFormSubmitted({ event_type_id: eventTypeId });
}

/**
 * Track booking_completed (CONVERSION). Should fire from a public confirmation
 * surface; current confirmation page is at /book/confirm/:bookingId which is
 * PHI-gated, so this helper exists but should NOT be wired from inside that
 * route until the surface is moved to a public path.
 */
export function trackBookingCompleted(
  eventTypeName: string,
  bookingId: string,
  eventTypeId?: string,
  duration?: number,
  scheduledDate?: string,
): void {
  ga4.bookingCompleted({
    event_type_name: eventTypeName,
    event_type_id: eventTypeId,
    booking_id: bookingId,
    duration,
    scheduled_date: scheduledDate,
  });
}

export function trackBookingRescheduleStarted(bookingId: string): void {
  ga4.bookingRescheduleStarted({ booking_id: bookingId });
}

export function trackBookingCancelled(bookingId: string, reason?: string): void {
  ga4.bookingCancelled({ booking_id: bookingId, reason });
}

// ---- Donation helpers ----

export function trackDonationFrequencySelected(
  frequency: 'one_time' | 'monthly',
): void {
  ga4.donationFrequencySelected({ frequency });
}

export function trackDonationAmountSelected(
  amount: number,
  source: 'preset' | 'custom',
): void {
  ga4.donationAmountSelected({ amount, source });
}

export function trackDonationInitiated(
  amount: number,
  frequency: 'one_time' | 'monthly',
): void {
  ga4.donationInitiated({ amount, frequency });
}

/**
 * Track donation_completed. Conversion-grade event — fired from the success
 * page after Stripe redirect resolves.
 */
export function trackDonationCompleted(
  transactionId: string,
  amount: number,
  frequency: 'one_time' | 'monthly',
): void {
  ga4.donationCompleted({
    transaction_id: transactionId,
    amount,
    frequency,
  });
}

// ---- Misc / sitewide helpers ----

/**
 * Redact PHI from error strings. Error messages and component stacks can
 * accidentally contain user-entered data (emails, phone numbers, names
 * embedded in URLs). We strip obvious patterns before sending to GA4.
 * Strategy: regex-based — emails (`[\w.+-]+@[\w-]+\.[\w.-]+`), phone-like
 * digit runs (10-15 digits, optional +/sep), then trim to 500 chars.
 */
function redactErrorString(input: string | undefined | null): string {
  if (!input) return '';
  let s = String(input);
  s = s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[REDACTED_EMAIL]');
  s = s.replace(/\+?\d[\d\s().-]{9,18}/g, '[REDACTED_PHONE]');
  if (s.length > 500) s = s.slice(0, 500) + '…';
  return s;
}

/**
 * Track outbound_link_click. Called by the global document-level listener in
 * useOutboundLinkTracking. link_url is external (not PHI). link_text is
 * truncated to 100 chars to avoid leaking PHI if a misconfigured anchor
 * wraps user-data.
 */
export function trackOutboundLinkClick(
  linkUrl: string,
  linkText: string,
): void {
  const truncated = (linkText || '').slice(0, 100);
  ga4.outboundLinkClick({
    link_url: linkUrl,
    link_text: truncated,
  });
}

/**
 * Track social_link_clicked. Footer / nav social icons (Facebook, Instagram,
 * YouTube, LinkedIn). Platform is enum-only — no URL data sent.
 */
export function trackSocialLinkClicked(
  platform: 'facebook' | 'instagram' | 'youtube' | 'linkedin',
): void {
  ga4.socialLinkClicked({ platform });
}

/**
 * Track error_boundary_caught. ALWAYS redact PHI from the message + stack
 * before sending. Caller passes the raw Error + componentStack; we strip
 * emails / phone-like sequences and trim to bound size.
 */
export function trackErrorBoundaryCaught(
  error: Error,
  componentStack?: string | null,
): void {
  const safeMessage = redactErrorString(error.message || error.name);
  const safeStack = redactErrorString(componentStack || '');
  ga4.errorBoundaryCaught({
    error_message_redacted: safeMessage,
    component_stack_redacted: safeStack,
  });
}
