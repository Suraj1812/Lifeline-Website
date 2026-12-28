/**
 * LandingFinalCTA — closing "your body is asking for this reset" band.
 * Scrolls to hero / opens lead form.
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
  onClaim: () => void;
}

export const LandingFinalCTA: React.FC<Props> = ({ config, onClaim }) => {
  const sec = config.finalCta;
  return (
    <section className="bg-gradient-to-br from-brand-text to-brand-primaryDark px-4 py-20 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-medium uppercase tracking-widest text-brand-secondary">{sec.eyebrow}</p>
        <h2 className="mt-3 font-serif text-4xl font-semibold sm:text-5xl">{sec.headline}</h2>
        {sec.subline && <p className="mx-auto mt-4 max-w-2xl text-lg text-white/85">{sec.subline}</p>}
        <button
          type="button"
          onClick={onClaim}
          className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-brand-secondary px-8 py-4 text-lg font-bold text-brand-text shadow-lg transition hover:bg-brand-secondary/90"
        >
          {sec.ctaLabel}
          <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10.293 4.293a1 1 0 011.414 0l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414-1.414L13.586 11H3a1 1 0 110-2h10.586l-3.293-3.293a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </section>
  );
};

export default LandingFinalCTA;
