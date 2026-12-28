// Analytics barrel export

// Core services
export { ga4 } from './ga4';
export { clarity } from './clarity';

// Configuration
export {
  analyticsConfig,
  isAnalyticsEnabled,
  isGA4Enabled,
  isClarityEnabled,
} from './config';

// E-commerce tracking helpers
export {
  trackViewItem,
  trackViewItemList,
  trackAddToCart,
  trackRemoveFromCart,
  trackViewCart,
  trackBeginCheckout,
  trackAddShippingInfo,
  trackAddPaymentInfo,
  trackPurchase,
  trackSearch,
  trackFavoriteToggle,
  trackCheckoutCouponApplied,
  trackCheckoutShippingMethodSelected,
  trackCheckoutErrorShown,
} from './ecommerce';

// Engagement tracking helpers
export {
  trackViewProgram,
  trackBeginEnrollment,
  trackEnrollmentComplete,
  trackProgramSectionVisible,
  trackProgramStoriesShown,
  trackProgramFaqExpanded,
  trackProgramEnrollCtaClicked,
  trackProgramPromoClicked,
  trackEnrollmentCouponApplied,
  trackEnrollmentPaymentInfoAdded,
  trackHomepageHeroCtaClicked,
  trackHomepageHeroSlideChanged,
  trackHomepageHealthFocusClicked,
  trackHomepageProgramCardClicked,
  trackHomepageQuizCtaClicked,
  trackHomepageSectionVisible,
  trackHomepageFaqExpanded,
  trackScrollDepthMilestone,
  trackQuizStarted,
  trackQuizCompleted,
  trackQuizProgramRecommendationClicked,
  trackAssessmentStarted,
  trackAssessmentCompleted,
  trackNavigationClick,
  trackMenuOpen,
  trackHeroSlideChange,
  trackHealthFocusClick,
  trackChatbotInteraction,
  trackCartQuantityChange,
  trackCartClear,
  trackContactTabClick,
  trackContactInfoClick,
  trackTestimonialScroll,
  trackTestimonialVideoClick,
  trackEventRegisterClick,
  trackDashboardView,
  trackDashboardActionClick,
  trackAppDownloadClick,
  // Tier 2 Batch 6d: Workshops + Contact + LP forms
  trackWorkshopsFilterApplied,
  trackWorkshopCardClicked,
  trackWorkshopRegisterClicked,
  trackWorkshopSectionVisible,
  trackWorkshopSubscribeSubmitted,
  trackFormStarted,
  trackFormFieldFocused,
  trackContactFormTypeSelected,
  trackContactFormSubmitted,
  trackContactInfoClicked,
  trackLpFormStarted,
  trackLpFormFieldFocused,
  trackLpFormSubmissionFailed,
  // Tier 2 Batch 6e: Booking + Donations + Misc
  trackBookingStarted,
  trackBookingDateSelected,
  trackBookingTimeSelected,
  trackBookingFormSubmitted,
  trackBookingCompleted,
  trackBookingRescheduleStarted,
  trackBookingCancelled,
  trackDonationFrequencySelected,
  trackDonationAmountSelected,
  trackDonationInitiated,
  trackDonationCompleted,
  trackOutboundLinkClick,
  trackSocialLinkClicked,
  trackErrorBoundaryCaught,
} from './engagement';

// Utility functions
export {
  productToGA4Item,
  cartItemToGA4Item,
  cartItemsToGA4Items,
  calculateGA4ItemsValue,
  getCurrentPagePath,
  getCurrentPageUrl,
  getPageReferrer,
  sanitizeForAnalytics,
  debounce,
  formatCurrencyValue,
  generateEventId,
  getPageSurface,
} from './utils';
