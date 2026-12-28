/**
 * LandingHero — above-the-fold hero with inline lead form.
 *
 * Rev 4: mobile re-ordering. Keep the hero image on mobile, but place it
 * AFTER the H1+subhead so the user has context before seeing it, and
 * BEFORE the form so it warms them up visually right before conversion.
 *
 * Mobile flow (single column, natural DOM order):
 *   1. H1
 *   2. Subhead
 *   3. Compact image (~160-200px tall) with 4.8★ / 6,000+ rating card overlay
 *   4. Form card (first-fold-visible on most phones; ~310px scroll from top)
 *   5. Bullets (proof reinforcement below the form)
 *
 * Desktop flow (2-col grid, explicit row placement):
 *   col 1: H1 (row 1) · Subhead (row 2) · Bullets (row 3)
 *   col 2 (spans all 3 rows): full-height image with form card
 *                              absolutely positioned over bottom-right
 *
 * Form is rendered ONCE — CSS Grid reflows its position between layouts.
 * Ken Burns animation is desktop-only (the compact mobile image doesn't
 * need it, and it saves the CSS animation on the more paint-sensitive
 * mobile device). Respects prefers-reduced-motion.
 */
import React from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import type { LandingPageConfig } from '../../config/landingPages/types';
import HeroLeadForm from './HeroLeadForm';
import LandingHeroGallery from './LandingHeroGallery';
import WhatsAppHeroCta from './WhatsAppHeroCta';

interface LandingHeroProps {
  config: LandingPageConfig;
  kwVariant: string;
}

export const LandingHero: React.FC<LandingHeroProps> = ({ config, kwVariant }) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const { hero, trustBar } = config;

  // "2A" lead-capture layout (DYH/US): square image gallery + form on the right.
  if (hero.layout === 'gallery') {
    return <LandingHeroGallery config={config} kwVariant={kwVariant} />;
  }

  const isWhatsApp = hero.ctaMode === 'whatsapp' && !!hero.whatsappCta && !!config.whatsappLink;
  const showPrice = hero.priceDisplay && hero.priceDisplay !== 'hidden';
  const fmtUsd = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`;

  return (
    <section
      id="lp-hero"
      className="relative overflow-hidden bg-gradient-to-br from-brand-bg via-white to-brand-primaryLight px-4 pb-16 pt-8 dark:from-dark-bg dark:via-dark-bgSecondary dark:to-dark-primaryLight sm:px-6 lg:px-8 lg:pt-12"
    >
      <div className="mx-auto grid max-w-6xl gap-y-5 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-x-12">
        {/* LEFT COLUMN WRAPPER
            Mobile: `contents` passes children through to parent grid for natural order.
            Desktop: flex-col justify-center vertically balances content against the
            tall hero image. Max-width keeps line length readable (~56ch). */}
        <div className="contents lg:flex lg:max-w-xl lg:flex-col lg:justify-center lg:gap-5">
          {/* EYEBROW — desktop only, anchors the hero with context + credibility */}
          <div className="hidden lg:order-none lg:inline-flex lg:w-fit lg:items-center lg:gap-1.5 lg:rounded-full lg:bg-brand-primary/10 lg:px-3 lg:py-1 lg:text-[11px] lg:font-semibold lg:uppercase lg:tracking-[0.14em] lg:text-brand-primary lg:dark:bg-brand-primary/15">
            <svg aria-hidden="true" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 2a8 8 0 100 16 8 8 0 000-16zm3.707 6.293a1 1 0 00-1.414 0L9 11.586 7.707 10.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4a1 1 0 000-1.414z" clipRule="evenodd" />
            </svg>
            <span>{hero.eyebrow ?? 'Expert-Guided · 7-Day Program'}</span>
          </div>

          {/* 1. HEADLINE */}
          <h1 className="order-1 font-serif text-3xl font-semibold leading-[1.1] tracking-tight text-brand-text dark:text-dark-text sm:text-4xl lg:order-none lg:text-[44px]">
            {hero.h1}
          </h1>

          {/* 2. SUBHEAD */}
          <p className="order-2 text-base leading-relaxed text-gray-600 dark:text-gray-400 sm:text-lg lg:order-none">
            {hero.subhead}
          </p>

          {/* PRICE BADGE — value-forward (soft) by default: anchors on the 2-for-1
              + value, NOT a hard price, so the rep frames price on the call.
              'full' shows the struck-through original→offer. Hidden when unset. */}
          {showPrice && (
            <div className="order-2 flex flex-wrap items-center gap-2 lg:order-none">
              {hero.priceDisplay === 'full' ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-brand-primary/10 px-3.5 py-1.5 text-sm font-semibold text-brand-primaryDark dark:bg-brand-primary/20 dark:text-brand-accent">
                  <span className="text-gray-400 line-through">{fmtUsd(config.offer.originalPriceCents)}</span>
                  <span>{fmtUsd(config.offer.offerPriceCents)}</span>
                  {config.offer.promoLine && (
                    <span className="hidden font-medium text-gray-600 dark:text-gray-400 sm:inline">· {config.offer.promoLine}</span>
                  )}
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center rounded-full bg-brand-primary/10 px-3.5 py-1.5 text-sm font-semibold text-brand-primaryDark dark:bg-brand-primary/20 dark:text-brand-accent">
                    2 people, 1 price · limited offer
                  </span>
                  <span className="inline-flex items-center rounded-full bg-brand-secondary/15 px-3 py-1.5 text-sm font-semibold text-brand-text dark:text-dark-text">
                    $1,800+ of value
                  </span>
                </>
              )}
            </div>
          )}

          {/* 5. BULLETS — mobile order-4 (below form); desktop flows after subhead.
              Circular icon badges (not plain checks) give each point visual weight
              and match the rounded-card aesthetic of the form. */}
          <ul className="order-4 space-y-2.5 lg:order-none lg:space-y-2.5 lg:pt-1">
            {hero.bullets.map((b) => (
              <li key={b} className="flex items-start gap-3 text-[15px] text-brand-text dark:text-dark-text lg:text-base">
                <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-brand-primary/12 dark:bg-brand-primary/20">
                  <svg aria-hidden="true" className="h-3 w-3 text-brand-primary" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.42L8 12.59l7.29-7.3a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </span>
                <span className="leading-relaxed">{b}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* RIGHT COLUMN: image + form overlay
            Mobile: order-3 (between subhead and bullets). Desktop: grid col 2.
            For ctaMode === 'whatsapp', the WhatsApp card (QR + register button)
            IS the visual on desktop — no image overlay needed. The image still
            renders compact above the card on mobile. */}
        <div className={isWhatsApp ? 'order-3 lg:order-none lg:flex lg:flex-col lg:justify-center' : 'order-3 lg:order-none lg:relative'}>
          {/* Image — full hero on form mode (acts as background for the absolute
              form card); compact mobile-only banner on whatsapp mode. */}
          <div
            className={
              isWhatsApp
                ? 'relative overflow-hidden rounded-2xl shadow-md lg:hidden'
                : 'relative overflow-hidden rounded-2xl shadow-md lg:h-full lg:min-h-[600px] lg:rounded-3xl lg:shadow-xl lg:ring-1 lg:ring-black/5'
            }
          >
            <img
              src={hero.imageUrl}
              alt={hero.imageAlt}
              loading="eager"
              fetchPriority="high"
              className={
                isWhatsApp
                  ? 'block h-40 w-full object-cover sm:h-52'
                  : prefersReducedMotion
                    ? 'block h-40 w-full object-cover sm:h-52 lg:h-full'
                    : 'block h-40 w-full object-cover sm:h-52 lg:lp-hero-kenburns lg:h-full'
              }
            />
            {trustBar.rating && (
              <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 shadow-md ring-1 ring-black/5 backdrop-blur-sm dark:bg-gray-900/95 lg:left-4 lg:top-4 lg:px-3.5 lg:py-2">
                <div
                  className="flex items-center gap-0.5 text-brand-secondary"
                  role="img"
                  aria-label={trustBar.rating.label}
                >
                  {[0, 1, 2, 3, 4].map((i) => (
                    <svg key={i} aria-hidden="true" width="12" height="12" viewBox="0 0 20 20" fill="currentColor" className="lg:h-[13px] lg:w-[13px]">
                      <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.5L10 14.16l-4.94 2.6.94-5.5-4-3.9 5.53-.8L10 1.5z" />
                    </svg>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-900 dark:text-gray-50 lg:text-sm">
                  <span className="tabular-nums">{trustBar.rating.value}</span>
                  <span className="text-gray-300 dark:text-gray-600" aria-hidden="true">·</span>
                  <span className="font-medium text-gray-600 dark:text-gray-400">
                    <span aria-label="more than six thousand">6,000+</span> completed
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Form / WhatsApp card.
              ctaMode 'form' (US): card is absolute over bottom-right of the image (original behavior).
              ctaMode 'whatsapp' (India): card flows naturally as right-column content — no overlay,
                                          no image gap on desktop. */}
          <div
            className={
              isWhatsApp
                ? 'mt-4 lg:mt-0 lg:w-full lg:rounded-2xl lg:ring-1 lg:ring-black/5'
                : 'mt-4 lg:absolute lg:bottom-5 lg:right-5 lg:mt-0 lg:w-[360px] lg:rounded-2xl lg:ring-1 lg:ring-black/5'
            }
          >
            {isWhatsApp && hero.whatsappCta && config.whatsappLink ? (
              <WhatsAppHeroCta
                cta={hero.whatsappCta}
                link={config.whatsappLink}
                landingPageSlug={config.slug}
              />
            ) : (
              <HeroLeadForm config={config} kwVariant={kwVariant} />
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes lpKenBurns {
          from { transform: scale(1); }
          to { transform: scale(1.06); }
        }
        .lp-hero-kenburns {
          animation: lpKenBurns 18s ease-in-out infinite alternate;
          transform-origin: center;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .lp-hero-kenburns { animation: none !important; }
        }
      `}</style>
    </section>
  );
};

export default LandingHero;
