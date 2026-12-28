/**
 * Sale dates in the shopper's own calendar (Thanksgiving sale, plan F1).
 *
 * The server applies the same rule (functions/src/utils/storeCoupon.ts), so the page and the
 * order agree on whether a dated code is live:
 *   - the shopper's zone comes from the browser; a missing, UTC/GMT/Etc/* (and the other non-place
 *     names), offset-only or invalid zone counts as unknown and becomes America/Chicago (privacy
 *     browsers report UTC);
 *   - staff placing an order for a customer always use America/Chicago;
 *   - the local date is "YYYY-MM-DD" in that zone, and a window is open when
 *     startsOn <= local date <= endsOn (plain string comparison, both ends inclusive).
 */

export const FALLBACK_SHOPPER_ZONE = 'America/Chicago';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ZONE_LENGTH = 64;
const MAX_CACHED_FORMATTERS = 50;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const timeFormatters = new Map<string, Intl.DateTimeFormat>();

function cachedFormatter(
  cache: Map<string, Intl.DateTimeFormat>,
  zone: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const hit = cache.get(zone);
  if (hit) return hit;
  const formatter = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', { ...options, timeZone: zone });
  if (cache.size >= MAX_CACHED_FORMATTERS) cache.clear();
  cache.set(zone, formatter);
  return formatter;
}

// Names that are not a place, so they say nothing about the shopper's calendar (same list as the server).
const NON_LOCAL_ZONES = new Set(['UTC', 'GMT', 'UCT', 'UNIVERSAL', 'ZULU', 'GREENWICH', 'GMT0', 'GMT+0', 'GMT-0', 'Z']);

function isNonLocalZone(name: string): boolean {
  const upper = name.toUpperCase();
  return NON_LOCAL_ZONES.has(upper) || upper.startsWith('ETC/');
}

// Offset-only zones ("+05:30", "UTC+5") say nothing about the shopper's calendar rules either.
function isOffsetZone(name: string): boolean {
  return /^[+-]/.test(name) || /^(UTC|GMT)[+-]/i.test(name);
}

/** The zone's canonical IANA name, or null when it cannot be trusted as the shopper's calendar. */
function canonicalZone(zone: unknown): string | null {
  if (typeof zone !== 'string') return null;
  const name = zone.trim();
  if (!name || name.length > MAX_ZONE_LENGTH || isOffsetZone(name) || isNonLocalZone(name)) return null;
  let canonical: string;
  try {
    canonical = new Intl.DateTimeFormat('en-US', { timeZone: name }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
  if (!canonical || isOffsetZone(canonical) || isNonLocalZone(canonical)) return null;
  // Sale zones: the US only (America/* and Hawaii). Any other place counts as unknown.
  if (!canonical.startsWith('America/') && canonical !== 'Pacific/Honolulu') return null;
  return canonical;
}

/** A zone name we cannot trust to be the shopper's real calendar. */
export function isUnknownZone(zone: string | null | undefined): boolean {
  return canonicalZone(zone) === null;
}

/** The zone to judge dates in: the given zone when it is a real one, otherwise America/Chicago. */
export function resolveShopperZone(zone: string | null | undefined): string {
  return canonicalZone(zone) ?? FALLBACK_SHOPPER_ZONE;
}

/** The browser's zone, resolved. Staff entering an order for a customer always get America/Chicago. */
export function getShopperZone(options: { staffEntry?: boolean } = {}): string {
  if (options.staffEntry) return FALLBACK_SHOPPER_ZONE;
  let browserZone: string | undefined;
  try {
    browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    browserZone = undefined;
  }
  return resolveShopperZone(browserZone);
}

/** "YYYY-MM-DD" for `now` in `zone`. */
export function localDateIn(zone: string, now: Date = new Date()): string {
  const parts = cachedFormatter(dateFormatters, zone, { year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value ?? '';
  return `${part('year').padStart(4, '0')}-${part('month')}-${part('day')}`;
}

/** True when startsOn <= localDate <= endsOn. Missing or malformed dates fail closed (false). */
export function isInDateWindow(
  localDate: string,
  startsOn: string | null | undefined,
  endsOn: string | null | undefined,
): boolean {
  if (typeof startsOn !== 'string' || typeof endsOn !== 'string') return false;
  if (!DATE_KEY.test(startsOn) || !DATE_KEY.test(endsOn) || !DATE_KEY.test(localDate)) return false;
  return startsOn <= localDate && localDate <= endsOn;
}

/** Milliseconds from `now` until the date changes in `zone` (at least 1 second). */
export function msUntilNextLocalMidnight(zone: string, now: Date = new Date()): number {
  const parts = cachedFormatter(timeFormatters, zone, {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const num = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(p => p.type === type)?.value ?? 0);
  const elapsed = ((num('hour') % 24) * 3600 + num('minute') * 60 + num('second')) * 1000 + now.getMilliseconds();
  let wait = DAY_MS - elapsed;
  // A clock change today makes the day 23 or 25 hours long: correct the wall-clock guess by whole hours.
  const today = localDateIn(zone, now);
  for (let i = 0; i < 3 && localDateIn(zone, new Date(now.getTime() + wait)) === today; i++) wait += HOUR_MS;
  for (let i = 0; i < 3 && wait > HOUR_MS && localDateIn(zone, new Date(now.getTime() + wait - HOUR_MS)) !== today; i++) {
    wait -= HOUR_MS;
  }
  return Math.max(1000, wait);
}

/**
 * A "YYYY-MM-DD" key for display: "Nov 27" (short) or "Friday, November 27" (long). Read at noon UTC
 * so no zone can move it to another day. Empty for a malformed key.
 */
export function formatDateKey(dateKey: string, style: 'short' | 'long'): string {
  if (!DATE_KEY.test(dateKey)) return '';
  const date = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(
    'en-US',
    style === 'long'
      ? { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }
      : { month: 'short', day: 'numeric', timeZone: 'UTC' },
  );
}
