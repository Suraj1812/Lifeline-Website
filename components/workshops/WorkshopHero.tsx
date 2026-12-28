import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight, ExternalLink, Home } from 'lucide-react';
import WorkshopStatusBadge from './WorkshopStatusBadge';
import type { Workshop, WorkshopStatus } from '@/types/workshop';
import {
  formatWorkshopDateTime,
  getTimezoneLabel,
  getWorkshopEndTime,
} from '@/utils/workshopStatus';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import type { WorkshopCta } from './workshopCta';
import { getPreloadPosterSize, startedWithServerScreen } from '@/services/workshopPreload';
import { lightPhoto } from '@/utils/lightPhoto';
import { workshopTime } from '@/functions/src/shared/workshopText';
import { spanishWhenText, useWorkshopText } from './WorkshopTextContext';

interface Props {
  workshop: Workshop;
  status: WorkshopStatus | null;
  cta: WorkshopCta;
  onRegisterClick: () => void;
  /** A tap on the poster (its "Regístrate" is part of the picture): goes to the form while upcoming. */
  onPosterClick?: () => void;
  /** Anchor for the ghost "See what's inside" button; omitted when there is no body. */
  firstSectionId?: string;
  /** The page server already painted this hero: show it as is, without the fade-in. */
  skipIntro?: boolean;
}

function MetaPill({ children }: { children: ReactNode }) {
  return (
    <li className="rounded-3xl border border-[var(--wk-line)] bg-[var(--wk-surface)] px-[18px] py-[9px] text-[14.5px] font-semibold text-[var(--wk-ink)]">
      {children}
    </li>
  );
}

export default function WorkshopHero({
  workshop,
  status,
  cta,
  onRegisterClick,
  onPosterClick,
  firstSectionId,
  skipIntro = false,
}: Props) {
  const { lang, t } = useWorkshopText();
  const reduce = usePrefersReducedMotion() || skipIntro;
  // Read by the page server, so the poster keeps its space before it loads (no jump on phones).
  const posterSize = getPreloadPosterSize(workshop.id, workshop.thumbnailUrl);
  // On a page the server painted first, its poster is already on screen: the same file, so that it never blinks.
  const poster = startedWithServerScreen() ? workshop.thumbnailUrl : lightPhoto(workshop.thumbnailUrl);
  const tz = getTimezoneLabel();
  const endTime = getWorkshopEndTime(workshop);
  // Spanish pages give times in US Central, like the poster (owner, 6 Nov 2026).
  const endLabel = lang === 'es'
    ? workshopTime(endTime, 'es', 'America/Chicago')
    : new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(endTime);

  const enter = (delay: number) =>
    reduce
      ? { initial: false as const }
      : {
          initial: { opacity: 0, y: 20 },
          animate: { opacity: 1, y: 0 },
          transition: { delay },
        };

  return (
    <header className="wk-hero">
      {/*
        Keeps the site logo legible. Navbar.tsx:203 shows the WHITE logo whenever
        `isOverHero || isDark`, and isOverHero is a global `scrollY < 400`
        (Navbar.tsx:88-90). Every other public page has a dark hero; this one does
        not, so without a dark backdrop the logo is invisible in light mode.
      */}
      <div aria-hidden="true" className="wk-hero-scrim" />

      <div className="wk-wrap relative z-10 pt-24 md:pt-28">
        <nav aria-label={t.breadcrumbAria} className="mb-6 flex items-center gap-2 text-sm text-[var(--wk-ink-soft)]">
          <Link to="/" className="transition-colors hover:text-[var(--wk-ink)]" aria-label={t.homeAria}>
            <Home className="h-4 w-4" />
          </Link>
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
          <Link to="/workshops" className="transition-colors hover:text-[var(--wk-ink)]">
            {t.workshops}
          </Link>
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
          <span className="max-w-[200px] truncate text-[var(--wk-ink)]">{workshop.title}</span>
        </nav>

        <div className="wk-hero-grid">
          {/* Own grid child, not part of the copy column, so it can lead on a single
              column (badge -> poster -> title) while still sitting directly above the
              h1 on two columns. */}
          <div className="wk-hero-badges flex flex-wrap items-center gap-3">
            {workshop.heroBadge?.trim() && (
              <span className="wk-free-badge">{workshop.heroBadge}</span>
            )}
            {status && <WorkshopStatusBadge status={status} />}
          </div>

          <div className="wk-hero-copy flex flex-col min-[900px]:block">
            <motion.h1
              {...enter(0)}
              className="text-[clamp(34px,4.6vw,54px)] leading-[1.1] tracking-[-0.01em]"
            >
              {workshop.title}
            </motion.h1>

            {workshop.shortDescription?.trim() && (
              <motion.p
                {...enter(0.1)}
                className="order-4 mt-6 max-w-[48ch] text-[17.5px] text-[var(--wk-ink-soft)] min-[900px]:mt-5"
              >
                {workshop.shortDescription}
              </motion.p>
            )}

            <ul className="order-2 mt-5 flex list-none flex-wrap gap-3 p-0 min-[900px]:mt-[30px]">
              <MetaPill>
                {lang === 'es' ? spanishWhenText(workshop.scheduledDate) : formatWorkshopDateTime(workshop.scheduledDate)}
                {lang !== 'es' && tz && <span className="font-normal text-[var(--wk-ink-soft)]"> · {tz}</span>}
              </MetaPill>
              <MetaPill>
                {t.minutes(workshop.durationMinutes)}
                <span className="font-normal text-[var(--wk-ink-soft)]">{t.ends(endLabel)}</span>
              </MetaPill>
              {workshop.formatLabel?.trim() && <MetaPill>{workshop.formatLabel}</MetaPill>}
            </ul>

            <div className="order-3 mt-6 flex flex-wrap gap-4 min-[900px]:mt-[34px]">
              {cta?.kind === 'register' && (
                <button
                  type="button"
                  onClick={onRegisterClick}
                  className="inline-block rounded-[26px] bg-[var(--wk-cta)] px-[30px] py-[15px] text-[15px] font-bold text-[var(--wk-cta-ink)] shadow-[0_10px_24px_-10px_rgba(42,138,128,0.55)] transition-colors hover:bg-[var(--wk-cta-hover)]"
                >
                  {cta.label}
                </button>
              )}
              {cta?.kind === 'link' && (
                <a
                  href={cta.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onRegisterClick}
                  className={`inline-flex items-center gap-2 rounded-[26px] px-[30px] py-[15px] text-[15px] font-bold transition-colors ${
                    cta.tone === 'live'
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'border-[1.5px] border-[var(--wk-ink)]/25 text-[var(--wk-ink)] hover:bg-[var(--wk-ink)]/5'
                  }`}
                >
                  {cta.label}
                  <ExternalLink aria-hidden="true" className="h-4 w-4" />
                </a>
              )}

              {firstSectionId && (
                <a
                  href={`#${firstSectionId}`}
                  className="rounded-[26px] border-[1.5px] border-[var(--wk-ink)]/25 px-[26px] py-[13.5px] text-[15px] font-semibold text-[var(--wk-ink)] transition-colors hover:bg-[var(--wk-ink)]/5"
                >
                  {t.seeWhatsInside}
                </a>
              )}
            </div>
          </div>

          {/*
            object-CONTAIN, not cover. The design assumed a photograph, but real
            workshop thumbnails are posters with the title and date baked into the
            image, and a fixed-height cover crop slices the wording off both edges.
            Sizing by natural aspect ratio with a height cap keeps the whole poster
            readable and still looks right for an ordinary photo.
          */}
          <div className="wk-hero-media flex justify-center">
            {workshop.thumbnailUrl ? (
              onPosterClick && cta?.kind === 'register' ? (
                // A second tap target for touch only: hidden from screen readers and the keyboard, which keep
                // the one real Register button below.
                <button
                  type="button"
                  onClick={onPosterClick}
                  aria-hidden="true"
                  tabIndex={-1}
                  className="block w-full max-w-[420px] cursor-pointer rounded-3xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--wk-cta)] min-[900px]:max-w-none"
                >
                  <img
                    src={poster}
                    alt=""
                    width={posterSize?.width}
                    height={posterSize?.height}
                    loading="eager"
                    fetchPriority="high"
                    className="h-auto w-full max-w-[420px] rounded-3xl object-contain shadow-[0_24px_48px_-20px_rgba(32,75,68,0.35)] min-[900px]:max-w-none"
                  />
                </button>
              ) : (
              <img
                src={poster}
                alt=""
                width={posterSize?.width}
                height={posterSize?.height}
                loading="eager"
                fetchPriority="high"
                className="h-auto w-full max-w-[420px] rounded-3xl object-contain shadow-[0_24px_48px_-20px_rgba(32,75,68,0.35)] min-[900px]:max-w-none"
              />
              )
            ) : (
              <div
                aria-hidden="true"
                className="h-[200px] w-full max-w-[420px] rounded-3xl bg-[var(--wk-turquoise-soft)] min-[900px]:h-[420px]"
              />
            )}
          </div>
        </div>

        <div className="wk-hero-rule" />
      </div>
    </header>
  );
}
