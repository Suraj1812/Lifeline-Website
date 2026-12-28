/**
 * LandingValueTable — "What's included" value stack.
 *
 * Each row shows the real value (struck-through) → Included/Free, then a total
 * (real value → you pay). This is where the actual price lands (the hero stays
 * price-soft). CTA is a lead CTA (no on-page checkout) — the footnote frames the
 * call-close. Renders only when config.valueTable is set.
 */
import React from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
  onCta: () => void;
}

export const LandingValueTable: React.FC<Props> = ({ config, onCta }) => {
  const vt = config.valueTable;
  if (!vt) return null;

  return (
    <section className="bg-brand-primaryLight px-4 py-16 dark:bg-dark-bg sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{vt.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{vt.headline}</h2>
          {vt.subline && <p className="mx-auto mt-3 max-w-2xl text-base text-gray-600 dark:text-gray-400">{vt.subline}</p>}
        </div>

        <div className="mt-10 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-dark-border dark:bg-dark-card">
          <div className="grid grid-cols-[1fr_auto_auto] gap-3 bg-brand-bg px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:bg-dark-bgSecondary dark:text-gray-400 sm:px-6">
            <span>What’s included</span>
            <span className="text-right">Real value</span>
            <span className="text-right">You pay</span>
          </div>
          {vt.rows.map((r, i) => (
            <div
              key={i}
              className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-t border-gray-100 px-4 py-4 dark:border-dark-border sm:px-6"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-brand-text dark:text-dark-text">{r.item}</p>
                {r.subtext && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{r.subtext}</p>}
              </div>
              <span className="whitespace-nowrap text-right text-sm text-gray-400 line-through dark:text-gray-500">{r.realValue}</span>
              <span className="whitespace-nowrap text-right text-sm font-bold text-brand-primary">{r.youPay}</span>
            </div>
          ))}
          <div className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-t-2 border-brand-primary/30 bg-brand-primaryLight/40 px-4 py-4 dark:bg-dark-primaryLight sm:px-6">
            <span className="text-sm font-bold text-brand-text dark:text-dark-text">
              Total value{vt.savingsText && <span className="font-normal text-gray-500 dark:text-gray-400"> · {vt.savingsText}</span>}
            </span>
            <span className="whitespace-nowrap text-right text-sm text-gray-400 line-through dark:text-gray-500">{vt.totalValueText}</span>
            <span className="whitespace-nowrap text-right font-serif text-lg font-bold text-brand-primary">{vt.youPayText}</span>
          </div>
        </div>

        {vt.footnote && <p className="mx-auto mt-4 max-w-xl text-center text-sm text-gray-500 dark:text-gray-400">{vt.footnote}</p>}

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={onCta}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-primary px-8 py-4 text-base font-semibold text-white transition hover:bg-brand-primaryDark"
          >
            {vt.ctaLabel}
          </button>
        </div>
      </div>
    </section>
  );
};

export default LandingValueTable;
