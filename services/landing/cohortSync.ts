/**
 * Client-side cohort sync — calls /api/landing/next-cohort for server-computed,
 * timezone-safe (America/New_York) cohort data. Caches in memory for 5 minutes.
 */

export interface NextCohortResponse {
  next: {
    id?: string; // scheduleId — for the Pay-now deep-link (/programs/dyh/enroll?scheduleId=)
    startDate: string; // YYYY-MM-DD
    lastEnrollmentDate?: string | null; // YYYY-MM-DD — enrollment cutoff (e.g. start − 4 days)
    spotsTotal?: number;
    spotsTaken?: number;
    offerEndsAt?: string; // ISO
  } | null;
  fallbackSunday: string; // YYYY-MM-DD
}

function getEndpointBase(): string {
  const base = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL;
  return base || '/api';
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { data: NextCohortResponse; at: number }>();

export async function fetchNextCohort(programSlug: string): Promise<NextCohortResponse> {
  const cached = cache.get(programSlug);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data;

  const url = `${getEndpointBase()}/landing/next-cohort?programSlug=${encodeURIComponent(programSlug)}`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Failed to fetch cohort (${res.status})`);
  }
  let data = (await res.json()) as NextCohortResponse;

  // DEV-only preview: the deployed next-cohort function still queries the old
  // field name, so locally it returns null. Inject the real upcoming DYH batch
  // (scheduleId 7J95Trj0KxyqUJmEycac) so the countdown + Pay-now CTA can be
  // previewed on the dev server. This NEVER runs in a production build.
  const isDev = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV === true;
  if (isDev && !data.next && programSlug === 'dyh') {
    data = {
      ...data,
      next: {
        id: '7J95Trj0KxyqUJmEycac',
        startDate: data.fallbackSunday,
        lastEnrollmentDate: data.fallbackSunday,
        spotsTotal: 20,
        spotsTaken: 3,
      },
    };
  }

  cache.set(programSlug, { data, at: Date.now() });
  return data;
}
