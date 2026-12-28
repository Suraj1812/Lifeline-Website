/**
 * LandingStickyCta — mobile-only sticky bottom CTA.
 *
 * On long landing pages the hero form scrolls out of view; this persistent bar
 * recovers mid-scroll intent. Appears once the hero (`#lp-hero`) leaves the
 * viewport, calls the shared `scrollToHeroForm()` (via onCta) to bounce back to
 * the form. Hidden on lg+ (the form/CTAs are always in reach on desktop).
 *
 * Right padding leaves room for the Tawk chat bubble (bottom-right on /lp/*).
 */
import React, { useEffect, useState } from 'react';

interface Props {
  /** Scrolls to the hero form (+ logs analytics). Wired in LandingPage. */
  onCta: () => void;
  label?: string;
}

export const LandingStickyCta: React.FC<Props> = ({ onCta, label = 'Get My Free Call' }) => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const hero = typeof document !== 'undefined' ? document.getElementById('lp-hero') : null;
    if (!hero || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setShow(!entry.isIntersecting),
      { threshold: 0 }
    );
    obs.observe(hero);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 lg:hidden ${
        show ? 'translate-y-0' : 'pointer-events-none translate-y-full'
      }`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="border-t border-black/5 bg-white/95 py-3 pl-4 pr-20 shadow-[0_-4px_20px_rgba(0,0,0,0.10)] backdrop-blur-md dark:border-white/10 dark:bg-gray-900/95">
        <button
          type="button"
          onClick={onCta}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-primary px-6 py-3.5 text-base font-semibold text-white shadow-lg transition hover:bg-brand-primaryDark"
        >
          {label}
          <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10.293 4.293a1 1 0 011.414 0l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414-1.414L13.586 11H3a1 1 0 110-2h10.586l-3.293-3.293a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default LandingStickyCta;
