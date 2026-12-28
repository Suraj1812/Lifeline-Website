/**
 * Rules for the browser details saved on a workshop registration (`adMatch`) for the Meta Conversions
 * API. The website (services/analytics/metaMatch.ts) writes them; the server
 * (functions/src/meta/workshopRegistrationCapi.ts) checks them again before sending.
 *
 * Shared by the website and the functions build: keep it free of imports.
 */

/** Meta's browser id cookie `_fbp`: fb.<subdomain index>.<creation ms>.<random>. */
export const FBP_PATTERN = /^fb\.\d\.\d{10,16}\.[A-Za-z0-9_.-]{1,64}$/;
/** Meta's click id `_fbc`: fb.<subdomain index>.<creation ms>.<fbclid>. */
export const FBC_PATTERN = /^fb\.\d\.\d{10,16}\.[A-Za-z0-9_.-]{1,500}$/;
/** The only sites whose registrations go to Meta (the browser pixel runs only there too). */
export const META_LIVE_HOSTS: readonly string[] = ["www.atlifeline.org", "atlifeline.org"];
/** Meta's attribution never looks back further than this. */
const FBCLID_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * Meta's documented `fbc` format, for when the `_fbc` cookie is missing (Meta's script blocked) but we
 * saw the ad click's fbclid ourselves: fb.1.<ms when first seen>.<fbclid>. Null when not usable.
 */
export function fbcFromClick(fbclid: unknown, seenAtMs: unknown, nowMs: number): string | null {
  if (typeof fbclid !== "string" || typeof seenAtMs !== "number" || !Number.isFinite(seenAtMs)) return null;
  if (seenAtMs > nowMs || nowMs - seenAtMs > FBCLID_MAX_AGE_MS) return null;
  const fbc = `fb.1.${Math.floor(seenAtMs)}.${fbclid}`;
  return FBC_PATTERN.test(fbc) ? fbc : null;
}
