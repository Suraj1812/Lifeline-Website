/**
 * LandingFAQ — accessible accordion using real <button aria-expanded aria-controls>.
 * Items may be reordered by the active keyword variant (see useKeywordVariant).
 */
import React, { useState } from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';

export const LandingFAQ: React.FC<{ config: LandingPageConfig }> = ({ config }) => {
  const sec = config.faq;
  const [openId, setOpenId] = useState<string | null>(sec.items[0]?.id ?? null);

  return (
    <section className="bg-white px-4 py-16 dark:bg-dark-bg sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{sec.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{sec.headline}</h2>
        </div>
        <dl className="mt-10 space-y-3">
          {sec.items.map((item) => {
            const open = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const btnId = `faq-btn-${item.id}`;
            return (
              <div key={item.id} className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800">
                <dt>
                  <button
                    id={btnId}
                    type="button"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setOpenId(open ? null : item.id)}
                    className="flex w-full items-center justify-between gap-4 bg-white px-5 py-4 text-left text-base font-medium text-brand-text hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary dark:bg-dark-card dark:text-dark-text dark:hover:bg-gray-800"
                  >
                    <span>{item.question}</span>
                    <svg aria-hidden="true" className={`h-5 w-5 flex-shrink-0 text-brand-primary transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 011.08 1.04l-4.25 4.38a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                    </svg>
                  </button>
                </dt>
                <dd
                  id={panelId}
                  role="region"
                  aria-labelledby={btnId}
                  hidden={!open}
                  className="bg-gray-50/40 px-5 py-4 text-sm text-gray-700 dark:bg-gray-900/40 dark:text-gray-300"
                >
                  {item.answer}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
};

export default LandingFAQ;
