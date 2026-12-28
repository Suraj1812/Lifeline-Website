import React, { useEffect, useLayoutEffect, useRef, useState, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import FloatingAppCTA from './components/FloatingAppCTA';
import { ThemeProvider } from './components/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { AdminBootstrapProvider } from './services/adminBootstrap';
import { POSProvider } from './contexts/POSContext';
import { ToastProvider } from './contexts/ToastContext';
import { GoogleTranslateProvider } from './contexts/GoogleTranslateContext';
import { AnalyticsProvider } from './contexts/AnalyticsContext';
import { SiteContentProvider } from './contexts/SiteContentContext';
import ErrorBoundary from './components/ErrorBoundary';
import MetaPixelTracker from './components/analytics/MetaPixelTracker';
import { usePageTracking } from './hooks/usePageTracking';
import { useScrollTracking } from './hooks/useScrollTracking';
import { useJourneyTracking } from './hooks/useJourneyTracking';
import { HelmetProvider } from 'react-helmet-async';
import CartDrawer from './components/cart/CartDrawer';
import CheckoutBar from './components/cart/CheckoutBar';
import PermissionGate from './components/admin/PermissionGate';
import { ChatbotWidget } from './components/chatbot';
import SiteConsent from './components/common/SiteConsent';
import StagingBanner from './components/StagingBanner';
import { RegionProvider } from './contexts/RegionContext';

// Initialize i18n
import './i18n';

// Customer pages in the main file (the others: PUBLIC_PAGES)
import HomePage from './pages/HomePage';
import SEOHead from './components/seo/SEOHead';
import WorkshopDetailPage from './pages/WorkshopDetailPage';
import { startedWithServerScreen } from '@/services/workshopPreload';
import WorkshopBanner from './components/workshops/WorkshopBanner';
import PromoTicker from './components/promos/PromoTicker';
import SiteExperience from './components/experience/SiteExperience';
import PageGate from './components/experience/PageGate';
import { useHoldPage, usePageOpen } from './hooks/usePageLoading';
import { dropCover } from './utils/pageCover';
import { isNewCrmEnabled } from './services/featureFlags';

// When the new CRM is enabled, the legacy leads list is replaced by the new
// Ontraport-style CRM (rendered inside the normal admin sidebar layout).
function LeadsRoute() {
  return isNewCrmEnabled() ? <Navigate to="/admin/crm/contacts" replace /> : <LeadsPage />;
}

// The new contact page is canonical when the new CRM is on — redirect legacy /admin/crm/leads/:id
// links (and there are many across the admin panel) to /admin/crm/contacts/:id so nothing lands on
// the old design. When the flag is off, ContactDetailPage redirects back, so this is safe both ways.
function LeadDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return isNewCrmEnabled() && id ? <Navigate to={`/admin/crm/contacts/${id}`} replace /> : <LeadDetailPage />;
}

/**
 * Lazy import that self-heals a stale chunk after a deploy. When new hosting goes live the old
 * hashed chunk filenames 404; the dynamic import rejects and the root ErrorBoundary would wedge
 * on "Something went wrong". Instead we reload ONCE (fetching the fresh index.html + chunks).
 * A sessionStorage guard prevents a reload loop if it's a genuine error rather than a stale chunk.
 */
function lazyWithReload<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
): React.LazyExoticComponent<T> {
  return React.lazy(() =>
    factory().catch((err: unknown) => {
      const KEY = 'chunk-reload-ts';
      const last = Number(sessionStorage.getItem(KEY) || '0');
      if (Date.now() - last > 10_000) {
        sessionStorage.setItem(KEY, String(Date.now()));
        window.location.reload();
        return new Promise<{ default: T }>(() => {}); // never resolves — the page is reloading
      }
      throw err; // reloaded recently → genuine error → let the ErrorBoundary render
    }),
  );
}
// The public pages, one file each. In the main file stay the home page and the workshop page, whose first screen the
// page server may already have painted. The rest arrive quietly once the first page is open (usePagesAhead).
const PUBLIC_PAGES = {
  NotFoundPage: () => import('./pages/NotFoundPage'),
  ProgramsPage: () => import('./pages/ProgramsPage'),
  InvitePage: () => import('./pages/InvitePage'),
  ProgramDetailPage: () => import('./pages/ProgramDetailPage'),
  HowItWorksPage: () => import('./pages/HowItWorksPage'),
  AssessmentsPage: () => import('./pages/AssessmentsPage'),
  CarePartnersPage: () => import('./pages/CarePartnersPage'),
  LawsOfNaturePage: () => import('./pages/LawsOfNaturePage'),
  AppPage: () => import('./pages/AppPage'),
  TestimonialsPage: () => import('./pages/TestimonialsPage'),
  ContactPage: () => import('./pages/ContactPage'),
  FacilitiesPage: () => import('./pages/FacilitiesPage'),
  StorePage: () => import('./pages/StorePage'),
  ProductDetailPage: () => import('./pages/ProductDetailPage'),
  AboutPage: () => import('./pages/AboutPage'),
  QuizPage: () => import('./pages/QuizPage'),
  PricingPage: () => import('./pages/PricingPage'),
  SelfcareAssessmentPage: () => import('./pages/SelfcareAssessmentPage'),
  CheckoutPage: () => import('./pages/CheckoutPage'),
  TermsOfUsePage: () => import('./pages/TermsOfUsePage'),
  PrivacyPolicyPage: () => import('./pages/PrivacyPolicyPage'),
  ShippingReturnsPage: () => import('./pages/ShippingReturnsPage'),
  UnsubscribePage: () => import('./pages/UnsubscribePage'),
  HealthConditionPage: () => import('./pages/health/HealthConditionPage'),
  ProgramEnrollPage: () => import('./pages/ProgramEnrollPage'),
  EnrollmentSuccessPage: () => import('./pages/EnrollmentSuccessPage'),
  WorkshopsPage: () => import('./pages/WorkshopsPage'),
};
const NotFoundPage = lazyWithReload(PUBLIC_PAGES.NotFoundPage);
const ProgramsPage = lazyWithReload(PUBLIC_PAGES.ProgramsPage);
const InvitePage = lazyWithReload(PUBLIC_PAGES.InvitePage);
const ProgramDetailPage = lazyWithReload(PUBLIC_PAGES.ProgramDetailPage);
const HowItWorksPage = lazyWithReload(PUBLIC_PAGES.HowItWorksPage);
const AssessmentsPage = lazyWithReload(PUBLIC_PAGES.AssessmentsPage);
const CarePartnersPage = lazyWithReload(PUBLIC_PAGES.CarePartnersPage);
const LawsOfNaturePage = lazyWithReload(PUBLIC_PAGES.LawsOfNaturePage);
const AppPage = lazyWithReload(PUBLIC_PAGES.AppPage);
const TestimonialsPage = lazyWithReload(PUBLIC_PAGES.TestimonialsPage);
const ContactPage = lazyWithReload(PUBLIC_PAGES.ContactPage);
const FacilitiesPage = lazyWithReload(PUBLIC_PAGES.FacilitiesPage);
const StorePage = lazyWithReload(PUBLIC_PAGES.StorePage);
const ProductDetailPage = lazyWithReload(PUBLIC_PAGES.ProductDetailPage);
const AboutPage = lazyWithReload(PUBLIC_PAGES.AboutPage);
const QuizPage = lazyWithReload(PUBLIC_PAGES.QuizPage);
const PricingPage = lazyWithReload(PUBLIC_PAGES.PricingPage);
const SelfcareAssessmentPage = lazyWithReload(PUBLIC_PAGES.SelfcareAssessmentPage);
const CheckoutPage = lazyWithReload(PUBLIC_PAGES.CheckoutPage);
const TermsOfUsePage = lazyWithReload(PUBLIC_PAGES.TermsOfUsePage);
const PrivacyPolicyPage = lazyWithReload(PUBLIC_PAGES.PrivacyPolicyPage);
const ShippingReturnsPage = lazyWithReload(PUBLIC_PAGES.ShippingReturnsPage);
const UnsubscribePage = lazyWithReload(PUBLIC_PAGES.UnsubscribePage);
const HealthConditionPage = lazyWithReload(PUBLIC_PAGES.HealthConditionPage);
const ProgramEnrollPage = lazyWithReload(PUBLIC_PAGES.ProgramEnrollPage);
const EnrollmentSuccessPage = lazyWithReload(PUBLIC_PAGES.EnrollmentSuccessPage);
const WorkshopsPage = lazyWithReload(PUBLIC_PAGES.WorkshopsPage);

// The admin, one file per page: a visitor of the public site never downloads any of it.
const AdminLayout = lazyWithReload(() => import('./pages/admin/AdminLayout'));
const AdminLoginPage = lazyWithReload(() => import('./pages/admin/AdminLoginPage'));
const DashboardPage = lazyWithReload(() => import('./pages/admin/DashboardPage'));
const NotificationsPage = lazyWithReload(() => import('./pages/admin/NotificationsPage'));
const ProductsPage = lazyWithReload(() => import('./pages/admin/ProductsPage'));
const ProductEditPage = lazyWithReload(() => import('./pages/admin/ProductEditPage'));
const OrdersPage = lazyWithReload(() => import('./pages/admin/OrdersPage'));
const OrderDetailPage = lazyWithReload(() => import('./pages/admin/OrderDetailPage'));
const InventoryPage = lazyWithReload(() => import('./pages/admin/InventoryPage'));
const ScanInventoryPage = lazyWithReload(() => import('./pages/admin/ScanInventoryPage'));
const MobileScannerPage = lazyWithReload(() => import('./pages/admin/MobileScannerPage'));
const UsersPage = lazyWithReload(() => import('./pages/admin/UsersPage'));
const AdminSettingsPage = lazyWithReload(() => import('./pages/admin/SettingsPage'));
const SchedulesPage = lazyWithReload(() => import('./pages/admin/SchedulesPage'));
const ScheduleEditPage = lazyWithReload(() => import('./pages/admin/ScheduleEditPage'));
const ProgramsAdminPage = lazyWithReload(() => import('./pages/admin/ProgramsAdminPage'));
const ProgramEditPage = lazyWithReload(() => import('./pages/admin/ProgramEditPage'));
const PricingAdminPage = lazyWithReload(() => import('./pages/admin/PricingAdminPage'));
const WorkshopsAdminPage = lazyWithReload(() => import('./pages/admin/WorkshopsAdminPage'));
const WorkshopRegistrantsPage = lazyWithReload(() => import('./pages/admin/WorkshopRegistrantsPage'));
const CRMDashboardPage = lazyWithReload(() => import('./pages/admin/CRMDashboardPage'));
const LeadsPage = lazyWithReload(() => import('./pages/admin/LeadsPage'));
const LeadDetailPage = lazyWithReload(() => import('./pages/admin/LeadDetailPage'));
const ContactsPage = lazyWithReload(() => import('./pages/admin/contacts/ContactsPage'));
const ContactDetailPage = lazyWithReload(() => import('./pages/admin/contacts/ContactDetailPage'));
const ContactCreatePage = lazyWithReload(() => import('./pages/admin/contacts/ContactCreatePage'));
const DuplicatesPage = lazyWithReload(() => import('./pages/admin/contacts/DuplicatesPage'));
const PipelinePage = lazyWithReload(() => import('./pages/admin/PipelinePage'));
const TagsPage = lazyWithReload(() => import('./pages/admin/TagsPage'));
const EmailTemplatesPage = lazyWithReload(() => import('./pages/admin/EmailTemplatesPage'));
const EmailTemplateEditPage = lazyWithReload(() => import('./pages/admin/EmailTemplateEditPage'));
const CRMSettingsPage = lazyWithReload(() => import('./pages/admin/CRMSettingsPage'));
const WhatsAppTemplateManager = lazyWithReload(() => import('./components/admin/crm/WhatsAppTemplateManager'));
const FormsPage = lazyWithReload(() => import('./pages/admin/FormsPage'));
const FormEditPage = lazyWithReload(() => import('./pages/admin/FormEditPage'));
const FormSubmissionsPage = lazyWithReload(() => import('./pages/admin/FormSubmissionsPage'));
const SchedulingPage = lazyWithReload(() => import('./pages/admin/SchedulingPage'));
const SchedulingSettingsPage = lazyWithReload(() => import('./pages/admin/SchedulingSettingsPage'));
const EventTypeEditPage = lazyWithReload(() => import('./pages/admin/EventTypeEditPage'));
const BookingsPage = lazyWithReload(() => import('./pages/admin/BookingsPage'));
const BookingDetailPage = lazyWithReload(() => import('./pages/admin/BookingDetailPage'));
const CarePartnerSchedulingPage = lazyWithReload(() => import('./pages/admin/CarePartnerSchedulingPage'));
const SiteContentDashboard = lazyWithReload(() => import('./pages/admin/site-content/SiteContentDashboard'));
const GlobalSettingsPage = lazyWithReload(() => import('./pages/admin/site-content/GlobalSettingsPage'));
const HeroSlidesEditor = lazyWithReload(() => import('./pages/admin/site-content/HeroSlidesEditor'));
const TestimonialsEditor = lazyWithReload(() => import('./pages/admin/site-content/TestimonialsEditor'));
const FAQsEditor = lazyWithReload(() => import('./pages/admin/site-content/FAQsEditor'));
const HealthFocusAreasEditor = lazyWithReload(() => import('./pages/admin/site-content/HealthFocusAreasEditor'));
const WisdomVideosEditor = lazyWithReload(() => import('./pages/admin/site-content/WisdomVideosEditor'));
const StatsEditor = lazyWithReload(() => import('./pages/admin/site-content/StatsEditor'));
const NavigationEditor = lazyWithReload(() => import('./pages/admin/site-content/NavigationEditor'));
const AboutPageEditor = lazyWithReload(() => import('./pages/admin/site-content/AboutPageEditor'));
const FacilitiesPageEditor = lazyWithReload(() => import('./pages/admin/site-content/FacilitiesPageEditor'));
const AppPageEditor = lazyWithReload(() => import('./pages/admin/site-content/AppPageEditor'));
const LawsOfNatureEditor = lazyWithReload(() => import('./pages/admin/site-content/LawsOfNatureEditor'));
const ResidentialPricingEditor = lazyWithReload(() => import('./pages/admin/site-content/ResidentialPricingEditor'));
const PolicyPageEditor = lazyWithReload(() => import('./pages/admin/site-content/PolicyPageEditor'));
const VersionHistoryPage = lazyWithReload(() => import('./pages/admin/site-content/VersionHistoryPage'));
const HealthConditionsEditor = lazyWithReload(() => import('./pages/admin/site-content/HealthConditionsEditor'));
const NaturalRemediesEditor = lazyWithReload(() => import('./pages/admin/site-content/NaturalRemediesEditor'));
const ImpactStatsEditor = lazyWithReload(() => import('./pages/admin/site-content/ImpactStatsEditor'));
const ProcessStepsEditor = lazyWithReload(() => import('./pages/admin/site-content/ProcessStepsEditor'));
const WorkshopsPageEditor = lazyWithReload(() => import('./pages/admin/site-content/WorkshopsPageEditor'));

// The point of sale.
const POSScanPage = lazyWithReload(() => import('./pages/pos/POSScanPage'));
const POSPaymentPage = lazyWithReload(() => import('./pages/pos/POSPaymentPage'));
const InternalUsePage = lazyWithReload(() => import('./pages/pos/InternalUsePage'));

// The customer account.
const AccountLayout = lazyWithReload(() => import('./pages/account/AccountLayout'));
const AccountDashboardPage = lazyWithReload(() => import('./pages/account/DashboardPage'));
const AccountProfilePage = lazyWithReload(() => import('./pages/account/ProfilePage'));
const MyProgramsPage = lazyWithReload(() => import('./pages/account/MyProgramsPage'));
const MyInquiriesPage = lazyWithReload(() => import('./pages/account/MyInquiriesPage'));
const AccountOrdersPage = lazyWithReload(() => import('./pages/account/OrdersPage'));
const AccountOrderDetailPage = lazyWithReload(() => import('./pages/account/OrderDetailPage'));
const AccountPreferencesPage = lazyWithReload(() => import('./pages/account/PreferencesPage'));
const AccountFavoritesPage = lazyWithReload(() => import('./pages/account/FavoritesPage'));
const AccountAddressesPage = lazyWithReload(() => import('./pages/account/AddressesPage'));
const AccountSubscriptionsPage = lazyWithReload(() => import('./pages/account/SubscriptionsPage'));

// Signing in, booking pages, a Care Partner's own dashboard, and the standalone forms.
const LoginPage = lazyWithReload(() => import('./pages/LoginPage'));
const WorkshopRegisterPage = lazyWithReload(() => import('./pages/WorkshopRegisterPage'));
const FormPage = lazyWithReload(() => import('./pages/FormPage'));
const BookingProfilePage = lazyWithReload(() => import('./pages/booking/BookingProfilePage'));
const BookingFlowPage = lazyWithReload(() => import('./pages/booking/BookingFlowPage'));
const BookingConfirmationPage = lazyWithReload(() => import('./pages/booking/BookingConfirmationPage'));
const BookingReschedulePage = lazyWithReload(() => import('./pages/booking/BookingReschedulePage'));
const BookingCancelPage = lazyWithReload(() => import('./pages/booking/BookingCancelPage'));
const CpBookingProfilePage = lazyWithReload(() => import('./pages/booking/CpBookingProfilePage'));
const CpBookingFlowPage = lazyWithReload(() => import('./pages/booking/CpBookingFlowPage'));
const KyhBookingSuccessPage = lazyWithReload(() => import('./pages/booking/KyhBookingSuccessPage'));
const CpCrmDashboard = lazyWithReload(() => import('./pages/CpCrmDashboard'));

// The customer "complete your profile" page: lazy, so the public bundle stays as it is.
const InfoRequestPage = lazyWithReload(() => import('./pages/InfoRequestPage'));
// The CRM invoice pay pages (link in the invoice email, and Stripe's return pages). Private: no trackers.
const PayInvoicePage = lazyWithReload(() => import('./pages/pay/PayInvoicePage'));
const PayThankYouPage = lazyWithReload(() => import('./pages/pay/PayThankYouPage'));
const PayCancelledPage = lazyWithReload(() => import('./pages/pay/PayCancelledPage'));
// The workshop admin (form + section builder + 8 editors) was a static import, so it
// shipped in the entry chunk to every anonymous visitor. Its routes are wrapped in
// Suspense below, matching the crm/* pattern.
const WorkshopEditPage = lazyWithReload(() => import('./pages/admin/WorkshopEditPage'));
const CRMAnalyticsPage = lazyWithReload(() => import('./pages/admin/CRMAnalyticsPage'));
const CRMPlaybookPage = lazyWithReload(() => import('./pages/admin/CRMPlaybookPage'));
const CampaignDashboardPage = lazyWithReload(() => import('./pages/admin/CampaignDashboardPage'));
const WhatsAppInboxPage = lazyWithReload(() => import('./pages/admin/crm/WhatsAppInboxPage'));
const AutomationsListPage = lazyWithReload(() => import('./pages/admin/crm/AutomationsListPage'));
const AutomationCanvasPage = lazyWithReload(() => import('./pages/admin/crm/AutomationCanvasPage'));
const WhatsAppFlowsListPage = lazyWithReload(() => import('./pages/admin/crm/WhatsAppFlowsListPage'));
const WhatsAppAgentPage = lazyWithReload(() => import('./pages/admin/crm/WhatsAppAgentPage'));
const AskPage = lazyWithReload(() => import('./pages/admin/crm/AskPage'));
const AskSettingsPage = lazyWithReload(() => import('./pages/admin/crm/AskSettingsPage'));
const WhatsAppProfilePage = lazyWithReload(() => import('./pages/admin/crm/WhatsAppProfilePage'));
const PaymentLinksPage = lazyWithReload(() => import('./pages/admin/crm/PaymentLinksPage'));
const WhatsAppFlowBuilderPage = lazyWithReload(() => import('./pages/admin/crm/WhatsAppFlowBuilderPage'));
const LPConversionsPage = lazyWithReload(() => import('./pages/admin/LPConversionsPage'));
const MarketSignalPage = lazyWithReload(() => import('./pages/admin/MarketSignalPage'));
const CallbackSettingsPage = lazyWithReload(() => import('./pages/admin/CallbackSettingsPage'));
const DialpadPage = lazyWithReload(() => import('./pages/admin/DialpadPage'));
const DataFixPage = lazyWithReload(() => import('./pages/admin/DataFixPage'));

// Enrollment Pages
const EnrollmentsPage = lazyWithReload(() => import('./pages/admin/EnrollmentsPage'));
const AdminEnrollmentPage = lazyWithReload(() => import('./pages/admin/AdminEnrollmentPage'));

// Donation
const DonateSuccessPage = lazyWithReload(() => import('./pages/DonateSuccessPage'));

// Landing Pages (/lp/*) — ad-traffic only, no-chrome
const LandingPageLayout = lazyWithReload(() => import('./pages/landing/LandingPageLayout'));
const LandingPage = lazyWithReload(() => import('./pages/landing/LandingPage'));
const LandingThankYouPage = lazyWithReload(() => import('./pages/landing/LandingThankYouPage'));

// Free educational guide (DYH cross-sell, Phase 3)
const DetoxGuidePage = lazyWithReload(() => import('./pages/DetoxGuidePage'));

// Privacy / CCPA routes
const DeleteMyDataPage = lazyWithReload(() => import('./pages/privacy/DeleteMyDataPage'));

import { usePhiPageGate } from './hooks/usePhiPageGate';
import { isBlogHref } from './services/blogPublicApi';

// Page title keys mapped to routes
const pageTitleKeys: { [key: string]: string } = {
  '/': 'pageTitles.home',
  '/programs': 'pageTitles.programs',
  '/how-it-works': 'pageTitles.howItWorks',
  '/assessments': 'pageTitles.assessments',
  '/care-partners': 'pageTitles.carePartners',
  '/laws-of-nature': 'pageTitles.lawsOfNature',
  '/app': 'pageTitles.app',
  '/testimonials': 'pageTitles.testimonials',
  '/contact': 'pageTitles.contact',
  '/facilities': 'pageTitles.facilities',
  '/store': 'pageTitles.store',
  '/about': 'pageTitles.about',
  '/quiz': 'pageTitles.quiz',
  '/assessment': 'pageTitles.assessment',
  '/checkout': 'pageTitles.checkout',
  '/login': 'pageTitles.login',
  '/pricing': 'pageTitles.pricing',
  '/terms-of-use': 'pageTitles.termsOfUse',
  '/privacy-policy': 'pageTitles.privacyPolicy',
  '/shipping-returns': 'pageTitles.shippingReturns',
  '/unsubscribe': 'pageTitles.unsubscribe',
  '/workshops': 'pageTitles.workshops',
  '/account': 'pageTitles.account',
  '/account/orders': 'pageTitles.accountOrders',
};

// Loading fallback component
const LoadingFallback: React.FC = () => {
  useHoldPage(true);
  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-bg dark:bg-dark-bg">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-brand-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-brand-textLight dark:text-dark-textLight">Loading...</p>
      </div>
    </div>
  );
};

// Analytics tracking component
const AnalyticsTracker: React.FC = () => {
  usePageTracking();
  useScrollTracking();
  useJourneyTracking();
  return null;
};

const scrollToTop = () => {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
};

// Update the page title on route change, and start the first page at the top
const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const isFirstRun = useRef(true);

  useEffect(() => {
    // Update page title with translation
    const titleKey = pageTitleKeys[pathname] || 'pageTitles.default';
    document.title = t(titleKey);

    // A workshop page that opened with the page server's hero copy may already be scrolled by the
    // visitor; jumping to the top when the app starts would undo that.
    const isFirst = isFirstRun.current;
    isFirstRun.current = false;
    // The pages after it: once the old page is behind the loading screen (onExitComplete in MainRoutes).
    if (!isFirst || startedWithServerScreen()) return;
    scrollToTop();
  }, [pathname, t]);

  return null;
};

// The old page stays for a moment while the loading screen comes over it; the new one is then put together behind it.
// Opacity only: a transform here would break the sticky parts of a page.
const pageVariants = {
  enter: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: 0.18 } },
};

/**
 * Fetches the other public pages one by one once the first page is open and settled, so the next page opens without a
 * wait. Not for visitors who asked for less data or are on a slow connection.
 */
const usePagesAhead = () => {
  const isOpen = usePageOpen();
  const hasStarted = useRef(false);
  useEffect(() => {
    if (!isOpen || hasStarted.current) return;
    hasStarted.current = true;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData || /2g/.test(connection?.effectiveType ?? '')) return;
    const waiting = Object.values(PUBLIC_PAGES);
    const next = () => {
      const load = waiting.shift();
      if (!load) return;
      // A page that does not arrive now is asked for again when it is opened.
      load().catch(() => undefined).then(() => window.setTimeout(next, 250));
    };
    window.setTimeout(next, 3000);
  }, [isOpen]);
};

// Main site routes with navbar/footer
const MainRoutes: React.FC = () => {
  const location = useLocation();
  usePagesAhead();

  return (
    <>
      {/* Sale strip above the navbar (main-site pages only). Its own boundary: a fault here must never
          replace the page with the error screen (fallback <></>, not null). */}
      <ErrorBoundary fallback={<></>}>
        <PromoTicker />
      </ErrorBoundary>
      <WorkshopBanner />
      {/* No fade-in on the first page when the server already painted the workshop hero. */}
      <AnimatePresence mode="wait" initial={!startedWithServerScreen()} onExitComplete={scrollToTop}>
        <motion.div
          key={location.pathname}
          data-page={location.pathname}
          initial={false}
          animate="enter"
          exit="exit"
          variants={pageVariants}
        >
          <Suspense fallback={<LoadingFallback />}>
          <Routes location={location}>
            <Route path="/" element={<HomePage />} />
            <Route path="/programs" element={<ProgramsPage />} />
            <Route path="/invite/:code" element={<InvitePage />} />
            <Route path="/programs/:programSlug/enroll" element={<ProgramEnrollPage />} />
            <Route path="/programs/:programSlug/enroll/success" element={<EnrollmentSuccessPage />} />
            {/* The old address of Transform Your Health at home; hosting redirects it too (firebase.json). */}
            <Route path="/programs/tyh-at-home" element={<Navigate to="/programs/tyh" replace />} />
            <Route path="/programs/:programId" element={<ProgramDetailPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/assessments" element={<AssessmentsPage />} />
            <Route path="/care-partners" element={<CarePartnersPage />} />
            <Route path="/laws-of-nature" element={<LawsOfNaturePage />} />
            <Route path="/app" element={<AppPage />} />
            <Route path="/story-program" element={<Navigate to="/app" replace />} />
            <Route path="/testimonials" element={<TestimonialsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/volunteer" element={<Navigate to="/contact?type=volunteer#contact-application" replace />} />
            <Route path="/facilities" element={<FacilitiesPage />} />
            <Route path="/store" element={<StorePage />} />
            <Route path="/store/product/:productId" element={<ProductDetailPage />} />
            <Route path="/detox-guide" element={<Suspense fallback={<LoadingFallback />}><DetoxGuidePage /></Suspense>} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/quiz" element={<QuizPage />} />
            <Route path="/assessment" element={<><SEOHead pathname="/assessment" /><SelfcareAssessmentPage /></>} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/terms-of-use" element={<TermsOfUsePage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/privacy/delete-my-data" element={<Suspense fallback={<LoadingFallback />}><DeleteMyDataPage /></Suspense>} />
            <Route path="/shipping-returns" element={<ShippingReturnsPage />} />
            <Route path="/unsubscribe" element={<UnsubscribePage />} />
            <Route path="/health/:conditionSlug" element={<HealthConditionPage />} />
            <Route path="/workshops" element={<WorkshopsPage />} />
            <Route path="/workshops/:workshopId" element={<WorkshopDetailPage />} />
            <Route path="/donate/success" element={<Suspense fallback={<LoadingFallback />}><DonateSuccessPage /></Suspense>} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          </Suspense>
        </motion.div>
      </AnimatePresence>
      <div className="site-foot">
        <Footer isMainSite />
      </div>
      <FloatingAppCTA />
    </>
  );
};

// The blog is served as its own documents (hosting rewrites /blog to the blog function), so an in-app
// navigation to /blog hands off to a full page load. Opened directly (plain `npm run dev` has no blog
// function) it only shows a link, which keeps the handoff from reloading forever.
const BlogDocumentHandoff: React.FC = () => {
  const location = useLocation();
  const target = location.pathname + location.search + location.hash;
  const isInAppNavigation = location.key !== 'default';
  useLayoutEffect(() => {
    if (!isInAppNavigation) return;
    // Loading the same URL keeps history.state, and the router's key in it would make the new page hand off
    // again, so clear it first. With a #fragment, replacing the URL would only scroll, so reload instead.
    window.history.replaceState(null, '', target);
    if (location.hash) window.location.reload();
    else window.location.replace(target);
  }, [isInAppNavigation, location.hash, target]);
  return (
    <main className="min-h-screen flex items-center justify-center bg-brand-bg dark:bg-dark-bg">
      <a href={target} className="text-brand-primaryDark dark:text-brand-accent font-semibold underline">Open the Lifeline Blog</a>
    </main>
  );
};

// Check if path is admin, POS, login, account, or landing page (no navbar/footer)
const isSpecialRoute = (pathname: string) => {
  return pathname.startsWith('/admin') || pathname.startsWith('/pos') || pathname.startsWith('/book/') || pathname.startsWith('/cp/') || pathname.startsWith('/cp-crm/') || pathname === '/login' || pathname === '/signup' || pathname === '/register' || pathname.startsWith('/account') || pathname.startsWith('/forms/') || pathname.startsWith('/lp/') || pathname === '/i' || pathname.startsWith('/i/') || pathname.startsWith('/pay/') || /^\/workshops\/[^/]+\/register/.test(pathname);
};

// A single workshop page. Its sticky Register bar sits where the chat bubble would, so the bubble stays off it.
const isWorkshopDetailPage = (pathname: string) => /^\/workshops\/[^/]+\/?$/.test(pathname);

const AppContent: React.FC = () => {
  const location = useLocation();
  const [cartOpen, setCartOpen] = useState(false);

  // HIPAA: push phi_page flag to GTM dataLayer on every SPA route change.
  // Tags inside GTM should add a blocking trigger "phi_page equals true"
  // so marketing pixels never fire on /admin, /account, /pos, /cp routes.
  usePhiPageGate();

  // These pages open without the loading screen (index.html does not raise it there either).
  const isWithoutCover = isBlogHref(location.pathname) || isSpecialRoute(location.pathname);
  useLayoutEffect(() => { if (isWithoutCover) dropCover(); }, [isWithoutCover]);

  if (isBlogHref(location.pathname)) {
    return <BlogDocumentHandoff />;
  }

  // Don't show main layout for admin/POS routes
  if (isSpecialRoute(location.pathname)) {
    return (
      <Suspense fallback={<LoadingFallback />}>
      <Routes>
        {/* Admin Login Route - outside AdminLayout */}
        <Route path="/admin/login" element={<AdminLoginPage />} />

        {/* Admin Routes */}
        <Route path="/admin" element={<RegionProvider><AdminLayout /></RegionProvider>}>
          <Route index element={<PermissionGate permissions={["dashboard.view"]}><DashboardPage /></PermissionGate>} />
          {/* The bell's "View all notifications" page; the bell itself has no permission gate either */}
          <Route path="notifications" element={<NotificationsPage />} />
          {/* Inventory Management */}
          <Route path="products" element={<PermissionGate permissions={["products.view"]}><ProductsPage /></PermissionGate>} />
          <Route path="products/new" element={<PermissionGate permissions={["products.create"]}><ProductEditPage /></PermissionGate>} />
          <Route path="products/:productId" element={<PermissionGate permissions={["products.update"]}><ProductEditPage /></PermissionGate>} />
          <Route path="inventory" element={<PermissionGate permissions={["inventory.view"]}><InventoryPage /></PermissionGate>} />
          <Route path="scan-inventory" element={<PermissionGate permissions={["scan_inventory.access"]}><ScanInventoryPage /></PermissionGate>} />
          <Route path="mobile-scanner" element={<PermissionGate permissions={["scan_inventory.access"]}><MobileScannerPage /></PermissionGate>} />
          {/* Orders Management */}
          <Route path="orders" element={<PermissionGate permissions={["orders.view"]}><OrdersPage /></PermissionGate>} />
          <Route path="orders/:orderId" element={<PermissionGate permissions={["orders.view"]}><OrderDetailPage /></PermissionGate>} />
          {/* Site Admin */}
          <Route path="schedules" element={<PermissionGate permissions={["schedules.manage"]}><SchedulesPage /></PermissionGate>} />
          <Route path="schedules/new" element={<PermissionGate permissions={["schedules.manage"]}><ScheduleEditPage /></PermissionGate>} />
          <Route path="schedules/:id" element={<PermissionGate permissions={["schedules.manage"]}><ScheduleEditPage /></PermissionGate>} />
          <Route path="programs-admin" element={<PermissionGate permissions={["programs.manage"]}><ProgramsAdminPage /></PermissionGate>} />
          <Route path="programs-admin/new" element={<PermissionGate permissions={["programs.manage"]}><ProgramEditPage /></PermissionGate>} />
          <Route path="programs-admin/:id" element={<PermissionGate permissions={["programs.manage"]}><ProgramEditPage /></PermissionGate>} />
          <Route path="enrollments" element={<PermissionGate permissions={["enrollments.view"]}><React.Suspense fallback={<div className="flex justify-center py-16"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>}><EnrollmentsPage /></React.Suspense></PermissionGate>} />
          <Route path="enrollments/new" element={<PermissionGate permissions={["enrollments.create"]}><React.Suspense fallback={<div className="flex justify-center py-16"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>}><AdminEnrollmentPage /></React.Suspense></PermissionGate>} />
          <Route path="workshops-admin" element={<PermissionGate permissions={["workshops.manage"]}><WorkshopsAdminPage /></PermissionGate>} />
          <Route path="workshops-admin/new" element={<PermissionGate permissions={["workshops.manage"]}><Suspense fallback={<LoadingFallback />}><WorkshopEditPage /></Suspense></PermissionGate>} />
          <Route path="workshops-admin/:workshopId" element={<PermissionGate permissions={["workshops.manage"]}><Suspense fallback={<LoadingFallback />}><WorkshopEditPage /></Suspense></PermissionGate>} />
          <Route path="workshops-admin/:workshopId/registrants" element={<PermissionGate permissions={["workshops.manage"]}><WorkshopRegistrantsPage /></PermissionGate>} />
          <Route path="pricing" element={<PermissionGate permissions={["pricing.manage"]}><PricingAdminPage /></PermissionGate>} />
          <Route path="settings" element={<PermissionGate permissions={["settings.manage"]}><AdminSettingsPage /></PermissionGate>} />
          {/* Leads Management */}
          <Route path="crm" element={<PermissionGate permissions={["leads.view"]}><CRMDashboardPage /></PermissionGate>} />
          <Route path="crm/leads" element={<PermissionGate permissions={["leads.view"]}><LeadsRoute /></PermissionGate>} />
          <Route path="crm/leads/:id" element={<PermissionGate permissions={["leads.view"]}><LeadDetailRoute /></PermissionGate>} />
          <Route path="crm/contacts" element={<PermissionGate permissions={["leads.view"]}><ContactsPage /></PermissionGate>} />
          <Route path="crm/contacts/new" element={<PermissionGate permissions={["leads.view"]}><ContactCreatePage /></PermissionGate>} />
          <Route path="crm/duplicates" element={<PermissionGate permissions={["leads.view"]}><DuplicatesPage /></PermissionGate>} />
          <Route path="crm/contacts/:id" element={<PermissionGate permissions={["leads.view"]}><ContactDetailPage /></PermissionGate>} />
          <Route path="crm/pipeline" element={<PermissionGate permissions={["pipeline.manage"]}><PipelinePage /></PermissionGate>} />
          <Route path="crm/tags" element={<PermissionGate permissions={["tags.manage"]}><TagsPage /></PermissionGate>} />
          <Route path="crm/email-templates" element={<PermissionGate permissions={["email_templates.manage"]}><EmailTemplatesPage /></PermissionGate>} />
          <Route path="crm/email-templates/:id" element={<PermissionGate permissions={["email_templates.manage"]}><EmailTemplateEditPage /></PermissionGate>} />
          <Route path="crm/whatsapp-templates" element={<PermissionGate permissions={["email_templates.manage"]}><WhatsAppTemplateManager /></PermissionGate>} />
          <Route path="crm/whatsapp" element={<PermissionGate permissions={["leads.view"]}><Suspense fallback={<LoadingFallback />}><WhatsAppInboxPage /></Suspense></PermissionGate>} />
          <Route path="crm/analytics" element={<PermissionGate permissions={["leads.view"]}><Suspense fallback={<LoadingFallback />}><CRMAnalyticsPage /></Suspense></PermissionGate>} />
          <Route path="lp-conversions" element={<PermissionGate permissions={["leads.view"]}><Suspense fallback={<LoadingFallback />}><LPConversionsPage /></Suspense></PermissionGate>} />
          <Route path="market-signal" element={<PermissionGate permissions={["leads.view"]}><Suspense fallback={<LoadingFallback />}><MarketSignalPage /></Suspense></PermissionGate>} />
          <Route path="callback-settings" element={<PermissionGate permissions={["leads.update"]}><Suspense fallback={<LoadingFallback />}><CallbackSettingsPage /></Suspense></PermissionGate>} />
          <Route path="dialpad" element={<PermissionGate permissions={["leads.view"]}><Suspense fallback={<LoadingFallback />}><DialpadPage /></Suspense></PermissionGate>} />
          <Route path="crm/playbook" element={<PermissionGate permissions={["leads.view"]}><Suspense fallback={<LoadingFallback />}><CRMPlaybookPage /></Suspense></PermissionGate>} />
          <Route path="crm/campaigns" element={<PermissionGate permissions={["email_templates.manage"]}><Suspense fallback={<LoadingFallback />}><CampaignDashboardPage /></Suspense></PermissionGate>} />
          <Route path="crm/automations" element={<PermissionGate permissions={["automations.manage"]}><Suspense fallback={<LoadingFallback />}><AutomationsListPage /></Suspense></PermissionGate>} />
          <Route path="crm/automations/:id" element={<PermissionGate permissions={["automations.manage"]}><Suspense fallback={<LoadingFallback />}><AutomationCanvasPage /></Suspense></PermissionGate>} />
          <Route path="crm/whatsapp-flows" element={<PermissionGate permissions={["email_templates.manage"]}><Suspense fallback={<LoadingFallback />}><WhatsAppFlowsListPage /></Suspense></PermissionGate>} />
          <Route path="crm/whatsapp-flows/:id" element={<PermissionGate permissions={["email_templates.manage"]}><Suspense fallback={<LoadingFallback />}><WhatsAppFlowBuilderPage /></Suspense></PermissionGate>} />
          <Route path="crm/whatsapp-agent" element={<PermissionGate permissions={["email_templates.manage"]}><Suspense fallback={<LoadingFallback />}><WhatsAppAgentPage /></Suspense></PermissionGate>} />
          <Route path="crm/ask" element={<PermissionGate permissions={["leads.view"]}><Suspense fallback={<LoadingFallback />}><AskPage /></Suspense></PermissionGate>} />
          <Route path="crm/ask/settings" element={<PermissionGate permissions={["leads.view"]}><Suspense fallback={<LoadingFallback />}><AskSettingsPage /></Suspense></PermissionGate>} />
          <Route path="crm/ask/:jobId" element={<PermissionGate permissions={["leads.view"]}><Suspense fallback={<LoadingFallback />}><AskPage /></Suspense></PermissionGate>} />
          <Route path="crm/whatsapp-profile" element={<PermissionGate permissions={["email_templates.manage"]}><Suspense fallback={<LoadingFallback />}><WhatsAppProfilePage /></Suspense></PermissionGate>} />
          <Route path="crm/payment-links" element={<PermissionGate permissions={["payments.charge"]}><Suspense fallback={<LoadingFallback />}><PaymentLinksPage /></Suspense></PermissionGate>} />
          <Route path="crm/settings" element={<PermissionGate permissions={["crm_settings.manage"]}><CRMSettingsPage /></PermissionGate>} />
          {/* Forms */}
          <Route path="forms" element={<PermissionGate permissions={["forms.manage"]}><FormsPage /></PermissionGate>} />
          <Route path="forms/new" element={<PermissionGate permissions={["forms.manage"]}><FormEditPage /></PermissionGate>} />
          <Route path="forms/:id" element={<PermissionGate permissions={["forms.manage"]}><FormEditPage /></PermissionGate>} />
          <Route path="forms/:id/submissions" element={<PermissionGate permissions={["forms.manage"]}><FormSubmissionsPage /></PermissionGate>} />
          {/* Scheduling */}
          <Route path="scheduling" element={<PermissionGate permissions={["scheduling.view"]}><SchedulingPage /></PermissionGate>} />
          <Route path="scheduling/care-partners" element={<PermissionGate permissions={["scheduling.manage"]}><CarePartnerSchedulingPage /></PermissionGate>} />
          <Route path="scheduling/settings" element={<PermissionGate permissions={["scheduling.manage"]}><SchedulingSettingsPage /></PermissionGate>} />
          <Route path="scheduling/event-types/new" element={<PermissionGate permissions={["scheduling.manage"]}><EventTypeEditPage /></PermissionGate>} />
          <Route path="scheduling/event-types/:id" element={<PermissionGate permissions={["scheduling.manage"]}><EventTypeEditPage /></PermissionGate>} />
          <Route path="scheduling/bookings" element={<PermissionGate permissions={["bookings.view"]}><BookingsPage /></PermissionGate>} />
          <Route path="scheduling/bookings/:id" element={<PermissionGate permissions={["bookings.view"]}><BookingDetailPage /></PermissionGate>} />
          {/* Site Content CMS */}
          <Route path="site-content" element={<PermissionGate permissions={["site_content.view"]}><SiteContentDashboard /></PermissionGate>} />
          {/* Global Elements */}
          <Route path="site-content/global/settings" element={<PermissionGate permissions={["site_content.settings.manage"]}><GlobalSettingsPage /></PermissionGate>} />
          <Route path="site-content/global/navigation" element={<PermissionGate permissions={["site_content.navigation.manage"]}><NavigationEditor /></PermissionGate>} />
          {/* Homepage Content */}
          <Route path="site-content/homepage/hero" element={<PermissionGate permissions={["site_content.hero.manage"]}><HeroSlidesEditor /></PermissionGate>} />
          <Route path="site-content/homepage/health-areas" element={<PermissionGate permissions={["site_content.health_areas.manage"]}><HealthFocusAreasEditor /></PermissionGate>} />
          <Route path="site-content/homepage/testimonials" element={<PermissionGate permissions={["site_content.testimonials.manage"]}><TestimonialsEditor /></PermissionGate>} />
          <Route path="site-content/homepage/faqs" element={<PermissionGate permissions={["site_content.faqs.manage"]}><FAQsEditor /></PermissionGate>} />
          <Route path="site-content/homepage/videos" element={<PermissionGate permissions={["site_content.videos.manage"]}><WisdomVideosEditor /></PermissionGate>} />
          <Route path="site-content/homepage/stats" element={<PermissionGate permissions={["site_content.features.manage"]}><StatsEditor /></PermissionGate>} />
          {/* Health Conditions */}
          <Route path="site-content/health-conditions" element={<PermissionGate permissions={["site_content.health_conditions.manage"]}><HealthConditionsEditor /></PermissionGate>} />
          <Route path="site-content/health-conditions/:conditionId" element={<PermissionGate permissions={["site_content.health_conditions.manage"]}><HealthConditionsEditor /></PermissionGate>} />
          {/* Static Pages */}
          <Route path="site-content/pages/about" element={<PermissionGate permissions={["site_content.pages.manage"]}><AboutPageEditor /></PermissionGate>} />
          <Route path="site-content/pages/facilities" element={<PermissionGate permissions={["site_content.pages.manage"]}><FacilitiesPageEditor /></PermissionGate>} />
          <Route path="site-content/pages/app" element={<PermissionGate permissions={["site_content.pages.manage"]}><AppPageEditor /></PermissionGate>} />
          <Route path="site-content/pages/laws-of-nature" element={<PermissionGate permissions={["site_content.pages.manage"]}><LawsOfNatureEditor /></PermissionGate>} />
          <Route path="site-content/pages/natural-remedies" element={<PermissionGate permissions={["site_content.pages.manage"]}><NaturalRemediesEditor /></PermissionGate>} />
          <Route path="site-content/pages/impact-stats" element={<PermissionGate permissions={["site_content.pages.manage"]}><ImpactStatsEditor /></PermissionGate>} />
          <Route path="site-content/pages/process-steps" element={<PermissionGate permissions={["site_content.pages.manage"]}><ProcessStepsEditor /></PermissionGate>} />
          <Route path="site-content/pages/workshops" element={<PermissionGate permissions={["site_content.pages.manage"]}><WorkshopsPageEditor /></PermissionGate>} />
          {/* Pricing */}
          <Route path="site-content/pricing/residential" element={<PermissionGate permissions={["site_content.features.manage"]}><ResidentialPricingEditor /></PermissionGate>} />
          {/* Policy Pages */}
          <Route path="site-content/policies/terms" element={<PermissionGate permissions={["site_content.policies.manage"]}><PolicyPageEditor policyType="terms" /></PermissionGate>} />
          <Route path="site-content/policies/privacy" element={<PermissionGate permissions={["site_content.policies.manage"]}><PolicyPageEditor policyType="privacy" /></PermissionGate>} />
          <Route path="site-content/policies/shipping" element={<PermissionGate permissions={["site_content.policies.manage"]}><PolicyPageEditor policyType="shipping" /></PermissionGate>} />
          {/* Version History */}
          <Route path="site-content/version-history" element={<PermissionGate permissions={["site_content.version_history.view"]}><VersionHistoryPage /></PermissionGate>} />
          {/* Superadmin only */}
          <Route path="users" element={<PermissionGate permissions={["users.view"]}><UsersPage /></PermissionGate>} />
          <Route path="data-fix" element={<PermissionGate permissions={["users.manage_roles"]}><DataFixPage /></PermissionGate>} />
        </Route>

        {/* POS Routes */}
        <Route path="/pos/scan" element={<POSScanPage posMode="sale" />} />
        <Route path="/pos/internal-scan" element={<POSScanPage posMode="internal_use" />} />
        <Route path="/pos/payment" element={<POSPaymentPage />} />
        <Route path="/pos/internal-use" element={<InternalUsePage />} />

        {/* Public Form Route */}
        <Route path="/forms/:formSlug" element={<FormPage />} />

        {/* Standalone Workshop Registration (shareable, no navbar/footer) */}
        <Route path="/workshops/:workshopId/register" element={<WorkshopRegisterPage />} />

        {/* Landing Pages (/lp/:slug) — ad-only, no chrome, single dynamic route. */}
        {/* Framework: add 1 new LP = 1 new file in config/landingPages/ + 1 line in registry.ts. */}
        <Route
          path="/lp"
          element={
            <Suspense fallback={<LoadingFallback />}>
              <LandingPageLayout />
            </Suspense>
          }
        >
          <Route path=":slug" element={<LandingPage />} />
          <Route path=":slug/thank-you" element={<LandingThankYouPage />} />
        </Route>

        {/* Public Booking Routes */}
        <Route path="/book/:username" element={<BookingProfilePage />} />
        <Route path="/book/:username/:eventSlug" element={<BookingFlowPage />} />
        <Route path="/book/confirm/:bookingId" element={<BookingConfirmationPage />} />
        <Route path="/book/reschedule/:token" element={<BookingReschedulePage />} />
        <Route path="/book/cancel/:token" element={<BookingCancelPage />} />

        {/* Short "complete your profile" form from a contact-page request (/i/#code). Private page: no trackers. */}
        <Route path="/i" element={<Suspense fallback={<LoadingFallback />}><InfoRequestPage /></Suspense>} />
        <Route path="/i/*" element={<Suspense fallback={<LoadingFallback />}><InfoRequestPage /></Suspense>} />

        {/* CRM invoice pay page (/pay/i/:token) and Stripe's return pages. Private pages: no trackers. */}
        <Route path="/pay/i/:token" element={<Suspense fallback={<LoadingFallback />}><PayInvoicePage /></Suspense>} />
        <Route path="/pay/thank-you" element={<Suspense fallback={<LoadingFallback />}><PayThankYouPage /></Suspense>} />
        <Route path="/pay/cancelled" element={<Suspense fallback={<LoadingFallback />}><PayCancelledPage /></Suspense>} />

        {/* Care Partner Booking Routes */}
        <Route path="/cp/:slug" element={<CpBookingProfilePage />} />
        <Route path="/cp/:slug/success" element={<KyhBookingSuccessPage />} />
        <Route path="/cp/:slug/:eventSlug" element={<CpBookingFlowPage />} />
        <Route path="/cp-crm/:slug" element={<CpCrmDashboard />} />

        {/* Auth Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<LoginPage />} />
        <Route path="/register" element={<LoginPage />} />

        {/* Account Routes */}
        <Route path="/account" element={<AccountLayout />}>
          <Route index element={<AccountDashboardPage />} />
          <Route path="programs" element={<MyProgramsPage />} />
          <Route path="inquiries" element={<MyInquiriesPage />} />
          <Route path="profile" element={<AccountProfilePage />} />
          <Route path="orders" element={<AccountOrdersPage />} />
          <Route path="orders/:orderId" element={<AccountOrderDetailPage />} />
          <Route path="favorites" element={<AccountFavoritesPage />} />
          <Route path="preferences" element={<AccountPreferencesPage />} />
          <Route path="addresses" element={<AccountAddressesPage />} />
          <Route path="subscriptions" element={<AccountSubscriptionsPage />} />
        </Route>
      </Routes>
      </Suspense>
    );
  }

  return (
    <PageGate>
    <div className="min-h-screen">
      <SiteExperience />
      <ScrollToTop />
      {/* Outside <main>, so that the styles of the pages (styles/inner.css) leave it as it is. */}
      <Navbar onCartClick={() => setCartOpen(true)} promoOffset />
      {/* Moves every page down by the sale strip's height; 0px when there is no strip. */}
      <main style={{ paddingTop: 'var(--promo-ticker-h, 0px)' }}>
        <MainRoutes />
      </main>
      <CheckoutBar onViewCart={() => setCartOpen(true)} isCartOpen={cartOpen} />
      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
      {!isWorkshopDetailPage(location.pathname) && <ChatbotWidget />}
      {/* Its own boundary: a fault in the cookie sheet must never replace the page with the error screen.
          `fallback={<></>}`, not null: ErrorBoundary treats a falsy fallback as "show the full error panel". */}
      <ErrorBoundary fallback={<></>}>
        <SiteConsent />
      </ErrorBoundary>
    </div>
    </PageGate>
  );
};

const Root: React.FC = () => {
  return (
    <ErrorBoundary>
      <HelmetProvider>
        <Suspense fallback={<LoadingFallback />}>
          <GoogleTranslateProvider>
            <ThemeProvider>
              <ToastProvider>
                <AuthProvider>
                  <AdminBootstrapProvider>
                    <SiteContentProvider>
                      <AnalyticsProvider>
                        <CartProvider>
                          <POSProvider>
                            <BrowserRouter>
                              <AnalyticsTracker />
                              {/* After AnalyticsTracker on purpose: its first effect removes the email-link token
                                  from the address before the pixel looks. Its own boundary: a fault here must never
                                  replace the page with the error screen (fallback <></>, not null). */}
                              <ErrorBoundary fallback={<></>}>
                                <MetaPixelTracker />
                              </ErrorBoundary>
                              <AppContent />
                              <StagingBanner />
                            </BrowserRouter>
                          </POSProvider>
                        </CartProvider>
                      </AnalyticsProvider>
                    </SiteContentProvider>
                  </AdminBootstrapProvider>
                </AuthProvider>
              </ToastProvider>
            </ThemeProvider>
          </GoogleTranslateProvider>
        </Suspense>
      </HelmetProvider>
    </ErrorBoundary>
  );
};

export default Root;
