/**
 * LandingPricingBlock — two-tier promo pricing for the India LP.
 *
 * Rendered between LandingTrustBar and LandingPainSolution when
 * config.pricingBlock is set. Each tier card has a CTA that opens
 * config.whatsappLink.url (when present) or falls back to scroll-to-form
 * via the onCta callback.
 */
import React from 'react';
import type {
  LandingPagePricingBlockConfig,
  LandingPageWhatsAppLink,
} from '../../config/landingPages/types';

interface Props {
  config: LandingPagePricingBlockConfig;
  whatsappLink?: LandingPageWhatsAppLink;
  onCta: () => void;
  landingPageSlug: string;
}

function fireTierClick(landingPageSlug: string, tierLabel: string): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag !== 'function') return;
  w.gtag('event', 'lp_pricing_tier_click', {
    landing_page_slug: landingPageSlug,
    tier_label: tierLabel,
  });
}

export const LandingPricingBlock: React.FC<Props> = ({ config, whatsappLink, onCta, landingPageSlug }) => {
  const target = whatsappLink && whatsappLink.newTab !== false ? '_blank' : undefined;
  const rel = target === '_blank' ? 'noopener noreferrer' : undefined;

  return (
    <section className="bg-brand-bg/40 px-4 py-16 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{config.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">
            {config.headline}
          </h2>
          {config.subline && (
            <p className="mx-auto mt-3 max-w-2xl text-lg text-gray-600 dark:text-gray-400">{config.subline}</p>
          )}
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {config.tiers.map((tier, idx) => {
            const isHighlighted = !!tier.badge;
            const cardClasses = isHighlighted
              ? 'relative rounded-2xl border-2 border-brand-primary bg-white p-7 shadow-lg ring-1 ring-brand-primary/20 dark:bg-gray-900'
              : 'relative rounded-2xl border border-gray-200 bg-white p-7 shadow-sm dark:border-gray-700 dark:bg-gray-900';

            const handleClick = (e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
              fireTierClick(landingPageSlug, tier.label);
              if (!whatsappLink) {
                e.preventDefault();
                onCta();
              }
            };

            return (
              <div key={idx} className={cardClasses}>
                {tier.badge && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-primary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white shadow">
                    {tier.badge}
                  </span>
                )}

                <h3 className="font-serif text-lg font-semibold text-gray-700 dark:text-gray-200">{tier.label}</h3>

                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-serif text-4xl font-bold text-brand-text dark:text-dark-text sm:text-5xl">
                    {tier.priceText}
                  </span>
                </div>

                {tier.priceNote && (
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{tier.priceNote}</p>
                )}

                {whatsappLink ? (
                  <a
                    href={whatsappLink.url}
                    target={target}
                    rel={rel}
                    onClick={handleClick}
                    className={
                      isHighlighted
                        ? 'mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-[#1ebe5a] focus:outline-none focus:ring-2 focus:ring-[#25D366]/40'
                        : 'mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#25D366] bg-white px-6 py-3 text-base font-semibold text-[#25D366] transition hover:bg-[#25D366]/5 focus:outline-none focus:ring-2 focus:ring-[#25D366]/40 dark:bg-gray-900'
                    }
                  >
                    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.198-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.71.306 1.263.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.999-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                    <span>{tier.ctaLabel}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handleClick}
                    className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-brand-primary px-6 py-3 text-base font-semibold text-white hover:bg-brand-primaryDark"
                  >
                    {tier.ctaLabel}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {(config.regularPriceText || config.footnote) && (
          <div className="mt-8 text-center">
            {config.regularPriceText && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                <span className="line-through">{config.regularPriceText}</span>
              </p>
            )}
            {config.footnote && (
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-500">{config.footnote}</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default LandingPricingBlock;
