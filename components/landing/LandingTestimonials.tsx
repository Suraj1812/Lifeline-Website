/**
 * LandingTestimonials — branches between text and video testimonial grids.
 *
 * Rev 5.1: when `config.testimonials.videoItems` is non-empty AND
 * `useVideoTestimonials !== false`, render the real-video grid. Else fall back
 * to text testimonials (framework reusability for LPs without video yet).
 *
 * Rev 2: Shivani requested real people + real faces. Text path renders
 * brand-primary initials circles (honest signal; no fake face photos).
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';
import InitialsAvatar from './InitialsAvatar';
import LandingVideoTestimonials from './LandingVideoTestimonials';

interface LandingTestimonialsProps {
  config: LandingPageConfig;
  onCta?: () => void;
}

export const LandingTestimonials: React.FC<LandingTestimonialsProps> = ({ config, onCta }) => {
  const sec = config.testimonials;
  const useVideos = sec.useVideoTestimonials !== false && sec.videoItems && sec.videoItems.length > 0;
  if (useVideos) {
    return <LandingVideoTestimonials config={config} slug={config.slug} onCta={onCta} />;
  }
  return (
    <section className="bg-brand-primaryLight px-4 py-16 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{sec.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{sec.headline}</h2>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {sec.items.map((t) => (
            <figure
              key={t.id}
              className="flex flex-col rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-100 dark:bg-dark-card dark:ring-gray-800"
            >
              <div className="flex items-center gap-0.5 text-brand-secondary" role="img" aria-label="Five star rating">
                {[0, 1, 2, 3, 4].map((i) => (
                  <svg key={i} aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.5L10 14.16l-4.94 2.6.94-5.5-4-3.9 5.53-.8L10 1.5z" />
                  </svg>
                ))}
              </div>
              <blockquote className="mt-4 flex-1 font-serif text-lg italic text-brand-text dark:text-dark-text">
                “{t.quote}”
              </blockquote>
              <figcaption className="mt-5 flex items-start gap-3">
                <InitialsAvatar name={t.attribution} size="md" />
                <div className="min-w-0 text-sm text-gray-600 dark:text-gray-400">
                  <span className="block font-semibold text-brand-text dark:text-dark-text">{t.attribution}</span>
                  {t.subAttribution && (
                    <span className="block text-xs text-gray-500">{t.subAttribution}</span>
                  )}
                  {t.result && (
                    <span className="mt-2 inline-block rounded-full bg-brand-primaryLight px-3 py-1 text-xs font-medium text-brand-primary dark:bg-dark-primaryLight">
                      {t.result}
                    </span>
                  )}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
        {onCta && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={onCta}
              className="inline-flex items-center gap-2 rounded-full bg-brand-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-primaryDark"
            >
              Join Them — Start Today
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default LandingTestimonials;
