import type { Workshop, WorkshopInstructor, WorkshopStatus } from '@/types/workshop';

/**
 * Parse a Firestore date value into a JS Date.
 * Handles Firestore Timestamp (.toDate()), {seconds} objects, ISO strings, and Date instances.
 */
export function parseFirestoreDate(value: unknown): Date {
  if (!value) return new Date(0);
  if (value instanceof Date) return value;
  if (typeof value === 'string') return new Date(value);
  if (typeof value === 'object' && value !== null) {
    const obj = value as Record<string, unknown>;
    if (typeof obj.toDate === 'function') return (obj as { toDate: () => Date }).toDate();
    if (typeof obj.seconds === 'number') return new Date(obj.seconds * 1000);
  }
  return new Date(0);
}

/**
 * Get the end time of a workshop (scheduledDate + durationMinutes).
 */
export function getWorkshopEndTime(workshop: Workshop): Date {
  const duration = workshop.durationMinutes || 60;
  return new Date(workshop.scheduledDate.getTime() + duration * 60 * 1000);
}

/**
 * Compute the current status of a workshop based on time.
 * Overrides are clamped: they can only shift status forward in time (force-live
 * before start, force-past any time). Once scheduledDate + duration has elapsed,
 * nothing can resurrect a workshop as upcoming/live.
 */
export function computeWorkshopStatus(workshop: Workshop, now: Date = new Date()): WorkshopStatus {
  const start = workshop.scheduledDate.getTime();
  const end = getWorkshopEndTime(workshop).getTime();
  const current = now.getTime();

  const timeBased: WorkshopStatus =
    current >= start && current < end ? 'live' :
    current < start ? 'upcoming' :
    'past';

  if (timeBased === 'past') return 'past';
  if (workshop.statusOverride === 'past') return 'past';
  if (workshop.statusOverride === 'live') return 'live';
  return timeBased;
}

/**
 * Sort workshops appropriate to their status category.
 * - live: nearest end first (ending soonest)
 * - upcoming: nearest start first (soonest)
 * - past: most recent first
 */
export function sortWorkshopsByStatus(workshops: Workshop[], status: WorkshopStatus): Workshop[] {
  const sorted = [...workshops];
  switch (status) {
    case 'live':
      return sorted.sort((a, b) => getWorkshopEndTime(a).getTime() - getWorkshopEndTime(b).getTime());
    case 'upcoming':
      return sorted.sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime());
    case 'past':
      return sorted.sort((a, b) => b.scheduledDate.getTime() - a.scheduledDate.getTime());
    default:
      return sorted;
  }
}

/**
 * Get all unique tags from a list of workshops, sorted alphabetically.
 */
export function getAllTags(workshops: Workshop[]): string[] {
  const tagSet = new Set<string>();
  for (const w of workshops) {
    for (const tag of w.tags) {
      tagSet.add(tag);
    }
  }
  return Array.from(tagSet).sort();
}

/**
 * Format a workshop date/time for display using the user's local timezone.
 * Example: "Sat, Feb 7, 2026 · 2:00 PM"
 */
export function formatWorkshopDateTime(date: Date): string {
  const dateStr = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);

  const timeStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return `${dateStr} · ${timeStr}`;
}

/**
 * Get the user's local timezone abbreviation (e.g., "CST", "EST").
 */
export function getTimezoneLabel(): string {
  return new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
    .formatToParts(new Date())
    .find(p => p.type === 'timeZoneName')?.value || '';
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * How far away a workshop is, for display only: "Starting soon" (under an hour, or
 * already started), "In 3 hours", "Tomorrow", "In 5 days", "In 2 weeks".
 * Under 24 hours it counts hours. From 24 hours on it counts calendar days on the
 * viewer's own clock, so 11 PM today to 1 AM the day after tomorrow is "In 2 days".
 * Never returns a negative or "ago" value.
 */
export function formatStartsIn(start: Date, now: Date): string {
  const msUntil = start.getTime() - now.getTime();
  // Written as a negated >= so an invalid date (NaN) also lands here, never "In NaN hours".
  if (!(msUntil >= HOUR_MS)) return 'Starting soon';

  const hours = Math.floor(msUntil / HOUR_MS);
  // Date.UTC on the local year/month/day counts calendar days with no daylight-saving drift.
  const days =
    (Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) -
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / DAY_MS;

  // `days < 1` is the 25-hour day when clocks go back: still today, so still hours.
  if (hours < 24 || days < 1) return hours === 1 ? 'In 1 hour' : `In ${hours} hours`;
  if (days === 1) return 'Tomorrow';
  if (days < 14) return `In ${days} days`;
  return `In ${Math.floor(days / 7)} weeks`;
}

/** The hosts of a workshop, primary first, skipping an absent second host. */
export function getWorkshopHosts(workshop: Pick<Workshop, 'instructor' | 'coInstructor'>): WorkshopInstructor[] {
  return [workshop.instructor, workshop.coInstructor].filter(
    (h): h is WorkshopInstructor => !!h?.name?.trim()
  );
}

/** "Ramon" for one host, "Ramon & Abe" for two. Empty string when there is no named host. */
export function formatHostNames(workshop: Pick<Workshop, 'instructor' | 'coInstructor'>): string {
  return getWorkshopHosts(workshop).map(h => h.name.trim()).join(' & ');
}

/**
 * Workshops dated on or after this instant draw the split host block on the detail
 * page (square photo left, text right). Earlier workshops keep the centred block they
 * were published with.
 */
export const SPLIT_HOST_LAYOUT_FROM = new Date('2026-10-01T00:00:00Z');

/** True when a workshop's host block uses the split layout. A missing or invalid date keeps the centred one. */
export function usesSplitHostLayout(workshop: Pick<Workshop, 'scheduledDate'>): boolean {
  return workshop.scheduledDate.getTime() >= SPLIT_HOST_LAYOUT_FROM.getTime();
}

/**
 * Clamp text for a <meta name="description">. Short Description is unbounded in the
 * admin, so this stops a long value becoming a multi-KB meta tag. Cuts on a word
 * boundary, matching the SSR path in functions/src/seo/seoConfig.ts.
 */
export function buildMetaDescription(text: string, maxLength = 160): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trimEnd()}\u2026`;
}
