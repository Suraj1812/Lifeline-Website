/**
 * LandingConsultCta — "Not sure where to start?" soft-entry section.
 * Image + headline + body + button → opens/scrolls to the lead form (call-close).
 * Renders only when config.consultCta is set.
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
  onCta: () => void;
}

export const LandingConsultCta: React.FC<Props> = ({ config, onCta }) => {
  const c = config.consultCta;
  if (!c) return null;

  return (
    <section className="bg-white px-4 py-16 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-5xl items-center overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm dark:border-dark-border dark:bg-dark-card md:grid-cols-2">
        <img
          src={c.imageUrl}
          alt={c.imageAlt}
          loading="lazy"
          className="h-56 w-full object-cover md:h-full"
        />
        <div className="p-8 sm:p-10">
          {c.eyebrow && <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{c.eyebrow}</p>}
          <h2 className="mt-2 font-serif text-2xl font-semibold text-brand-text dark:text-dark-text sm:text-3xl">{c.headline}</h2>
          <p className="mt-3 text-base leading-relaxed text-gray-600 dark:text-gray-400">{c.body}</p>
          <button
            type="button"
            onClick={onCta}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-brand-primary px-7 py-3.5 text-base font-semibold text-white transition hover:bg-brand-primaryDark"
          >
            {c.ctaLabel}
          </button>
        </div>
      </div>
    </section>
  );
};

export default LandingConsultCta;
