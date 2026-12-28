import { useCallback, useEffect, useRef, useState } from 'react';
import { enrollmentAdminApi } from '@/services/api';
import type { Reach } from '@/types/programEnrollment';

/** What a Reach cell can show: still loading, an answer, or "couldn't check". */
export type ReachState =
  | { status: 'loading' }
  | { status: 'ready'; reach: Reach }
  | { status: 'failed' };

type RowKind = 'enrollment' | 'booking';

interface ReachRequest {
  enrollmentIds?: string[];
  bookingIds?: string[];
}

export interface ReachLookup {
  enrollments: Map<string, Reach | null>;
  bookings: Map<string, Reach | null>;
}

const CHUNK = 100; // the server's per-list limit
const TOAST_GAP_MS = 10_000;

const cacheKey = (kind: RowKind, id: string) => `${kind}:${id}`;

/**
 * One cache of Care Partner / Organic answers for the Enrollments page. The table, the stats
 * card and the CSV export all read through it, so a row is fetched once. A failed fetch leaves
 * the row "failed" (shown as Unknown) — never Organic — and is retried the next time it's asked for.
 */
export function useEnrollmentReach(onError: () => void) {
  const cache = useRef(new Map<string, Reach>());
  const failed = useRef(new Set<string>());
  const inFlight = useRef(new Map<string, Promise<void>>());
  const mounted = useRef(true);
  const lastToast = useRef(0);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const [version, setVersion] = useState(0);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const ensureReach = useCallback(async (req: ReachRequest): Promise<ReachLookup> => {
    const enrollmentIds = Array.from(new Set((req.enrollmentIds ?? []).filter(Boolean)));
    const bookingIds = Array.from(new Set((req.bookingIds ?? []).filter(Boolean)));
    const needed = (kind: RowKind, ids: string[]) =>
      ids.filter((id) => !cache.current.has(cacheKey(kind, id)) && !inFlight.current.has(cacheKey(kind, id)));
    const e = needed('enrollment', enrollmentIds);
    const b = needed('booking', bookingIds);

    const jobs: Promise<void>[] = [];
    for (let i = 0; i < Math.max(e.length, b.length); i += CHUNK) {
      const ce = e.slice(i, i + CHUNK);
      const cb = b.slice(i, i + CHUNK);
      const keys = [...ce.map((id) => cacheKey('enrollment', id)), ...cb.map((id) => cacheKey('booking', id))];
      const job = enrollmentAdminApi
        .reach({ enrollmentIds: ce, bookingIds: cb })
        .then((res) => {
          const store = (kind: RowKind, ids: string[], answers: Record<string, Reach> | undefined) => {
            ids.forEach((id) => {
              const k = cacheKey(kind, id);
              const r = answers?.[id];
              if (r) { cache.current.set(k, r); failed.current.delete(k); } else failed.current.add(k);
            });
          };
          store('enrollment', ce, res.enrollments);
          store('booking', cb, res.bookings);
        })
        .catch(() => {
          keys.forEach((k) => failed.current.add(k));
          if (Date.now() - lastToast.current > TOAST_GAP_MS) {
            lastToast.current = Date.now();
            onErrorRef.current();
          }
        })
        .finally(() => {
          keys.forEach((k) => inFlight.current.delete(k));
          if (mounted.current) setVersion((v) => v + 1);
        });
      keys.forEach((k) => inFlight.current.set(k, job));
      jobs.push(job);
    }

    // Also wait for rows another caller is already fetching.
    const pending = [
      ...enrollmentIds.map((id) => inFlight.current.get(cacheKey('enrollment', id))),
      ...bookingIds.map((id) => inFlight.current.get(cacheKey('booking', id))),
    ].filter((p): p is Promise<void> => !!p);
    await Promise.all([...jobs, ...pending]);

    const read = (kind: RowKind, ids: string[]) =>
      new Map(ids.map((id) => [id, cache.current.get(cacheKey(kind, id)) ?? null] as const));
    return { enrollments: read('enrollment', enrollmentIds), bookings: read('booking', bookingIds) };
  }, []);

  const getReach = useCallback((kind: RowKind, id: string): ReachState => {
    const k = cacheKey(kind, id);
    const reach = cache.current.get(k);
    if (reach) return { status: 'ready', reach };
    if (failed.current.has(k) && !inFlight.current.has(k)) return { status: 'failed' };
    return { status: 'loading' };
    // `version` re-creates this getter after every fetch so rows re-render with the new answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  return { ensureReach, getReach };
}
