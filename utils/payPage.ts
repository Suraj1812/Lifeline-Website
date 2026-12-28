/**
 * Pure helpers for the public invoice pay pages (/pay/i/:token, /pay/thank-you, /pay/cancelled):
 * money in US dollars, program dates read as the guest's own calendar days, and an all-day
 * Google Calendar link. No React, so node tests can load this file.
 */

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** 100000 → "$1,000.00". */
export function formatUsd(cents: number): string {
  return usd.format((Number.isFinite(cents) ? cents : 0) / 100);
}

/**
 * "2027-02-14" → that day at local midnight, or null when it is not a real day.
 * Never `new Date("2027-02-14")`: that is UTC midnight, which is the day before in the US.
 */
export function parseDateKey(key: string | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key ?? "");
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

const dayLabel = (d: Date) => `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** "Sun 14 Feb – Sun 21 Feb 2027"; one day → "Sun 14 Feb 2027"; years differ → both years. "" when no start. */
export function formatDateRange(startKey?: string, endKey?: string): string {
  const start = parseDateKey(startKey);
  if (!start) return "";
  const end = parseDateKey(endKey);
  if (!end || end.getTime() <= start.getTime()) return `${dayLabel(start)} ${start.getFullYear()}`;
  const startYear = start.getFullYear() === end.getFullYear() ? "" : ` ${start.getFullYear()}`;
  return `${dayLabel(start)}${startYear} – ${dayLabel(end)} ${end.getFullYear()}`;
}

const compactKey = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

/**
 * Google Calendar "add event" link for an all-day event from start to end (inclusive).
 * Google's all-day end date is exclusive, so it gets end + 1 day. Null when the start is not a real day.
 */
export function allDayCalendarUrl(title: string, startKey?: string, endKey?: string): string | null {
  const start = parseDateKey(startKey);
  if (!start) return null;
  const end = parseDateKey(endKey);
  const last = end && end.getTime() >= start.getTime() ? end : start;
  const dayAfter = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${compactKey(start)}/${compactKey(dayAfter)}`,
    details: "Lifeline Wellness Institute",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
