/**
 * One rule for a program Purchase sent to Meta, used by the browser pixel (services/analytics/metaPixel.ts)
 * and by the server (functions/src/meta/programPurchaseCapi.ts). Both must send the same event id and the
 * same value, so Meta merges the two copies into one sale.
 *
 * Shared by the website and the functions build: keep it free of imports.
 */

/** Stripe Checkout Session ids of the live site. Test-mode ids start with "cs_test_". */
const SESSION_ID = /^cs_(live|test)_[A-Za-z0-9]{10,200}$/;

/** Currencies Stripe charges in whole units (no cents). Stripe's list of zero-decimal currencies. */
const ZERO_DECIMAL = new Set([
  "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF",
]);

/** The Meta event id of one program purchase: the Stripe Checkout Session id, which Stripe vouches for. */
export function programPurchaseEventId(stripeSessionId: string): string | null {
  return typeof stripeSessionId === "string" && SESSION_ID.test(stripeSessionId) ? `program.${stripeSessionId}` : null;
}

/**
 * Value and currency for Meta from Stripe's smallest-unit amount ("cents") and currency code.
 * Null when the amount or currency is unusable, or the amount is not more than zero.
 */
export function programPurchaseValue(amountMinor: unknown, currency: unknown): { value: number; currency: string } | null {
  if (typeof amountMinor !== "number" || !Number.isFinite(amountMinor) || amountMinor <= 0) return null;
  if (typeof currency !== "string" || !/^[A-Za-z]{3}$/.test(currency)) return null;
  const code = currency.toUpperCase();
  const value = ZERO_DECIMAL.has(code) ? Math.round(amountMinor) : Math.round(amountMinor) / 100;
  return { value, currency: code };
}

/** Meta's content id for a program, the same as ViewContent on its page ("program:<slug>"). */
export function programContentId(slug: unknown): string | null {
  return typeof slug === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(slug) ? `program:${slug}` : null;
}

/** Stripe metadata keys the checkout writes for Meta matching (all optional, each at most 500 characters). */
export const META_CHECKOUT_KEYS = {
  optOut: "metaOptOut",
  staff: "metaStaff",
  host: "metaHost",
  fbp: "metaFbp",
  fbc: "metaFbc",
  userAgent: "metaUa",
} as const;
