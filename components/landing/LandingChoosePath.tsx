/**
 * LandingChoosePath — 3 goal cards (Weight Loss / Gut / Lifestyle).
 * Clicking a path scrolls to hero + opens the lead form modal.
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
  onChoose: (pathId: string) => void;
}

export const LandingChoosePath: React.FC<Props> = ({ config, onChoose }) => {
  const sec = config.choosePath;
  return (
    <section className="bg-brand-primaryLight px-4 py-16 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{sec.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{sec.headline}</h2>
        </div>
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {sec.paths.map((p) => (
            <div key={p.id} className="flex flex-col rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-100 dark:bg-dark-card dark:ring-gray-800">
              <h3 className="font-serif text-xl font-semibold text-brand-text dark:text-dark-text">{p.title}</h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{p.description}</p>
              <ul className="mt-4 flex-1 space-y-2">
                {p.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <svg aria-hidden="true" className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-primary" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.42L8 12.59l7.29-7.3a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onChoose(p.id)}
                className="mt-6 inline-flex items-center justify-center rounded-full border-2 border-brand-primary px-5 py-2.5 text-sm font-semibold text-brand-primary transition hover:bg-brand-primary hover:text-white"
              >
                {p.ctaLabel}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default LandingChoosePath;
