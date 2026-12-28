/**
 * WhatsAppHeroCta — replaces the inline lead form in the hero when
 * config.hero.ctaMode === 'whatsapp'. Renders a primary "Register" button
 * (opens wa.me link in a new tab) and a QR code that scans to the same link.
 *
 * Used by the India landing page (/lp/detox-your-health-india). Indian buyers
 * prefer WhatsApp over web forms — leads land directly in Aditya's inbox with
 * a pre-filled "Hi" via the wa.me short link's embedded greeting.
 */
import React from 'react';
import type {
  LandingPageWhatsAppHeroCta,
  LandingPageWhatsAppLink,
} from '../../config/landingPages/types';

interface WhatsAppHeroCtaProps {
  cta: LandingPageWhatsAppHeroCta;
  link: LandingPageWhatsAppLink;
  landingPageSlug: string;
}

function fireWhatsappClick(landingPageSlug: string, source: string): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag !== 'function') return;
  w.gtag('event', 'lp_whatsapp_cta_click', {
    landing_page_slug: landingPageSlug,
    cta_location: source,
  });
}

export const WhatsAppHeroCta: React.FC<WhatsAppHeroCtaProps> = ({ cta, link, landingPageSlug }) => {
  const target = link.newTab === false ? undefined : '_blank';
  const rel = target === '_blank' ? 'noopener noreferrer' : undefined;

  return (
    <aside
      aria-labelledby="hero-whatsapp-heading"
      className="rounded-2xl border border-white/60 bg-white/95 p-5 shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-gray-900/95 sm:p-6"
    >
      <h2
        id="hero-whatsapp-heading"
        className="font-serif text-xl font-semibold text-brand-text dark:text-dark-text sm:text-2xl"
      >
        Register on WhatsApp
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
        Tap the button or scan the code — we’ll reply to you on WhatsApp.
      </p>

      <a
        href={link.url}
        target={target}
        rel={rel}
        onClick={() => fireWhatsappClick(landingPageSlug, 'hero_button')}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-[#1ebe5a] focus:outline-none focus:ring-2 focus:ring-[#25D366]/40"
      >
        <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.198-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.71.306 1.263.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.999-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
        <span>{cta.primaryButtonLabel}</span>
      </a>

      {cta.primaryButtonNote && (
        <p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-400">{cta.primaryButtonNote}</p>
      )}

      {/* Divider */}
      <div className="my-5 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
        <span className="text-xs uppercase tracking-wider text-gray-400 dark:text-gray-500">{cta.scanLabel}</span>
        <span className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
      </div>

      {/* QR */}
      <a
        href={link.url}
        target={target}
        rel={rel}
        onClick={() => fireWhatsappClick(landingPageSlug, 'hero_qr')}
        className="mx-auto block w-fit rounded-xl bg-white p-3 ring-1 ring-gray-200 transition hover:ring-[#25D366]/60 dark:bg-white"
        aria-label={cta.qrImageAlt}
      >
        <img
          src={cta.qrImageUrl}
          alt={cta.qrImageAlt}
          width={180}
          height={180}
          loading="lazy"
          className="block h-[180px] w-[180px]"
        />
      </a>

      <p className="mt-3 text-center text-xs text-gray-500 dark:text-gray-400">
        Open camera · Point at the code · Tap the WhatsApp link
      </p>
    </aside>
  );
};

export default WhatsAppHeroCta;
