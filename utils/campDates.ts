/**
 * Camp dates are calendar days stored as "YYYY-MM-DD". They name a day at the camp,
 * not a moment in time, so they must never pass through the viewer's clock: turning a
 * local Date into text with `toISOString()` reads the London calendar and moves every
 * day back by one for anyone ahead of UTC (India saw Oct 20 for Oct 21).
 *
 * Every walk over a range below is done on UTC midnights, which have no clock changes,
 * so the result is identical on every laptop. Tested in six timezones by
 * `npm run test:camp-dates`. No imports, so it runs anywhere.
 */

export const MAX_CAMP_RANGE_DAYS = 62;

export type CampRangeProblem = 'incomplete' | 'reversed' | 'too-long';

export interface CampDay {
  date: string;
  weekday: number; // 0 = Sunday ... 6 = Saturday
  isWeekend: boolean;
}

interface CampSlot {
  start: string;
  end: string;
}

interface CampDateOverride {
  date: string;
  available: boolean;
  slots?: CampSlot[];
  reason?: string;
}

interface CampEventLike {
  id: string;
  name: string;
  isActive?: boolean;
  dateOverrides?: Array<{ date: string; available?: boolean }>;
}

export interface CampOverlap {
  eventId: string;
  eventName: string;
  dates: string[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 24 * 60 * 60 * 1000;

/** UTC midnight for a "YYYY-MM-DD" key, or null if it is not a real calendar day. */
function utcMidnight(key: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '');
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return t;
}

function keyOfUtc(t: number): string {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** Why a start/end pair cannot be turned into camp days, or null when it can. */
export function checkCampRange(start: string, end: string): CampRangeProblem | null {
  const s = utcMidnight(start);
  const e = utcMidnight(end);
  if (s === null || e === null) return 'incomplete';
  if (e < s) return 'reversed';
  if (Math.round((e - s) / DAY_MS) + 1 > MAX_CAMP_RANGE_DAYS) return 'too-long';
  return null;
}

/** Every calendar day from start to end inclusive; empty when checkCampRange finds a problem. */
export function campDaysInRange(start: string, end: string): CampDay[] {
  if (checkCampRange(start, end) !== null) return [];
  const last = utcMidnight(end)!;
  const days: CampDay[] = [];
  for (let t = utcMidnight(start)!; t <= last; t += DAY_MS) {
    const weekday = new Date(t).getUTCDay();
    days.push({ date: keyOfUtc(t), weekday, isWeekend: weekday === 0 || weekday === 6 });
  }
  return days;
}

/** The viewer's own calendar day as "YYYY-MM-DD" (use instead of slicing toISOString(), which is London's day). */
export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Wed Oct 21" for "2026-10-21"; anything that is not a real day comes back unchanged. */
export function shortDayLabel(key: string): string {
  const t = utcMidnight(key);
  if (t === null) return key;
  const d = new Date(t);
  return `${WEEKDAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** Local midnight on the 1st of the month that contains the given day key. */
export function monthStartOf(key: string): Date {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1);
}

/** "Oct 21–23, 25–26" — sorted, de-duplicated, consecutive days joined. */
export function formatCampDateRanges(dateKeys: string[]): string {
  const times = [...new Set(dateKeys)]
    .map(utcMidnight)
    .filter((t): t is number => t !== null)
    .sort((a, b) => a - b);
  if (times.length === 0) return '';

  const runs: Array<[number, number]> = [];
  for (const t of times) {
    const run = runs[runs.length - 1];
    if (run && t - run[1] === DAY_MS) run[1] = t;
    else runs.push([t, t]);
  }

  const years = new Set(times.map(t => new Date(t).getUTCFullYear()));
  const withYear = years.size > 1;
  const label = (t: number, month: boolean) => {
    const d = new Date(t);
    const text = month ? `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}` : `${d.getUTCDate()}`;
    return withYear ? `${text}, ${d.getUTCFullYear()}` : text;
  };

  let previousMonth = -1;
  return runs
    .map(([a, b]) => {
      const da = new Date(a);
      const db = new Date(b);
      const monthKey = da.getUTCFullYear() * 12 + da.getUTCMonth();
      const showMonth = withYear || monthKey !== previousMonth;
      const sameMonth = da.getUTCMonth() === db.getUTCMonth() && da.getUTCFullYear() === db.getUTCFullYear();
      // Only a run that stayed inside one month lets the next run drop the month name:
      // "Oct 21–23, 25–26" but "Oct 30 – Nov 1, Nov 4".
      previousMonth = sameMonth ? monthKey : -1;
      if (a === b) return label(a, showMonth);
      return sameMonth && !withYear
        ? `${label(a, showMonth)}–${db.getUTCDate()}`
        : `${label(a, true)} – ${label(b, true)}`;
    })
    .join(', ');
}

/** Adds each new day with its own copy of the slot, leaves days already listed alone, and sorts. */
export function addCampDates<T extends CampDateOverride>(
  existing: T[],
  newDates: string[],
  slot: CampSlot,
): Array<T | CampDateOverride> {
  const have = new Set(existing.map(o => o.date));
  const added: CampDateOverride[] = [];
  for (const date of newDates) {
    if (have.has(date)) continue;
    have.add(date);
    added.push({ date, available: true, slots: [{ start: slot.start, end: slot.end }] });
  }
  return [...existing, ...added].sort((a, b) => a.date.localeCompare(b.date));
}

/** Active events that are already open on any of these days (today or later). */
export function findCampOverlaps(dateKeys: string[], events: CampEventLike[], todayKey: string): CampOverlap[] {
  const wanted = new Set(dateKeys.filter(d => d >= todayKey));
  const overlaps: CampOverlap[] = [];
  for (const ev of events) {
    if (!ev.isActive) continue;
    const hits = (ev.dateOverrides || [])
      .filter(o => o.available !== false && wanted.has(o.date))
      .map(o => o.date)
      .sort();
    if (hits.length) overlaps.push({ eventId: ev.id, eventName: ev.name, dates: [...new Set(hits)] });
  }
  return overlaps;
}
