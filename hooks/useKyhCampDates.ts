import { useState, useEffect } from 'react';
import { getActiveKyhEventTypes } from '../services/firestoreEventTypes';
import { getProfileById } from '../services/firestoreSchedulingProfiles';
import type { SchedulingProfile, TimeSlot } from '../types/scheduling';
import { useHoldPage } from '@/hooks/usePageLoading';

export interface KyhCamp {
  date: string;              // YYYY-MM-DD
  location: string;          // venue/city name (first line of locationDetails)
  cpDisplayName: string;     // from profile.displayName
  cpAvatarUrl?: string;      // from profile.avatarUrl
  bookingUrl: string;        // /cp/{username}/{eventSlug}
  eventTypeId: string;
  profileId: string;
  price?: number;            // cents
  currency?: string;
  duration: number;          // minutes
  slots?: TimeSlot[];        // from dateOverride
}

// Module-level cache (same pattern as useUpcomingSchedules)
let campsCache: KyhCamp[] | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

async function fetchKyhCamps(): Promise<KyhCamp[]> {
  const now = Date.now();
  if (campsCache && now - cacheTimestamp < CACHE_DURATION) {
    return campsCache;
  }

  const eventTypes = await getActiveKyhEventTypes();
  if (eventTypes.length === 0) {
    campsCache = [];
    cacheTimestamp = Date.now();
    return [];
  }

  // Batch profile fetches — deduplicate profileIds
  const uniqueProfileIds = [...new Set(eventTypes.map(et => et.profileId))];
  const profileResults = await Promise.all(
    uniqueProfileIds.map(id => getProfileById(id).catch(() => null))
  );
  const profileMap: Record<string, SchedulingProfile> = {};
  for (let i = 0; i < uniqueProfileIds.length; i++) {
    const profile = profileResults[i];
    if (profile) {
      profileMap[uniqueProfileIds[i]] = profile;
    }
  }

  const today = new Date().toISOString().split('T')[0];
  const camps: KyhCamp[] = [];

  for (const et of eventTypes) {
    const profile = profileMap[et.profileId];
    // Skip if profile not found or booking page disabled
    if (!profile || profile.bookingPageEnabled === false) continue;

    for (const override of et.dateOverrides) {
      // Skip unavailable dates and past dates
      if (override.available === false) continue;
      if (override.date < today) continue;

      camps.push({
        date: override.date,
        location: (et.locationDetails || 'In Person').split('\n')[0].trim(),
        cpDisplayName: profile.displayName,
        cpAvatarUrl: profile.avatarUrl,
        bookingUrl: `/cp/${profile.username}/${et.slug}`,
        eventTypeId: et.id,
        profileId: et.profileId,
        price: et.price,
        currency: et.currency,
        duration: et.duration,
        slots: override.slots,
      });
    }
  }

  // Sort by date ascending
  camps.sort((a, b) => a.date.localeCompare(b.date));

  campsCache = camps;
  cacheTimestamp = Date.now();
  return camps;
}

export function useKyhCampDates(): { camps: KyhCamp[]; loading: boolean } {
  const [camps, setCamps] = useState<KyhCamp[]>([]);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);

  useEffect(() => {
    let cancelled = false;

    fetchKyhCamps()
      .then(result => {
        if (!cancelled) {
          setCamps(result);
        }
      })
      .catch(error => {
        console.error('Error fetching KYH camp dates:', error);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, []);

  return { camps, loading };
}

// Export the fetch function for use outside React components (e.g., UpcomingEvents effect)
export { fetchKyhCamps };

// ─── Grouping helpers (view-layer; hook output shape unchanged) ──────────
// Consumers that want a CP-grouped view can call groupKyhCamps(camps).
// UpcomingEvents and any other flat-array consumer keep using the hook's
// camps array directly.

export interface KyhCampGroup {
  /** `${profileId}::${trim(lowercase(location))}` — stable grouping key */
  key: string;
  profileId: string;
  cpDisplayName: string;
  cpAvatarUrl?: string;
  /** Display string preserved from the first camp in the group */
  location: string;
  /** First non-null price across the group, in cents */
  price?: number;
  /** First non-null currency across the group */
  currency?: string;
  /** First positive duration across the group (minutes) */
  duration: number;
  /** Camps in this group, sorted by date ascending */
  camps: KyhCamp[];
}

/**
 * Groups camps by (profileId, normalized location). Same CP at distinct
 * locations → two groups. Whitespace/case in the location string is
 * normalized for the key but preserved for display.
 *
 * Output ordering:
 *   1) earliest camp date within the group, ascending
 *   2) cpDisplayName ascending (deterministic tiebreaker)
 *
 * Group header price/currency/duration use the first defined value across
 * the group's camps (not blindly camps[0], which can be partial).
 */
export function groupKyhCamps(camps: KyhCamp[]): KyhCampGroup[] {
  const map = new Map<string, KyhCampGroup>();

  for (const camp of camps) {
    const normalizedLocation = camp.location.trim().toLowerCase();
    const key = `${camp.profileId}::${normalizedLocation}`;

    let group = map.get(key);
    if (!group) {
      group = {
        key,
        profileId: camp.profileId,
        cpDisplayName: camp.cpDisplayName,
        cpAvatarUrl: camp.cpAvatarUrl,
        location: camp.location,
        duration: camp.duration,
        camps: [],
      };
      map.set(key, group);
    }
    group.camps.push(camp);
  }

  const groups: KyhCampGroup[] = [];
  for (const group of map.values()) {
    // Sort camps within the group by date asc.
    group.camps.sort((a, b) => a.date.localeCompare(b.date));

    // Header fallbacks: first non-null per field.
    group.price = group.camps.find(c => c.price != null)?.price;
    group.currency = group.camps.find(c => c.currency)?.currency;
    const firstPositiveDuration = group.camps.find(c => c.duration > 0)?.duration;
    if (firstPositiveDuration != null) group.duration = firstPositiveDuration;

    groups.push(group);
  }

  // Order groups: earliest date asc, then cpDisplayName asc (stable tiebreaker).
  groups.sort((a, b) => {
    const byDate = a.camps[0].date.localeCompare(b.camps[0].date);
    if (byDate !== 0) return byDate;
    return a.cpDisplayName.localeCompare(b.cpDisplayName);
  });

  return groups;
}

export interface KyhCampRow {
  eventTypeId: string;
  bookingUrl: string;
  /** This event's camp dates, in the order given (groupKyhCamps sorts them ascending). */
  dates: string[];
}

/**
 * One row per camp event. Every date of an event shares one booking link and the
 * visitor picks the day on the booking page, so listing each date with its own
 * Book button repeats the same link.
 */
export function campRowsByEvent(camps: KyhCamp[]): KyhCampRow[] {
  const rows = new Map<string, KyhCampRow>();
  for (const camp of camps) {
    const row = rows.get(camp.bookingUrl) ?? { eventTypeId: camp.eventTypeId, bookingUrl: camp.bookingUrl, dates: [] };
    row.dates.push(camp.date);
    rows.set(camp.bookingUrl, row);
  }
  return [...rows.values()];
}

/**
 * Format a YYYY-MM-DD date string as "Sun, Apr 26, 2026".
 * Shared so multiple KYH surfaces don't re-derive the format.
 */
export function formatKyhDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
