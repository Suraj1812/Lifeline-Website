import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import PromoCodeChip from '@/components/promos/PromoCodeChip';
import { usePromoTicker } from '@/hooks/usePromoTicker';
import { useAuth } from '@/contexts/AuthContext';
import { bufferEvent } from '@/services/journeyEventBuffer';
import { trackNavigationClick } from '@/services/analytics';
import { formatDateKey } from '@/utils/localDateWindow';
import { tickerCopies } from '@/utils/promoTickerRules';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { phaseName, useAutoSale } from '@/hooks/useAutoSale';
import type { AutoSalePhase } from '@/utils/autoSale';
import { blackFridayLine } from '@/utils/blackFridayBar';

/**
 * The scrolling sale strip above the navbar on main-site pages (Thanksgiving sale, plan F4).
 * Text, code, link and dates come from `promoTicker` in the site settings (hooks/usePromoTicker.ts).
 * While it shows, it sets `--promo-ticker-h` on <html>; the navbar and page content move down by it.
 *
 * During a Black Friday / Cyber Monday phase (hooks/useAutoSale.ts) the static Black Friday bar
 * shows instead, and the THANKS10 strip is not rendered at all.
 */

const CODE_TOKEN = '{code}';
const SPEED_DESKTOP = 45; // px per second
const SPEED_PHONE = 40;
const NOT_A_LINK_ON = new Set(['/store', '/checkout']);
// A real line is far wider than this; narrower means the styles were not applied yet.
const MIN_COPY_WIDTH = 150;
const MAX_MEASURE_RETRIES = 60; // frames, about one second

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    let mq: MediaQueryList;
    try {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    } catch {
      return;
    }
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function Segment({ text, code }: { text: string; code: string }) {
  const parts = text.split(CODE_TOKEN);
  return (
    <span>
      {parts.map((part, i) => (
        <React.Fragment key={i}>
          {part}
          {i < parts.length - 1 && <PromoCodeChip code={code} />}
        </React.Fragment>
      ))}
    </span>
  );
}

function Dot() {
  return <span aria-hidden="true" className="promo-ticker-dot" />;
}

function ThanksgivingTicker() {
  const { isActive, isPreview, code, link, segments, endsOn, percentOff, localDate } = usePromoTicker();
  const isVisible = isActive && !!code;
  const { user } = useAuth();
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const isWide = useMediaQuery('(min-width: 768px)');
  const [paused, setPaused] = useState(false);
  const [reps, setReps] = useState(1);
  const [duration, setDuration] = useState<number | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);

  // No lines in settings, or reduced motion: one still line built from the code and end date.
  // Phones get the short form so the end date always fits.
  const endsShort = formatDateKey(endsOn, 'short');
  const fallbackSegments = [
    isWide ? `${percentOff}% off the store` : `${percentOff}% off`,
    `Code ${CODE_TOKEN}`,
    endsShort ? `Ends ${endsShort}` : '',
  ].filter(Boolean);
  const isStatic = reduced || segments.length === 0;
  const shown = isStatic ? fallbackSegments : segments;
  const contentKey = `${localDate}|${code}|${shown.join('|')}`;
  const spokenText = shown.map(s => s.split(CODE_TOKEN).join(code)).join('. ');

  // Tell the page how tall the strip is while it shows; 0px again once it is gone. (Writes a CSS
  // variable only, never React state, so it cannot start a render loop.)
  useLayoutEffect(() => {
    const el = stripRef.current;
    if (!isVisible || !el) return;
    const root = document.documentElement;
    const apply = () => root.style.setProperty('--promo-ticker-h', `${el.offsetHeight}px`);
    apply();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.style.removeProperty('--promo-ticker-h');
    };
  }, [isVisible]);

  // Enough copies to fill the width, and a duration that keeps the speed steady at any width.
  // The width to fill is the strip's (fixed to the window edges), never something that grows with
  // the copies. One copy's width is the group's width divided by the copies it holds, so adding
  // copies does not change the answer: each width change sets state at most once.
  useEffect(() => {
    const strip = stripRef.current;
    if (!isVisible || isStatic || !strip) return;
    let frame = 0;
    let retries = 0;
    let last = { available: 0, copyWidth: 0 };
    const measure = () => {
      frame = 0;
      const group = groupRef.current;
      if (!group) return;
      const available = strip.clientWidth || window.innerWidth;
      const copyWidth = group.getBoundingClientRect().width / (Number(group.dataset.copies) || 1);
      if (!available || !copyWidth) return;
      // Narrower than any real line: the page's styles are not ready yet, so look again next frame.
      if (copyWidth < MIN_COPY_WIDTH && retries < MAX_MEASURE_RETRIES) {
        retries += 1;
        schedule();
        return;
      }
      if (available === last.available && Math.abs(copyWidth - last.copyWidth) < 1) return;
      last = { available, copyWidth };
      const copies = tickerCopies(available, copyWidth);
      const speed = window.innerWidth >= 768 ? SPEED_DESKTOP : SPEED_PHONE;
      setReps(copies);
      setDuration((copies * copyWidth) / speed);
    };
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(measure);
    }
    schedule();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    observer?.observe(strip);
    if (groupRef.current) observer?.observe(groupRef.current);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [isVisible, isStatic, contentKey]);

  if (!isVisible) return null;

  const onClick = () => {
    try {
      bufferEvent('cta_clicked', { metadata: { cta: 'promo_ticker', placement: 'promo_ticker', destination: link, code } });
      trackNavigationClick('promo_ticker', link, 'direct', !!user);
    } catch {
      // Tracking never blocks the link.
    }
  };

  const copies = isStatic ? 1 : reps;
  const sequence = (group: number) =>
    Array.from({ length: copies }, (_, rep) =>
      shown.map((text, i) => (
        <React.Fragment key={`${group}-${rep}-${i}`}>
          <Segment text={text} code={code} />
          {(!isStatic || i < shown.length - 1) && <Dot />}
        </React.Fragment>
      )),
    );

  const track = isStatic ? (
    <div className="promo-ticker-static">{sequence(0)}</div>
  ) : (
    <div
      className={`promo-ticker-track${duration ? ' promo-ticker-run' : ''}`}
      style={duration ? { animationDuration: `${duration}s` } : undefined}
    >
      <div ref={groupRef} data-copies={copies} className="promo-ticker-group">{sequence(0)}</div>
      <div className="promo-ticker-group">{sequence(1)}</div>
    </div>
  );

  const body = (
    <>
      <span className="promo-ticker-sr">{spokenText}</span>
      <div key={contentKey} aria-hidden="true" className="promo-ticker-viewport">
        {track}
      </div>
    </>
  );

  const isLink = !NOT_A_LINK_ON.has(pathname.replace(/\/+$/, '') || '/');

  return (
    <div
      ref={stripRef}
      role="region"
      aria-label="Store sale"
      data-paused={paused ? 'true' : 'false'}
      className="promo-ticker"
    >
      {/* Opened with a ?sale_preview link: say so, so a preview is never mistaken for the live sale. */}
      {isPreview && <span className="promo-ticker-preview">Preview</span>}
      {isLink ? (
        <Link to={link} onClick={onClick} className="promo-ticker-link">
          {body}
        </Link>
      ) : (
        <div className="promo-ticker-link">{body}</div>
      )}
      {!isStatic && (
        <button
          type="button"
          onClick={() => setPaused(p => !p)}
          aria-pressed={paused}
          aria-label="Pause the sale banner"
          className="promo-ticker-pause"
        >
          {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}

const pathKey = (path: string): string => path.replace(/\/+$/, '') || '/';

interface BlackFridayBarProps {
  phase: AutoSalePhase;
  localDate: string;
  isPreview: boolean;
  msUntilEnd: number | null;
}

/**
 * The static Black Friday / Cyber Monday bar: black, a lime pill, one offer line and a lime
 * underlined link. Nothing moves, so reduced motion needs no special case. It re-renders each
 * minute with useAutoSale, which keeps the 30 Nov countdown current.
 */
function BlackFridayBar({ phase, localDate, isPreview, msUntilEnd }: BlackFridayBarProps) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const barRef = useRef<HTMLDivElement>(null);

  // Same contract as the THANKS10 strip: the page moves down by the bar's height (two lines on
  // phones), and back to 0px once the bar is gone.
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const root = document.documentElement;
    const apply = () => root.style.setProperty('--promo-ticker-h', `${el.offsetHeight}px`);
    apply();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.style.removeProperty('--promo-ticker-h');
    };
  }, []);

  const onClick = () => {
    try {
      bufferEvent('cta_clicked', { metadata: { cta: 'black_friday_bar', placement: 'promo_ticker', destination: phase.link, phase: phase.id } });
      trackNavigationClick('black_friday_bar', phase.link, 'direct', !!user);
    } catch {
      // Tracking never blocks the link.
    }
  };

  // On the page the link points to, the label stays as plain text (as the THANKS10 strip does on /store).
  const isHere = pathKey(pathname) === pathKey(phase.link);

  return (
    <div ref={barRef} role="region" aria-label={`${phaseName(phase)} sale`} className="bf-bar">
      <p className="bf-bar-offer">
        {/* Opened with a ?sale_preview link: say so, so a preview is never mistaken for the live sale. */}
        {isPreview && <span className="bf-bar-preview">Preview</span>}
        <span className="bf-bar-pill">{phase.pill}</span>
        <span>{blackFridayLine(phase, localDate, msUntilEnd)}</span>
      </p>
      {isHere ? (
        <span className="bf-bar-link">{phase.linkLabel}</span>
      ) : (
        <Link to={phase.link} onClick={onClick} className="bf-bar-link">
          {phase.linkLabel}
        </Link>
      )}
    </div>
  );
}

/** The Black Friday bar while a phase is active; otherwise the THANKS10 strip, exactly as before. */
export default function PromoTicker() {
  const { phase, localDate, isPreview, msUntilEnd } = useAutoSale();
  if (phase) {
    return <BlackFridayBar phase={phase} localDate={localDate} isPreview={isPreview} msUntilEnd={msUntilEnd} />;
  }
  return <ThanksgivingTicker />;
}
