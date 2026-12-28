/**
 * LandingWhyThisWorks — "Why this works" comparison (ours vs fad diets).
 *
 * Designed HTML section (Maharishi "Why This Works" style) — NOT a baked image:
 * two cards side by side, ours (green header, ✓ ticks) vs the alternative
 * (muted header, ✗). Text + icons are live HTML (responsive, SEO, translatable).
 * Renders only when config.whyThisWorks is set (DYH-only).
 */
import React from 'react';
import { Check, X, Leaf } from 'lucide-react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
}

export const LandingWhyThisWorks: React.FC<Props> = ({ config }) => {
  const w = config.whyThisWorks;
  if (!w) return null;

  return (
    <section className="bg-white px-4 py-16 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="text-center">
          {w.eyebrow && (
            <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{w.eyebrow}</p>
          )}
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">
            {w.headline}
          </h2>
          <div className="mt-3 flex items-center justify-center gap-2 text-brand-primary/50">
            <span className="h-px w-10 bg-current" />
            <Leaf className="h-4 w-4" aria-hidden="true" />
            <span className="h-px w-10 bg-current" />
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {/* OURS */}
          <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-dark-bg dark:ring-white/10">
            <div className="bg-brand-primary px-5 py-4 text-center">
              <h3 className="font-serif text-lg font-semibold text-white sm:text-xl">{w.ours.title}</h3>
            </div>
            <ul className="divide-y divide-gray-100 dark:divide-dark-border">
              {w.ours.rows.map((row) => (
                <li key={row} className="flex items-center gap-3 px-5 py-4">
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-brand-primary/15">
                    <Check className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" strokeWidth={3} />
                  </span>
                  <span className="text-sm font-medium text-brand-text dark:text-dark-text sm:text-[15px]">{row}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* THEIRS */}
          <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-dark-bg dark:ring-white/10">
            <div className="bg-gray-400 px-5 py-4 text-center dark:bg-gray-600">
              <h3 className="font-serif text-lg font-semibold text-white sm:text-xl">{w.theirs.title}</h3>
            </div>
            <ul className="divide-y divide-gray-100 dark:divide-dark-border">
              {w.theirs.rows.map((row) => (
                <li key={row} className="flex items-center gap-3 px-5 py-4">
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-gray-200 dark:bg-gray-700">
                    <X className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" aria-hidden="true" strokeWidth={3} />
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400 sm:text-[15px]">{row}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

export default LandingWhyThisWorks;
