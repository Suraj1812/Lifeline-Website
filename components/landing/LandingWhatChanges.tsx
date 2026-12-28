/**
 * LandingWhatChanges — outcomes grid ("What changes in 7 days").
 * Renders each outcome with a topic-specific lucide icon (Rev 2 per Shivani).
 */
import React from 'react';
import { Flame, Leaf, Wind, Zap, Brain, Moon, Smile, Sunrise, Scale, Heart, Package, Users, Sparkles, Smartphone, TrendingUp, type LucideIcon } from 'lucide-react';
import type { LandingPageConfig } from '../../config/landingPages/types';

/** Map the string icon-key in config → the actual lucide component. */
const ICON_MAP: Record<string, LucideIcon> = {
  Flame,
  Leaf,
  Wind,
  Zap,
  Brain,
  Moon,
  Smile,
  Sunrise,
  Scale,
  Heart,
  Package,
  Users,
  Sparkles,
  Smartphone,
  TrendingUp,
};

interface LandingWhatChangesProps {
  config: LandingPageConfig;
  onCta?: () => void;
}

export const LandingWhatChanges: React.FC<LandingWhatChangesProps> = ({ config, onCta }) => {
  const sec = config.whatChanges;
  return (
    <section className="bg-brand-bg px-4 py-16 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{sec.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{sec.headline}</h2>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sec.items.map((it) => {
            const IconCmp = it.icon ? ICON_MAP[it.icon] : undefined;
            return (
              <div key={it.title} className="rounded-2xl bg-white p-6 shadow-sm dark:bg-dark-card">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primaryLight text-brand-primary dark:bg-dark-primaryLight">
                  {IconCmp ? (
                    <IconCmp aria-hidden="true" size={22} strokeWidth={2} />
                  ) : (
                    // Fallback to check icon if config forgot to specify
                    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12l5 5L20 7" />
                    </svg>
                  )}
                </div>
                <h3 className="mt-4 font-serif text-lg font-semibold text-brand-text dark:text-dark-text">{it.title}</h3>
                {it.description && <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{it.description}</p>}
              </div>
            );
          })}
        </div>
        {onCta && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={onCta}
              className="inline-flex items-center gap-2 rounded-full bg-brand-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-primaryDark"
            >
              Start Your 7-Day Reset
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default LandingWhatChanges;
