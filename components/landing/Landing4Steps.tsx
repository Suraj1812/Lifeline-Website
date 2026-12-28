/**
 * Landing4Steps — numbered process steps (Sign up → Kit → Plan → Results).
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Landing4StepsProps {
  config: LandingPageConfig;
  onCta?: () => void;
}

export const Landing4Steps: React.FC<Landing4StepsProps> = ({ config, onCta }) => {
  const sec = config.fourSteps;
  return (
    <section className="bg-white px-4 py-16 dark:bg-dark-bg sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{sec.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{sec.headline}</h2>
        </div>
        <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {sec.steps.map((s) => (
            <li key={s.number} className="flex flex-col items-center rounded-2xl bg-brand-primaryLight/40 p-6 text-center dark:bg-dark-primaryLight">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-primary font-serif text-xl font-bold text-white">
                {s.number}
              </span>
              <h3 className="mt-4 font-serif text-lg font-semibold text-brand-text dark:text-dark-text">{s.title}</h3>
              {s.description && <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{s.description}</p>}
            </li>
          ))}
        </ol>
        {onCta && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={onCta}
              className="inline-flex items-center gap-2 rounded-full bg-brand-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-primaryDark"
            >
              Start Step 1 Today
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default Landing4Steps;
