/**
 * LandingCareTeam — "your care team" expert cards (photo + name + title + bio).
 * Renders only when config.careTeam is set (kept unset until real content lands,
 * so no placeholder people ever ship).
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
}

export const LandingCareTeam: React.FC<Props> = ({ config }) => {
  const ct = config.careTeam;
  if (!ct || ct.members.length === 0) return null;

  // Adapt the grid to the member count so 3 cards center nicely instead of
  // sitting left-aligned in a 4-up grid with an empty cell.
  const count = ct.members.length;
  const gridCols = count >= 4 ? 'lg:grid-cols-4' : count === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2';
  const gridMaxW = count >= 4 ? '' : count === 3 ? 'max-w-4xl' : 'max-w-2xl';

  return (
    <section className="bg-brand-primaryLight px-4 py-16 dark:bg-dark-bg sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          {ct.eyebrow && <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{ct.eyebrow}</p>}
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{ct.headline}</h2>
          {ct.subline && <p className="mx-auto mt-3 max-w-2xl text-lg text-gray-600 dark:text-gray-400">{ct.subline}</p>}
        </div>
        <div className={`mt-12 grid gap-6 sm:grid-cols-2 ${gridCols} ${gridMaxW} ${gridMaxW ? 'mx-auto' : ''}`}>
          {ct.members.map((m, i) => (
            <div
              key={i}
              className="rounded-2xl border border-gray-200 bg-white p-4 text-center shadow-sm dark:border-dark-border dark:bg-dark-card"
            >
              <img
                src={m.imageUrl}
                alt={m.imageAlt}
                loading="lazy"
                className="mx-auto aspect-square w-full rounded-xl object-cover"
              />
              <h3 className="mt-4 font-serif text-lg font-semibold text-brand-text dark:text-dark-text">{m.name}</h3>
              <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-brand-primary">{m.title}</p>
              {m.bio && <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{m.bio}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default LandingCareTeam;
