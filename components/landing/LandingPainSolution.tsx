/**
 * LandingPainSolution — pain/solution section.
 *
 * Two layouts, chosen via config.painSolution.variant:
 *  - 'split' (default): red pain column | green solution column (original).
 *  - 'numbered': Maharishi-style numbered pain cards (01, 02, …) with the
 *    solution block kept below. DYH uses this.
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
  onCta: () => void;
}

const CheckIcon: React.FC = () => (
  <svg aria-hidden="true" className="mt-1 h-5 w-5 flex-shrink-0 text-brand-primary" viewBox="0 0 20 20" fill="currentColor">
    <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.42L8 12.59l7.29-7.3a1 1 0 011.414 0z" clipRule="evenodd" />
  </svg>
);

export const LandingPainSolution: React.FC<Props> = ({ config, onCta }) => {
  const ps = config.painSolution;
  const isNumbered = ps.variant === 'numbered';

  const SolutionBlock = (
    <div className="rounded-2xl border border-brand-primary/20 bg-brand-primaryLight/30 p-6 dark:border-brand-primary/30 dark:bg-dark-primaryLight">
      <h3 className="font-serif text-xl font-semibold text-brand-primary dark:text-brand-accent">{ps.solutionHeadline}</h3>
      <ul className={`mt-4 ${isNumbered ? 'grid gap-3 sm:grid-cols-3' : 'space-y-3'}`}>
        {ps.solutionPoints.map((p, i) => (
          <li key={i} className="flex items-start gap-2 text-base text-gray-700 dark:text-gray-300">
            <CheckIcon />
            <span>{p.text}</span>
          </li>
        ))}
      </ul>
      {ps.ctaLabel && (
        <button
          type="button"
          onClick={onCta}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-primary px-6 py-3 text-sm font-semibold text-white hover:bg-brand-primaryDark"
        >
          {ps.ctaLabel}
        </button>
      )}
    </div>
  );

  return (
    <section className="bg-brand-primaryLight px-4 py-16 dark:bg-dark-bg sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{ps.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{ps.headline}</h2>
          {ps.subline && <p className="mx-auto mt-3 max-w-2xl text-lg text-gray-600 dark:text-gray-400">{ps.subline}</p>}
        </div>

        {isNumbered ? (
          <>
            {/* Numbered pain cards (01, 02, …) */}
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {ps.painItems.map((p, i) => (
                <div
                  key={i}
                  className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-dark-border dark:bg-dark-card"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1 right-3 font-serif text-5xl font-bold leading-none text-brand-primary/10 dark:text-brand-primary/15"
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <p className="relative pr-8 text-base font-medium leading-snug text-brand-text dark:text-dark-text">{p.text}</p>
                </div>
              ))}
            </div>
            {/* Solution kept below */}
            <div className="mt-10">{SolutionBlock}</div>
          </>
        ) : (
          <div className="mt-12 grid gap-8 md:grid-cols-2">
            <div className="rounded-2xl border border-red-100 bg-red-50/50 p-6 dark:border-red-900/30 dark:bg-red-900/10">
              <h3 className="font-serif text-xl font-semibold text-red-700 dark:text-red-300">The Pain</h3>
              <ul className="mt-4 space-y-3">
                {ps.painItems.map((p, i) => (
                  <li key={i} className="flex items-start gap-2 text-base text-gray-700 dark:text-gray-300">
                    <span aria-hidden="true" className="mt-1 inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-red-400" />
                    <span>{p.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            {SolutionBlock}
          </div>
        )}
      </div>
    </section>
  );
};

export default LandingPainSolution;
