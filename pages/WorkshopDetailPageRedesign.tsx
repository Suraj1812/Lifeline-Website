import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Share2 } from 'lucide-react';
import SEOHead from '@/components/seo/SEOHead';
import WorkshopHero from '@/components/workshops/WorkshopHero';
import WorkshopHostBlock from '@/components/workshops/WorkshopHostBlock';
import WorkshopRegisterBand from '@/components/workshops/WorkshopRegisterBand';
import WorkshopStickyCta from '@/components/workshops/WorkshopStickyCta';
import { resolveWorkshopCta, WK_REGISTER_ID } from '@/components/workshops/workshopCta';
import {
  WorkshopSectionRenderer,
  WorkshopSectionShell,
  deriveFallbackSections,
} from '@/components/workshops/sections';
import { bandTint, tintVar } from '@/components/workshops/sections/accents';
import { WK_REGISTER_REQUEST_EVENT } from '@/components/workshops/sections/WkCustomSection';
import { useWorkshopById } from '@/hooks/useWorkshops';
import {
  buildMetaDescription,
  computeWorkshopStatus,
} from '@/utils/workshopStatus';
import {
  hasAuthoredWorkshopSections,
  visibleWorkshopSections,
} from '@/types/workshopSection';
import type { WorkshopStatus } from '@/types/workshop';
import { trackWorkshopRegisterClicked } from '@/services/analytics';
import { getWorkshopPreload, markServerFirstScreenDone } from '@/services/workshopPreload';
import { WorkshopTextProvider } from '@/components/workshops/WorkshopTextContext';
import { WORKSHOP_TEXT, toWorkshopLanguage } from '@/functions/src/shared/workshopText';
import '@/styles/workshopLanding.css';

/**
 * The uploaded design above the form is a lazy iframe that grows (480 px → several thousand) as
 * the scroll passes it. That pushed the form down mid-scroll, so "Register for the workshop" could
 * stop in the middle of the design (seen in Clarity and in tests, 3 Nov 2026). For a few seconds,
 * if the form's position on the page moves, scroll to it again. Any touch, wheel or key press by the
 * visitor ends this at once, so it never fights them.
 */
function keepInViewWhileLayoutSettles(el: HTMLElement, durationMs = 3000) {
  const docTop = () => el.getBoundingClientRect().top + window.scrollY;
  let last = docTop();
  let frame = 0;
  const start = performance.now();
  const stop = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('wheel', stop);
    window.removeEventListener('touchstart', stop);
    window.removeEventListener('keydown', stop);
  };
  const tick = () => {
    const now = docTop();
    if (Math.abs(now - last) > 4) {
      last = now;
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    if (performance.now() - start < durationMs) frame = requestAnimationFrame(tick);
    else stop();
  };
  window.addEventListener('wheel', stop, { passive: true });
  window.addEventListener('touchstart', stop, { passive: true });
  window.addEventListener('keydown', stop);
  frame = requestAnimationFrame(tick);
}

export default function WorkshopDetailPageRedesign() {
  const { workshopId } = useParams<{ workshopId: string }>();
  const { workshop, loading, error, sectionsPending } = useWorkshopById(workshopId);
  const [now, setNow] = useState(() => new Date());
  const [shareSuccess, setShareSuccess] = useState(false);
  const [regCount, setRegCount] = useState<number | null>(null);
  const registerHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const handleRegistered = useCallback(() => {
    setRegCount((prev) => (prev ?? workshop?.registeredCount ?? 0) + 1);
  }, [workshop?.registeredCount]);

  // 30s status recomputation — unchanged from the legacy page.
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const status: WorkshopStatus | null = workshop ? computeWorkshopStatus(workshop, now) : null;
  const lang = toWorkshopLanguage(workshop?.language);
  const t = WORKSHOP_TEXT[lang];
  const cta = useMemo(
    () => (workshop ? resolveWorkshopCta(workshop, status, t) : null),
    [workshop, status, t]
  );

  /**
   * Scroll to the register band and move focus to its heading.
   *
   * A JS handler rather than an `href="#…"`, so reduced motion is honoured and the
   * behaviour is deterministic alongside Root.tsx's ScrollToTop. Focus lands on the
   * heading, never an input — an input would open the mobile keyboard mid-scroll.
   */
  const scrollToRegister = useCallback(
    (from: 'hero' | 'sticky' | 'section' | 'poster') => {
    if (workshop) {
      trackWorkshopRegisterClicked(workshop.id, workshop.title, from);
    }
    const el = document.getElementById(WK_REGISTER_ID);
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    keepInViewWhileLayoutSettles(el);
    window.setTimeout(
      () => registerHeadingRef.current?.focus({ preventScroll: true }),
      reduce ? 0 : 500
    );
    },
    [workshop]
  );

  // The real page (or not-found) is on screen: the page server's hero copy is done for this page load.
  useLayoutEffect(() => {
    if (!loading) markServerFirstScreenDone();
  }, [loading]);

  // A Register tap on the page server's hero copy, made before the page code arrived, leaves
  // #wk-register in the address. Go to the form once; this is not counted as a register click.
  const didArrivalScroll = useRef(false);
  useEffect(() => {
    if (!workshop || didArrivalScroll.current || window.location.hash !== `#${WK_REGISTER_ID}`) return;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(WK_REGISTER_ID);
      if (!el) return;
      didArrivalScroll.current = true;
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
      keepInViewWhileLayoutSettles(el);
    });
    return () => cancelAnimationFrame(frame);
  }, [workshop]);

  const onHeroRegister = useCallback(() => scrollToRegister('hero'), [scrollToRegister]);
  const onPosterRegister = useCallback(() => scrollToRegister('poster'), [scrollToRegister]);
  const onStickyRegister = useCallback(() => scrollToRegister('sticky'), [scrollToRegister]);

  // Uploaded HTML (a `custom` section) runs in a sandboxed frame and cannot touch this
  // page, so a button marked data-lifeline-action="register" asks via an event instead.
  // The upload never submits data itself — the real form below does the write.
  useEffect(() => {
    const onRequest = () => scrollToRegister('section');
    window.addEventListener(WK_REGISTER_REQUEST_EVENT, onRequest);
    return () => window.removeEventListener(WK_REGISTER_REQUEST_EVENT, onRequest);
  }, [scrollToRegister]);

  const trackDetailCtaClick = useCallback(() => {
    if (workshop) trackWorkshopRegisterClicked(workshop.id, workshop.title, 'detail');
  }, [workshop]);

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: workshop?.title, url });
      } catch {
        /* user cancelled */
      }
    } else {
      await navigator.clipboard.writeText(url);
      setShareSuccess(true);
      setTimeout(() => setShareSuccess(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="wk-page min-h-screen">
        <div className="wk-hero">
          <div aria-hidden="true" className="wk-hero-scrim" />
          <div className="wk-wrap relative z-10 pt-24 md:pt-28">
            <div className="wk-hero-grid">
              {/* Solid surface colour plus a separate opacity: Tailwind can't apply `/70` to a
                  var() colour, so `bg-[var(--wk-surface)]/70` drew nothing and the page looked blank. */}
              <div className="animate-pulse">
                <div className="h-9 w-40 rounded-lg bg-[var(--wk-surface)] opacity-70" />
                <div className="mt-5 h-12 w-full max-w-[420px] rounded-lg bg-[var(--wk-surface)] opacity-70" />
                <div className="mt-4 h-5 w-full max-w-[320px] rounded bg-[var(--wk-surface)] opacity-60" />
                <div className="mt-8 flex gap-3">
                  <div className="h-10 w-44 rounded-3xl bg-[var(--wk-surface)] opacity-70" />
                  <div className="h-10 w-32 rounded-3xl bg-[var(--wk-surface)] opacity-60" />
                </div>
              </div>
              {/* animate-pulse drives this box's own opacity, so it carries no opacity class. */}
              <div className="h-[280px] w-full max-w-[420px] animate-pulse rounded-3xl bg-[var(--wk-surface)] min-[900px]:h-[420px]" />
            </div>
          </div>
        </div>
        <span className="sr-only" role="status">
          Loading workshop
        </span>
      </div>
    );
  }

  // Error / 404 — deliberately OUTSIDE .wk-page, so it keeps the site's own tokens
  // and matches every other not-found screen rather than the workshop palette.
  // Spanish and English: a wrong ad link sent Spanish-speaking visitors here (27–30 Oct 2026).
  if (error || !workshop) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-brand-bg px-4 text-center dark:bg-dark-bg">
        <h1 className="mb-3 text-2xl font-bold text-brand-text dark:text-dark-text">
          {error ? 'Algo salió mal · Something went wrong' : 'Taller no encontrado · Workshop not found'}
        </h1>
        {error ? (
          <p className="mb-6 text-brand-textLight dark:text-dark-textLight">{error}</p>
        ) : (
          <div className="mb-6 max-w-md space-y-1 text-brand-textLight dark:text-dark-textLight">
            <p lang="es">Este enlace no lleva a ningún taller. Mira los próximos talleres aquí.</p>
            <p>This link doesn't lead to a workshop. See the upcoming workshops here.</p>
          </div>
        )}
        <Link
          to="/workshops"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-primaryDark"
        >
          <ArrowLeft className="h-4 w-4" />
          Ver próximos talleres · See upcoming workshops
        </Link>
      </div>
    );
  }

  /**
   * "Authored" is decided from the RAW array, not from the visible subset. An admin
   * who hides every section has still authored this page, and must get an empty band
   * — not a silently resurrected description.
   */
  const authored = hasAuthoredWorkshopSections(workshop.sections);
  // While the real sections are still on their way (too big for the page's HTML), show none rather than
  // the stand-in "About this workshop" that would then be swapped out.
  const sections = sectionsPending
    ? []
    : authored
      ? visibleWorkshopSections(workshop.sections)
      : deriveFallbackSections(workshop);

  const displayRegCount = regCount ?? workshop.registeredCount;

  return (
    <WorkshopTextProvider language={workshop.language}>
    <div className="wk-page min-h-screen" lang={lang === 'es' ? 'es' : undefined}>
      <SEOHead
        title={`${workshop.title} | Workshops | Lifeline Wellness Institute`}
        description={buildMetaDescription(workshop.shortDescription || workshop.description)}
        image={workshop.thumbnailUrl}
        pathname={`/workshops/${workshop.id}`}
      />

      <WorkshopHero
        workshop={workshop}
        status={status}
        cta={cta}
        onRegisterClick={cta?.kind === 'link' ? trackDetailCtaClick : onHeroRegister}
        firstSectionId={sections.length > 0 ? `wk-section-${sections[0].id}` : undefined}
        skipIntro={getWorkshopPreload(workshop.id) !== null}
        onPosterClick={onPosterRegister}
      />

      {/* Right under the hero (owner, 6 Nov 2026): scrollers meet the form after one screen. */}
      <WorkshopRegisterBand
        ref={registerHeadingRef}
        workshop={workshop}
        status={status}
        cta={cta}
        displayRegCount={displayRegCount}
        onRegistered={handleRegistered}
        onCtaClick={trackDetailCtaClick}
      />

      {sections.map((section, i) => (
        <WorkshopSectionShell
          key={section.id}
          section={section}
          workshopId={workshop.id}
          index={i}
          tint={section.type === 'richText' ? section.tint : undefined}
          fullBleed={section.type === 'custom'}
        >
          <WorkshopSectionRenderer section={section} />
        </WorkshopSectionShell>
      ))}

      {/* Host and tag bands continue the section rotation, so neither can end up the
          same colour as the band it sits against. */}
      <WorkshopHostBlock workshop={workshop} tint={bandTint(sections.length)} />

      <section className="wk-section" style={{ backgroundColor: tintVar(bandTint(sections.length + 1)) }}>
        <div className="wk-wrap flex flex-col items-center gap-6 text-center">
          {workshop.tags.length > 0 && (
            <ul className="flex list-none flex-wrap justify-center gap-2 p-0">
              {workshop.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-full border border-[var(--wk-line)] bg-[var(--wk-surface)] px-3 py-1.5 text-sm text-[var(--wk-ink-soft)]"
                >
                  {tag}
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--wk-line)] px-4 py-2.5 text-sm font-medium text-[var(--wk-ink-soft)] transition-colors hover:bg-[var(--wk-surface)]"
            >
              <Share2 aria-hidden="true" className="h-4 w-4" />
              {shareSuccess ? t.linkCopied : t.share}
            </button>

            <Link
              to="/workshops"
              className="inline-flex items-center gap-2 text-sm text-[var(--wk-ink-soft)] transition-colors hover:text-[var(--wk-ink)]"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              {t.allWorkshops}
            </Link>
          </div>
        </div>
      </section>

      <WorkshopStickyCta
        workshop={workshop}
        cta={cta}
        onRegisterClick={cta?.kind === 'link' ? trackDetailCtaClick : onStickyRegister}
      />
    </div>
    </WorkshopTextProvider>
  );
}
