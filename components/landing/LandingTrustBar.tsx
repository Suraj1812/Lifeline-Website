/**
 * LandingTrustBar — horizontal strip of trust signals under the hero.
 * Trust numbers get aria-labels so screen readers say "more than six thousand"
 * instead of "6-0-0-0 plus".
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
}

export const LandingTrustBar: React.FC<Props> = ({ config }) => {
  const items = config.trustBar.items;
  return (
    <section className="border-y border-gray-100 bg-white/60 py-6 dark:border-gray-800 dark:bg-gray-900/60">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-around gap-4 px-4 sm:px-6 lg:gap-8">
        {items.map(item => (
          <div key={item.label} className="flex flex-col items-center text-center">
            <span
              className="font-serif text-2xl font-semibold text-brand-primary sm:text-3xl"
              aria-label={item.ariaLabel ?? `${item.value} ${item.label}`}
            >
              {item.value}
            </span>
            <span className="mt-1 text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400">{item.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
};

export default LandingTrustBar;
