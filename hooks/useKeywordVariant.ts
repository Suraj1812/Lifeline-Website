/**
 * useKeywordVariant — reads `?kw=` URL param and returns the matched variant.
 *
 * Security: strict allowlist via regex `/^[a-z0-9-]{1,40}$/`. Unknown or invalid
 * values fall back to the DEFAULT (no variant applied). The raw kw string is
 * NEVER rendered — only typed config fields from a known variant are used.
 *
 * Analytics: logs `lp_kw_variant_seen` GA4 event on mount with the resolved
 * variant id (or 'DEFAULT'). `kw_variant` is a user-scoped custom dimension.
 */
import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { KeywordVariant, LandingPageConfig } from '../config/landingPages/types';
import { KW_PARAM_REGEX } from '../constants/landingPages';

interface ResolvedVariant {
  /** The variant id that was resolved ('DEFAULT' or a kw slug). */
  id: string;
  /** Final config merged over the base config. Use this for rendering. */
  config: LandingPageConfig;
  /** Whether the URL had a valid kw that matched an allowlisted variant. */
  matched: boolean;
}

/**
 * Map a Google `utm_term` (the free-text search keyword the ad matched) onto one
 * of the page's existing keyword-variant keys. Ads append `utm_term` but NOT
 * `?kw=`, so without this the hand-written hero variants never fire. Rules are
 * ordered most-specific first; a rule only wins if its target variant actually
 * exists in `variants`. Returns null → DEFAULT (no variant). The raw term is
 * NEVER rendered — we only ever resolve to a known, hand-written variant.
 */
const UTM_TERM_RULES: Array<{ test: RegExp; key: string }> = [
  { test: /gall ?bladder/, key: 'gallbladder-cleanse' },
  { test: /\b(women|woman|female|womens)\b/, key: 'womens-detox' },
  { test: /gut|stomach|digest|bloat|colon|intestin/, key: 'gut-reset' },
  { test: /liver|kidney|hepat/, key: 'liver-detox' },
  { test: /weight|belly|\bfat\b|slim|\blose\b|obes/, key: 'body-cleanse-weight-loss' },
  { test: /detox|cleanse|reset|flush/, key: '7-day-detox' },
];

function mapUtmTermToVariantKey(term: string, variants: KeywordVariant[]): string | null {
  const t = term.toLowerCase().trim();
  if (!t) return null;
  const available = new Set(variants.map(v => v.kw));
  for (const { test, key } of UTM_TERM_RULES) {
    if (test.test(t) && available.has(key)) return key;
  }
  return null;
}

function applyVariant(base: LandingPageConfig, variant: KeywordVariant): LandingPageConfig {
  const merged: LandingPageConfig = {
    ...base,
    hero: {
      ...base.hero,
      h1: variant.heroH1 ?? base.hero.h1,
      subhead: variant.heroSubhead ?? base.hero.subhead,
    },
    seo: {
      ...base.seo,
      metaTitle: variant.metaTitle ?? base.seo.metaTitle,
      metaDescription: variant.metaDescription ?? base.seo.metaDescription,
    },
  };

  // Reorder FAQ items per variant.faqOrder — items not listed are appended after.
  if (variant.faqOrder && variant.faqOrder.length > 0) {
    const byId = new Map(base.faq.items.map(item => [item.id, item]));
    const ordered = variant.faqOrder.map(id => byId.get(id)).filter(Boolean) as typeof base.faq.items;
    const remaining = base.faq.items.filter(item => !variant.faqOrder!.includes(item.id));
    merged.faq = { ...base.faq, items: [...ordered, ...remaining] };
  }

  return merged;
}

export function useKeywordVariant(
  baseConfig: LandingPageConfig,
  variants: KeywordVariant[]
): ResolvedVariant {
  const [searchParams] = useSearchParams();
  const rawKw = searchParams.get('kw');
  const rawUtmTerm = searchParams.get('utm_term');

  const resolved = useMemo<ResolvedVariant>(() => {
    // 1) Explicit ?kw= is authoritative (exact match to a hand-written variant).
    if (rawKw) {
      // Allowlist check — reject anything that isn't lowercase-alphanum-dash, <=40 chars.
      if (KW_PARAM_REGEX.test(rawKw)) {
        const variant = variants.find(v => v.kw === rawKw);
        if (variant) {
          return { id: variant.kw, config: applyVariant(baseConfig, variant), matched: true };
        }
      }
      return { id: 'DEFAULT', config: baseConfig, matched: false };
    }

    // 2) No ?kw= → derive a variant from Google's utm_term (ads append utm_term,
    //    not ?kw=). Unknown/unmatched terms fall through to DEFAULT — never breaks.
    if (rawUtmTerm) {
      const key = mapUtmTermToVariantKey(rawUtmTerm, variants);
      if (key) {
        const variant = variants.find(v => v.kw === key);
        if (variant) {
          return { id: variant.kw, config: applyVariant(baseConfig, variant), matched: true };
        }
      }
    }

    return { id: 'DEFAULT', config: baseConfig, matched: false };
  }, [rawKw, rawUtmTerm, baseConfig, variants]);

  // Log to GA4 once per mount. Custom dim `kw_variant` is user-scoped.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag !== 'function') return;
    w.gtag('event', 'lp_kw_variant_seen', {
      kw_variant: resolved.id,
      landing_page_slug: baseConfig.slug,
      matched: resolved.matched,
    });
  }, [resolved.id, resolved.matched, baseConfig.slug]);

  return resolved;
}
