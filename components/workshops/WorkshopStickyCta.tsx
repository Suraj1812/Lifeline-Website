import { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { Workshop } from '@/types/workshop';
import { formatWorkshopDateTime } from '@/utils/workshopStatus';
import { WK_REGISTER_ID, type WorkshopCta } from './workshopCta';
import { spanishWhenText, useWorkshopText } from './WorkshopTextContext';

interface Props {
  workshop: Workshop;
  cta: WorkshopCta;
  onRegisterClick: () => void;
}

/**
 * Sticky bar that keeps the CTA reachable once the hero scrolls away.
 *
 * The redesign moves the registration form from just under the hero (where the
 * legacy page put it, WorkshopDetailPage.tsx:161-190) to the bottom of a seven-band
 * page. This is what stops that from costing registrations.
 *
 * Shows once the hero is out of view; hides again when the register band is on
 * screen — a CTA pointing at something the user is already looking at is a confusing
 * affordance, not a helpful one.
 */
export default function WorkshopStickyCta({ workshop, cta, onRegisterClick }: Props) {
  const { lang, t } = useWorkshopText();
  const [visible, setVisible] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!cta || typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

    const hero = document.querySelector('.wk-hero');
    const register = document.getElementById(WK_REGISTER_ID);
    let heroOut = false;
    let registerIn = false;

    const sync = () => setVisible(heroOut && !registerIn);

    const observers: IntersectionObserver[] = [];
    if (hero) {
      const o = new IntersectionObserver(
        ([e]) => {
          heroOut = !e.isIntersecting;
          sync();
        },
        { threshold: 0 }
      );
      o.observe(hero);
      observers.push(o);
    }
    if (register) {
      const o = new IntersectionObserver(
        ([e]) => {
          registerIn = e.isIntersecting;
          sync();
        },
        { threshold: 0 }
      );
      o.observe(register);
      observers.push(o);
    }

    return () => observers.forEach((o) => o.disconnect());
  }, [cta]);

  // Reserve space so the bar never covers the last band or the footer's first row.
  useEffect(() => {
    if (!visible) return;
    const height = barRef.current?.offsetHeight ?? 0;
    const previous = document.body.style.paddingBottom;
    document.body.style.paddingBottom = `${height}px`;
    return () => {
      document.body.style.paddingBottom = previous;
    };
  }, [visible]);

  if (!cta || !visible) return null;

  return (
    <div
      ref={barRef}
      data-testid="wk-sticky-cta"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--wk-line)] bg-[var(--wk-surface)] px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(32,75,68,0.35)]"
      // `safe-area-bottom` is used by the legacy page (WorkshopDetailPage.tsx:295) but
      // is defined in no stylesheet in this repo — a silent no-op. This is the working
      // idiom, matching components/landing/LandingStickyCta.tsx.
      style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
    >
      <div className="wk-wrap flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-[var(--wk-ink)]">{workshop.title}</p>
          <p className="truncate text-[12.5px] text-[var(--wk-ink-soft)]">
            {lang === 'es' ? spanishWhenText(workshop.scheduledDate) : formatWorkshopDateTime(workshop.scheduledDate)}
          </p>
        </div>

        {cta.kind === 'register' ? (
          <button
            type="button"
            onClick={onRegisterClick}
            className="shrink-0 rounded-[24px] bg-[var(--wk-cta)] px-6 py-2.5 text-[14px] font-bold text-[var(--wk-cta-ink)] transition-colors hover:bg-[var(--wk-cta-hover)]"
          >
            {t.stickyRegister}
          </button>
        ) : (
          <a
            href={cta.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onRegisterClick}
            className={`inline-flex shrink-0 items-center gap-2 rounded-[24px] px-6 py-2.5 text-[14px] font-bold transition-colors ${
              cta.tone === 'live'
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-[var(--wk-cta)] text-[var(--wk-cta-ink)] hover:bg-[var(--wk-cta-hover)]'
            }`}
          >
            {cta.label}
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
          </a>
        )}
      </div>
    </div>
  );
}
