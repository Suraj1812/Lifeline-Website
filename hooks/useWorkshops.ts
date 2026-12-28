import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { Workshop } from '@/types/workshop';
import { docToWorkshop, firestoreWorkshopsApi } from '@/services/firestoreWorkshops';
import { getWorkshopPreload } from '@/services/workshopPreload';
import { computeWorkshopStatus, sortWorkshopsByStatus } from '@/utils/workshopStatus';
import { useHoldPage } from '@/hooks/usePageLoading';

/** Module-level cache (same pattern as usePrograms). Shared across all hook instances. */
let cachedWorkshops: Workshop[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function isCacheValid(): boolean {
  return cachedWorkshops !== null && Date.now() - cacheTimestamp < CACHE_TTL;
}

interface UseWorkshopsResult {
  workshops: Workshop[];
  live: Workshop[];
  upcoming: Workshop[];
  past: Workshop[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Fetch all workshops and categorize by computed status.
 * Status re-evaluates every 30s via interval (no network calls, just recomputation).
 */
export function useWorkshops(): UseWorkshopsResult {
  const [rawWorkshops, setRawWorkshops] = useState<Workshop[]>(cachedWorkshops || []);
  const [loading, setLoading] = useState(!isCacheValid());
  useHoldPage(loading);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const fetchWorkshops = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await firestoreWorkshopsApi.list();
      cachedWorkshops = data;
      cacheTimestamp = Date.now();
      setRawWorkshops(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load workshops';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch (use cache if valid)
  useEffect(() => {
    if (isCacheValid()) {
      setRawWorkshops(cachedWorkshops!);
      setLoading(false);
    } else {
      fetchWorkshops();
    }
  }, [fetchWorkshops]);

  // 30-second interval to update `now` for status recomputation
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const categorized = useMemo(() => {
    const live: Workshop[] = [];
    const upcoming: Workshop[] = [];
    const past: Workshop[] = [];

    for (const w of rawWorkshops) {
      const status = computeWorkshopStatus(w, now);
      if (status === 'live') live.push(w);
      else if (status === 'upcoming') upcoming.push(w);
      else past.push(w);
    }

    return {
      live: sortWorkshopsByStatus(live, 'live'),
      upcoming: sortWorkshopsByStatus(upcoming, 'upcoming'),
      past: sortWorkshopsByStatus(past, 'past'),
    };
  }, [rawWorkshops, now]);

  return {
    workshops: rawWorkshops,
    live: categorized.live,
    upcoming: categorized.upcoming,
    past: categorized.past,
    loading,
    error,
    refetch: fetchWorkshops,
  };
}

interface UseWorkshopByIdResult {
  workshop: Workshop | null;
  loading: boolean;
  error: string | null;
  /** The page's HTML left the sections out (too big); they arrive with the refresh. */
  sectionsPending: boolean;
}

/** The workshop from the page's own HTML (services/workshopPreload.ts): found, missing, or no preload. */
function workshopFromPreload(id: string | undefined): { workshop: Workshop | null; sectionsPending: boolean } | null {
  const preload = getWorkshopPreload(id);
  if (!preload) return null;
  if (preload.missing || !preload.data) return { workshop: null, sectionsPending: false };
  const data = preload.data;
  try {
    // Too big to send with the page: the sections come with the refresh (sectionsPending until then).
    return { workshop: docToWorkshop({ id: preload.id, data: () => data }), sectionsPending: preload.sectionsOmitted === true };
  } catch {
    return null;
  }
}

/**
 * Keep the earlier section objects (and their ids) where the content is unchanged. Sections saved
 * without an id get a new random one on every read, and the custom-HTML frame is keyed by that id, so
 * without this the background refresh would reload the frame.
 */
function keepSameSections(prev: Workshop, next: Workshop): Workshop {
  const before = prev.sections || [];
  const after = next.sections || [];
  if (before.length === 0 || after.length === 0) return next;
  const content = (section: object) => {
    const { id: _id, ...rest } = section as { id?: unknown };
    return JSON.stringify(rest);
  };
  return { ...next, sections: after.map((s, i) => (before[i] && content(before[i]) === content(s) ? before[i] : s)) };
}

/** Fetch a single workshop by ID. */
export function useWorkshopById(id: string | undefined): UseWorkshopByIdResult {
  const first = useRef<{ id: string | undefined; result: ReturnType<typeof workshopFromPreload> } | null>(null);
  if (first.current === null) first.current = { id, result: workshopFromPreload(id) };
  const initial = first.current.result;
  const [workshop, setWorkshop] = useState<Workshop | null>(initial ? initial.workshop : null);
  const [loading, setLoading] = useState(!initial);
  useHoldPage(loading);
  const [sectionsPending, setSectionsPending] = useState(initial ? initial.sectionsPending : false);
  const [error, setError] = useState<string | null>(null);
  const isFirstRun = useRef(true);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    // Only the first run can reuse the state set from the preload; a later id (in-site navigation) starts over.
    const isInitial = isFirstRun.current && first.current !== null && first.current.id === id;
    isFirstRun.current = false;

    // Shown at once from the page's HTML. Refresh quietly: this read brings the fields the server leaves
    // out (meeting link, recording). An empty or failed refresh keeps what is on screen; it never turns the
    // page into "not found" and never shows the loading boxes.
    const preloaded = isInitial && first.current ? first.current.result : workshopFromPreload(id);
    if (preloaded) {
      if (!isInitial) {
        setWorkshop(preloaded.workshop);
        setLoading(false);
        setError(null);
        setSectionsPending(preloaded.sectionsPending);
      }
      firestoreWorkshopsApi.get(id).then(
        (fresh) => {
          if (cancelled || !fresh) return;
          setWorkshop((prev) => (prev ? keepSameSections(prev, fresh) : fresh));
          setSectionsPending(false);
        },
        () => { /* keep the preloaded page */ },
      );
      return () => { cancelled = true; };
    }

    const fetch = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await firestoreWorkshopsApi.get(id);
        if (!cancelled) setWorkshop(data);
      } catch (err: unknown) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load workshop';
          setError(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetch();
    return () => { cancelled = true; };
  }, [id]);

  return { workshop, loading, error, sectionsPending };
}
