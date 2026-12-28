/**
 * LandingAbout — "About Lifeline" credibility section.
 *
 * Copy + stat strip on the left, a small gallery of real facility/team photos on
 * the right (builds trust before the cohort/close). Renders only when
 * config.about is set (DYH-only). Images are lazy-loaded below the fold.
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
}

export const LandingAbout: React.FC<Props> = ({ config }) => {
  const about = config.about;
  if (!about) return null;

  return (
    <section className="bg-white px-4 py-16 dark:bg-dark-bg sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-14">
        {/* Copy + stats */}
        <div>
          {about.eyebrow && (
            <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{about.eyebrow}</p>
          )}
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">
            {about.headline}
          </h2>
          <div className="mt-4 space-y-3">
            {about.body.map((p, i) => (
              <p key={i} className="text-base leading-relaxed text-gray-600 dark:text-gray-400">{p}</p>
            ))}
          </div>

          {about.stats && about.stats.length > 0 && (
            <dl className="mt-8 grid grid-cols-3 gap-4">
              {about.stats.map((s, i) => (
                <div key={i} className="rounded-2xl bg-brand-primaryLight px-3 py-4 text-center dark:bg-dark-bgSecondary">
                  <dt className="font-serif text-2xl font-bold text-brand-primaryDark dark:text-brand-accent sm:text-3xl">{s.value}</dt>
                  <dd className="mt-1 text-xs font-medium uppercase tracking-wide text-gray-600 dark:text-gray-400">{s.label}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* Facility / team gallery */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {about.images.slice(0, 4).map((img, i) => (
            <figure
              key={i}
              className={`overflow-hidden rounded-2xl shadow-sm ring-1 ring-black/5 ${i === 0 ? 'col-span-2' : ''}`}
            >
              <img
                src={img.url}
                alt={img.alt}
                loading="lazy"
                decoding="async"
                className={`w-full object-cover ${i === 0 ? 'aspect-[16/9]' : 'aspect-square'}`}
              />
              {img.caption && (
                <figcaption className="bg-brand-primaryLight px-3 py-1.5 text-center text-xs text-gray-600 dark:bg-dark-bgSecondary dark:text-gray-400">
                  {img.caption}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
};

export default LandingAbout;
