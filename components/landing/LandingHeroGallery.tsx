/**
 * LandingHeroGallery — the "2A" lead-capture hero (DYH / US).
 *
 * Layout (Maharishi "Complete Gut Detox" reference, in the DYH green/cream brand):
 *   LEFT  = square image GALLERY — one big square image with floating trust
 *           badges + a clickable thumbnail strip below + a caption.
 *   RIGHT = eyebrow + H1 + subhead + star rating + the inline lead form.
 *
 * Lead-first: NO price in the hero (the value-stack mid-page carries price).
 * Reuses HeroLeadForm so validation / honeypot / attribution stay shared with
 * the modal + Welly paths. Keeps `id="lp-hero"` so section CTAs scroll here and
 * the form keeps `#hero-lp-firstName` for focus-on-scroll.
 *
 * Rendered by LandingHero when `config.hero.layout === 'gallery'`.
 */
import React, { useRef, useState } from 'react';
import { Award, MessageCircle, Leaf, Sparkles, ShieldCheck, Check, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import type { LandingPageConfig } from '../../config/landingPages/types';
import HeroLeadForm from './HeroLeadForm';

interface Props {
  config: LandingPageConfig;
  kwVariant: string;
}

// Signature "lifeline" pulse/ECG motif — our ownable brand device.
const PulseLine: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 12" fill="none" aria-hidden="true" className={className}>
    <polyline
      points="0,6 16,6 20,6 24,2 30,10 35,4 40,6 64,6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// Maps config badge `icon` names → lucide line-icons (clean brand look).
const BADGE_ICONS: Record<string, LucideIcon> = {
  Award,
  MessageCircle,
  Leaf,
  Sparkles,
  ShieldCheck,
};

export const LandingHeroGallery: React.FC<Props> = ({ config, kwVariant }) => {
  const { hero, trustBar } = config;
  const gallery = hero.gallery && hero.gallery.length > 0
    ? hero.gallery
    : [{ imageUrl: hero.imageUrl, imageAlt: hero.imageAlt }];
  const badges = hero.badges ?? [];
  const [active, setActive] = useState(0);
  const current = gallery[Math.min(active, gallery.length - 1)];
  const hasMultiple = gallery.length > 1;

  // Cycle through slides with wraparound (arrows + swipe).
  const go = (dir: number) => setActive((a) => (a + dir + gallery.length) % gallery.length);
  const touchStartX = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { touchStartX.current = e.touches[0]?.clientX ?? null; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); // swipe left → next, right → prev
    touchStartX.current = null;
  };

  const rating = trustBar.rating;

  return (
    <section
      id="lp-hero"
      className="relative overflow-hidden bg-gradient-to-br from-brand-primaryLight via-white to-brand-primaryLight/50 px-4 pb-14 pt-6 dark:from-dark-bg dark:via-dark-bgSecondary dark:to-dark-primaryLight sm:px-6 lg:px-8 lg:pb-20 lg:pt-12"
    >
      {/* Mobile DOM order (single col): text → rating → FORM → gallery (form-first
          so it's above the fold for paid traffic). Desktop: `contents` wrapper
          re-groups text+rating+form into the right column; gallery is the left. */}
      <div className="mx-auto grid max-w-6xl gap-y-6 lg:grid-cols-2 lg:items-start lg:gap-x-12">
        {/* TEXT + RATING + FORM — desktop right column (order-2); mobile: dissolved */}
        <div className="contents lg:order-2 lg:flex lg:flex-col lg:gap-4">
          {/* 1. Eyebrow + headline + subhead */}
          <div className="order-1 lg:order-none">
            {hero.eyebrow && (
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-primary dark:bg-brand-primary/15">
                {hero.eyebrow}
              </span>
            )}
            <h1 className="mt-3 font-serif text-3xl font-semibold leading-[1.1] tracking-tight text-brand-text dark:text-dark-text sm:text-4xl lg:text-[46px]">
              {hero.h1}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-gray-600 dark:text-gray-400 sm:text-lg">
              {hero.subhead}
            </p>
          </div>

          {/* 2. Rating (mobile: right under headline) */}
          {rating && (
            <div className="order-2 flex items-center gap-2 lg:order-none">
              <div className="flex items-center gap-0.5 text-brand-secondary" role="img" aria-label={rating.label}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <svg key={i} aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.5L10 14.16l-4.94 2.6.94-5.5-4-3.9 5.53-.8L10 1.5z" />
                  </svg>
                ))}
              </div>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                <span className="font-semibold text-gray-900 dark:text-gray-100 tabular-nums">{rating.value}</span>
                {' · trusted by '}
                <span aria-label="more than six thousand">6,000+</span>
              </span>
            </div>
          )}

          {/* 3. Lead form (mobile: above the fold). min-w-0 lets this grid/flex item
               shrink to the track width — without it, wide intrinsic content inside
               (e.g. the callback step's horizontally-scrolling day tabs) blows the
               column out past the viewport and gets clipped by the hero's overflow-hidden. */}
          <div className="order-3 min-w-0 lg:order-none">
            <HeroLeadForm config={config} kwVariant={kwVariant} />
          </div>
        </div>

        {/* 4. GALLERY — desktop left column (order-1); mobile below the form (order-4) */}
        <div className="order-4 lg:order-1">
          <div
            className="relative aspect-square w-full overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-black/5 dark:bg-gray-900"
            onTouchStart={hasMultiple ? onTouchStart : undefined}
            onTouchEnd={hasMultiple ? onTouchEnd : undefined}
          >
            <img
              src={current.imageUrl}
              alt={current.imageAlt}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              width={1100}
              height={1100}
              className="h-full w-full object-cover"
            />
            {/* In-image infographic: live HTML callouts in brand green. Per-image:
                'stacked' = program-hook checklist (summary); 'pinned' (default) =
                connector-dot labels mapping products/features. */}
            {current.callouts && current.callouts.length > 0 && (
              current.calloutStyle === 'stacked' ? (
                <div className="pointer-events-none absolute left-[5%] top-[6%] flex max-w-[60%] flex-col gap-1.5 sm:gap-2">
                  {current.callouts.map((c) => (
                    <span
                      key={c.label}
                      className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/95 py-1 pl-1 pr-2.5 text-[10px] font-semibold text-brand-text shadow-md ring-1 ring-black/5 backdrop-blur-sm sm:gap-2 sm:pr-3 sm:text-xs"
                    >
                      <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-brand-primary/15">
                        <Check className="h-3 w-3 text-brand-primary" aria-hidden="true" strokeWidth={3} />
                      </span>
                      {c.label}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="pointer-events-none absolute inset-0">
                  {current.callouts.map((c) => (
                    <div
                      key={c.label}
                      className={`absolute flex items-center gap-1.5 ${c.side === 'right' ? 'right-[3%] flex-row-reverse' : 'left-[3%]'}`}
                      style={{ top: c.top ?? '50%' }}
                    >
                      <span className="max-w-[42vw] rounded-xl bg-white/95 px-2 py-1 shadow-md ring-1 ring-black/5 backdrop-blur-sm sm:max-w-[150px] sm:px-2.5 sm:py-1.5">
                        <span className="block text-[10px] font-bold leading-tight text-brand-primaryDark sm:text-[11px]">{c.label}</span>
                        {c.sub && <span className="block text-[9px] leading-tight text-gray-500 sm:text-[10px]">{c.sub}</span>}
                      </span>
                      <span className="h-px w-4 bg-brand-primary/60 sm:w-6" />
                      <span className="h-2 w-2 rounded-full bg-brand-primary ring-2 ring-white" />
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Swipe/tap affordance: prev-next arrows + slide counter (only when >1 image) */}
            {hasMultiple && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() => go(-1)}
                  className="absolute left-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-brand-text shadow-md ring-1 ring-black/5 backdrop-blur-sm transition hover:bg-white"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => go(1)}
                  className="absolute right-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-brand-text shadow-md ring-1 ring-black/5 backdrop-blur-sm transition hover:bg-white"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
                <span className="absolute bottom-2 right-2 z-10 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {active + 1}/{gallery.length}
                </span>
              </>
            )}
          </div>

          {/* Dot indicators — mobile affordance that the gallery is swipeable */}
          {hasMultiple && (
            <div className="mt-3 flex justify-center gap-1.5 lg:hidden" role="tablist" aria-label="Gallery position">
              {gallery.map((g, i) => (
                <button
                  key={`dot-${g.imageUrl}-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={i === active}
                  aria-label={`Go to image ${i + 1}`}
                  onClick={() => setActive(i)}
                  className={`h-2 rounded-full transition-all ${i === active ? 'w-6 bg-brand-primary' : 'w-2 bg-brand-primary/30 hover:bg-brand-primary/50'}`}
                />
              ))}
            </div>
          )}

          {/* Trust badges — strip BELOW the image (off the products) */}
          {badges.length > 0 && (
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:gap-2.5">
              {badges.slice(0, 3).map((b) => {
                const Icon = BADGE_ICONS[b.icon] ?? Leaf;
                return (
                  <span
                    key={b.label}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white py-1 pl-1 pr-3 text-xs font-semibold text-brand-text shadow-sm ring-1 ring-black/5 dark:bg-gray-900 dark:text-dark-text"
                  >
                    <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-brand-primary/15">
                      <Icon className="h-3 w-3 text-brand-primary" aria-hidden="true" strokeWidth={2} />
                    </span>
                    <span className="whitespace-nowrap">{b.label}</span>
                  </span>
                );
              })}
            </div>
          )}

          {/* Thumbnail strip (only when >1 image) */}
          {gallery.length > 1 && (
            <>
              <div className="mt-3 hidden gap-2.5 overflow-x-auto pb-1 sm:gap-3 lg:flex" role="tablist" aria-label="Programme images">
                {gallery.map((g, i) => (
                  <button
                    key={g.imageUrl + i}
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    aria-label={`View image ${i + 1}: ${g.imageAlt}`}
                    onClick={() => setActive(i)}
                    className={`relative aspect-square h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl ring-1 transition sm:h-[72px] sm:w-[72px] ${
                      i === active
                        ? 'ring-2 ring-brand-primary ring-offset-2 ring-offset-brand-bg dark:ring-offset-dark-bg'
                        : 'ring-black/10 hover:ring-brand-primary/50'
                    }`}
                  >
                    <img src={g.imageUrl} alt="" aria-hidden="true" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
              {hero.galleryCaption && (
                <p className="mt-2 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                  <PulseLine className="h-3 w-12 flex-shrink-0 text-brand-primary" />
                  {hero.galleryCaption}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export default LandingHeroGallery;
