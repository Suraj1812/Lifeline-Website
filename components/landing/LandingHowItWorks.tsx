/**
 * LandingHowItWorks — 6-feature grid.
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface LandingHowItWorksProps {
  config: LandingPageConfig;
  onCta?: () => void;
}

export const LandingHowItWorks: React.FC<LandingHowItWorksProps> = ({ config, onCta }) => {
  const sec = config.howItWorks;
  return (
    <section className="bg-white px-4 py-16 dark:bg-dark-bg sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{sec.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{sec.headline}</h2>
          {sec.subline && <p className="mx-auto mt-3 max-w-2xl text-lg text-gray-600 dark:text-gray-400">{sec.subline}</p>}
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {sec.features.map((f) => (
            <div key={f.title} className="flex flex-col rounded-2xl border border-gray-100 bg-gray-50/40 p-6 dark:border-gray-800 dark:bg-gray-900/40">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary text-white">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z" />
                </svg>
              </div>
              <h3 className="mt-4 font-serif text-lg font-semibold text-brand-text dark:text-dark-text">{f.title}</h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{f.description}</p>
            </div>
          ))}
        </div>
        {onCta && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={onCta}
              className="inline-flex items-center gap-2 rounded-full bg-brand-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-primaryDark"
            >
              Begin Your Reset
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default LandingHowItWorks;
