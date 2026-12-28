/**
 * LandingSpecsStrip — compact icon "facts" row (Guided by · Daily time ·
 * Duration · Difficulty · Format). Renders only when config.specs is set.
 */
import React from 'react';
import { Stethoscope, Clock, CalendarDays, Sparkles, Smartphone, CheckCircle2, Leaf, type LucideIcon } from 'lucide-react';
import type { LandingPageConfig } from '../../config/landingPages/types';

const ICONS: Record<string, LucideIcon> = {
  Stethoscope,
  Clock,
  CalendarDays,
  Sparkles,
  Smartphone,
  CheckCircle2,
  Leaf,
};

interface Props {
  config: LandingPageConfig;
}

export const LandingSpecsStrip: React.FC<Props> = ({ config }) => {
  const specs = config.specs;
  if (!specs || specs.items.length === 0) return null;

  return (
    <section className="border-y border-black/5 bg-brand-primaryLight px-4 py-8 dark:border-dark-border dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {specs.items.map((s, i) => {
          const Icon = (s.icon && ICONS[s.icon]) || CheckCircle2;
          return (
            <div
              key={i}
              className="flex flex-col items-center gap-2 rounded-xl bg-white px-3 py-4 text-center shadow-sm dark:bg-dark-card"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-primaryLight text-brand-primary dark:bg-dark-primaryLight">
                <Icon aria-hidden="true" size={20} />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{s.label}</span>
              <span className="text-sm font-semibold text-brand-text dark:text-dark-text">{s.value}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default LandingSpecsStrip;
