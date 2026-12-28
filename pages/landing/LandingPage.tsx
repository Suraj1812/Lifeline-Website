/**
 * LandingPage — generic, slug-driven landing page for /lp/:slug routes.
 *
 * Rev 2: the ONLY CTA is the inline hero lead form. No Stripe checkout is
 * initiated from this page — payment is handled post-lead via the sales email
 * once trust is established. All section-level CTAs scroll the user back to
 * the hero form instead of opening a Stripe flow.
 *
 * Secondary lead-form modal is still mounted for exit-intent capture.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { getLandingPageEntry } from '../../config/landingPages/registry';
import { useKeywordVariant } from '../../hooks/useKeywordVariant';
import { fireLpView } from '../../services/analytics/adPixels';
import { bufferEvent } from '../../services/journeyEventBuffer';
import LandingHero from '../../components/landing/LandingHero';
import LandingTrustBar from '../../components/landing/LandingTrustBar';
import LandingWhatChanges from '../../components/landing/LandingWhatChanges';
import LandingChoosePath from '../../components/landing/LandingChoosePath';
import Landing4Steps from '../../components/landing/Landing4Steps';
import LandingTestimonials from '../../components/landing/LandingTestimonials';
import CohortCountdownBlock from '../../components/landing/CohortCountdownBlock';
import LandingFAQ from '../../components/landing/LandingFAQ';
import LandingFinalCTA from '../../components/landing/LandingFinalCTA';
import LandingStickyCta from '../../components/landing/LandingStickyCta';
import LandingPricingBlock from '../../components/landing/LandingPricingBlock';
import LandingSpecsStrip from '../../components/landing/LandingSpecsStrip';
import LandingTimeline from '../../components/landing/LandingTimeline';
import LandingValueTable from '../../components/landing/LandingValueTable';
import LandingWhyThisWorks from '../../components/landing/LandingWhyThisWorks';
import LandingCareTeam from '../../components/landing/LandingCareTeam';
import LandingAbout from '../../components/landing/LandingAbout';
import LandingKeywordEcho from '../../components/landing/LandingKeywordEcho';
import LeadFormModal from '../../components/landing/LeadFormModal';
import ExitIntentModal from '../../components/landing/ExitIntentModal';

const NotFoundLp: React.FC = () => (
  <section className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
    <h1 className="font-serif text-3xl font-semibold">Page not found</h1>
    <p className="mt-2 text-gray-600">This landing page doesn’t exist or has moved.</p>
    <a href="/" className="mt-4 rounded-full bg-brand-primary px-5 py-2 text-sm font-medium text-white">
      Return home
    </a>
  </section>
);

/** Scroll to the hero form, respecting prefers-reduced-motion. */
function scrollToHeroForm() {
  if (typeof window === 'undefined') return;
  const el = document.getElementById('lp-hero');
  if (!el) return;
  const reduce =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  // Nudge keyboard focus into the first form field a beat after scroll completes.
  window.setTimeout(() => {
    const firstInput = document.getElementById('hero-lp-firstName');
    if (firstInput && typeof (firstInput as HTMLInputElement).focus === 'function') {
      (firstInput as HTMLInputElement).focus({ preventScroll: true });
    }
  }, reduce ? 0 : 500);
}

export const LandingPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();

  const entry = useMemo(() => (slug ? getLandingPageEntry(slug) : undefined), [slug]);

  // Always call hooks unconditionally — construct safe fallbacks if entry missing.
  const safeBase = entry?.config;
  const safeVariants = entry?.variants ?? [];
  const resolved = useKeywordVariant(
    safeBase ?? ({} as ReturnType<typeof getLandingPageEntry>) ?? ({} as typeof safeBase extends undefined ? never : typeof safeBase),
    safeVariants
  );

  const [modalOpen, setModalOpen] = useState(false);

  // Fire LP view once on mount.
  useEffect(() => {
    if (!entry) return;
    fireLpView(entry.config.slug, resolved.id);
  }, [entry, resolved.id]);

  // Section-level CTAs: when hero.ctaMode === 'whatsapp' (India), open the
  // wa.me link in a new tab. Otherwise (default/US) scroll to the inline hero
  // form — per Shivani, the form IS the hero.
  const isWhatsAppMode = resolved.config?.hero?.ctaMode === 'whatsapp' && !!resolved.config?.whatsappLink;
  const whatsappUrl = resolved.config?.whatsappLink?.url;
  const whatsappNewTab = resolved.config?.whatsappLink?.newTab !== false;

  const handleSectionCta = useCallback((source: string = 'unknown') => {
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    // Always emit a journey_event so the traffic dashboard can compute
    // section-level drop-off. Done before navigation/scroll so unloads
    // still capture the click via sendBeacon flush.
    try {
      bufferEvent('cta_clicked', {
        pagePath: typeof window !== 'undefined' ? window.location.pathname : undefined,
        pageUrl: typeof window !== 'undefined' ? window.location.href : undefined,
        metadata: {
          source,
          landingPageSlug: resolved.config?.slug,
          whatsappMode: isWhatsAppMode,
        },
      });
    } catch {
      // never block user interaction on tracking errors
    }
    if (isWhatsAppMode && whatsappUrl) {
      const target = whatsappNewTab ? '_blank' : '_self';
      window.open(whatsappUrl, target, 'noopener,noreferrer');
      if (typeof w.gtag === 'function') {
        w.gtag('event', 'lp_whatsapp_cta_click', {
          landing_page_slug: resolved.config?.slug,
          cta_location: source,
        });
      }
      return;
    }
    if (typeof w.gtag === 'function') {
      w.gtag('event', 'lp_section_cta_click', {
        landing_page_slug: resolved.config?.slug,
        cta_location: source,
      });
    }
    scrollToHeroForm();
  }, [isWhatsAppMode, whatsappUrl, whatsappNewTab, resolved.config?.slug]);

  // Exit-intent still uses the modal form as a final net (US flow).
  const openLeadForm = useCallback(() => setModalOpen(true), []);
  const closeLeadForm = useCallback(() => setModalOpen(false), []);

  // For WhatsApp-mode pages, the exit-intent modal redirects to WhatsApp
  // instead of opening the lead form modal.
  const handleExitIntentOpenFullForm = useCallback(() => {
    if (isWhatsAppMode && whatsappUrl) {
      const target = whatsappNewTab ? '_blank' : '_self';
      window.open(whatsappUrl, target, 'noopener,noreferrer');
      return;
    }
    openLeadForm();
  }, [isWhatsAppMode, whatsappUrl, whatsappNewTab, openLeadForm]);

  if (!entry || !safeBase) return <NotFoundLp />;

  const canonicalBase = entry.config.seo.canonicalUrl;

  return (
    <>
      <Helmet>
        <title>{resolved.config.seo.metaTitle}</title>
        <meta name="description" content={resolved.config.seo.metaDescription} />
        <link rel="canonical" href={canonicalBase} />
        {!entry.config.seo.seoIndex && <meta name="robots" content="noindex,follow" />}
        <meta property="og:title" content={resolved.config.seo.metaTitle} />
        <meta property="og:description" content={resolved.config.seo.metaDescription} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonicalBase} />
        {resolved.config.seo.ogImageUrl && <meta property="og:image" content={resolved.config.seo.ogImageUrl} />}
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>

      <LandingHero config={resolved.config} kwVariant={resolved.id} />

      <LandingKeywordEcho config={resolved.config} onCta={() => handleSectionCta('keyword_echo')} />
      <LandingTrustBar config={resolved.config} />
      <LandingSpecsStrip config={resolved.config} />
      {resolved.config.pricingBlock && (
        <LandingPricingBlock
          config={resolved.config.pricingBlock}
          whatsappLink={resolved.config.whatsappLink}
          onCta={() => handleSectionCta('pricing_block')}
          landingPageSlug={resolved.config.slug}
        />
      )}
      <LandingWhyThisWorks config={resolved.config} />
      {resolved.config.timeline ? (
        <LandingTimeline config={resolved.config} />
      ) : (
        <LandingWhatChanges config={resolved.config} onCta={() => handleSectionCta('what_changes')} />
      )}
      <LandingValueTable config={resolved.config} onCta={() => handleSectionCta('value_table')} />
      <LandingChoosePath config={resolved.config} onChoose={() => handleSectionCta('choose_path')} />
      <Landing4Steps config={resolved.config} onCta={() => handleSectionCta('four_steps')} />
      <LandingTestimonials config={resolved.config} onCta={() => handleSectionCta('testimonials')} />
      <LandingCareTeam config={resolved.config} />
      <LandingAbout config={resolved.config} />
      <CohortCountdownBlock config={resolved.config} onGetInfo={() => handleSectionCta('cohort_countdown')} />
      <LandingFAQ config={resolved.config} />
      <LandingFinalCTA config={resolved.config} onClaim={() => handleSectionCta('final_cta')} />

      {/* Mobile sticky CTA — form flow only (India's WhatsApp hero has no form to scroll to). */}
      {!isWhatsAppMode && <LandingStickyCta onCta={() => handleSectionCta('sticky_cta')} />}

      <LeadFormModal open={modalOpen} onClose={closeLeadForm} config={resolved.config} kwVariant={resolved.id} />
      {!resolved.config.disableExitIntent && (
        <ExitIntentModal
          landingPageSlug={entry.config.slug}
          onOpenFullForm={handleExitIntentOpenFullForm}
          whatsappMode={isWhatsAppMode}
        />
      )}
    </>
  );
};

export default LandingPage;
