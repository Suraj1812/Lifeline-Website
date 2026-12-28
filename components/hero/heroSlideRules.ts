import { HERO_SLIDES } from '@/constants';
import type { CTAButton, HeroSlide } from '@/types/siteContent';

export type HeroSlideContent = Pick<
  HeroSlide,
  'subtitle' | 'title' | 'secondHeading' | 'accentWord' | 'description' | 'image' | 'cta' | 'secondaryCta'
>;

/** Green title words for slides saved before `accentWord` existed. */
const LEGACY_ACCENT_WORDS = ['Health', 'Lives', 'Work'];

/** The slides to show. Never empty: with nothing active in the admin, the built-in slides show. */
export function slidesToShow(saved: HeroSlide[] | null | undefined): HeroSlideContent[] {
  const active = (saved ?? []).filter((slide) => slide.isActive);
  return active.length > 0 ? active : HERO_SLIDES;
}

export function isAccentWord(word: string, accentWord: string | undefined): boolean {
  if (accentWord === undefined) return LEGACY_ACCENT_WORDS.includes(word);
  return accentWord.trim() !== '' && word.toLowerCase() === accentWord.trim().toLowerCase();
}

/** Pages of this app open without a reload; anything else (tel:, https:, #) is a plain link. */
export function isAppPath(href: string): boolean {
  return /^\/(?!\/)/.test(href);
}

/** Where a hero button goes. On phones, a button with a phone number calls it. */
export function heroButtonHref(cta: CTAButton, isPhone: boolean): string {
  const digits = (cta.phone ?? '').replace(/\D/g, '');
  if (!isPhone || digits.length < 10) return cta.href;
  return `tel:+${digits.length === 10 ? `1${digits}` : digits}`;
}
