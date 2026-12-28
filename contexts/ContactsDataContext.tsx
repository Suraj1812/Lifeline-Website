import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRegion } from "@/contexts/RegionContext";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import type { Lead } from "@/types/lead";

/**
 * In-memory cache for the full contact (lead) set.
 *
 * The legacy CRM re-fetches + re-decrypts every lead on each navigation. The new
 * CRM loads once per region and serves the cached set across navigations, only
 * re-fetching on region change, explicit refresh, or after a TTL. Mutations call
 * `refresh()` to invalidate. NOT a real-time listener (too costly to keep 3-7k
 * decrypting docs live).
 */

interface ContactsDataValue {
  leads: Lead[];
  loading: boolean;
  /** False while the background full-set load is still in flight (only the recent
   *  page is loaded so far). Lets the UI hint that search/count aren't complete yet. */
  isFullyLoaded: boolean;
  error: string | null;
  /** Force a fresh load from Firestore (used after mutations). */
  refresh: () => Promise<void>;
  /** Show one edited contact at once (list, side panel), without reloading the whole set. The edit is also
   *  re-applied if a load that started before it lands afterwards. Pass the lead returned by the write. */
  patchLead: (lead: Lead) => void;
}

const ContactsDataContext = createContext<ContactsDataValue | null>(null);

// Module-level cache survives component remounts (e.g. list <-> detail navigation).
const cache = new Map<string, { leads: Lead[]; ts: number }>();
const CACHE_TTL_MS = 60_000;

// Progressive load: paint the most-recent N instantly, then background-load the rest.
const PARTIAL_LIMIT = 500;

/** Clear the cache so the next list mount reloads fresh. Callable outside the
 *  provider tree (e.g. the create page) after a mutation. */
export function invalidateContactsCache(): void {
  cache.clear();
}

/** Patch a single edited contact into every cached region.
 *
 *  The detail page is a SIBLING route of the list, so it lives outside this provider:
 *  navigating back remounts the provider, which re-reads this module-level cache and
 *  would otherwise serve the pre-edit contact for up to CACHE_TTL_MS. Patching in place
 *  keeps the list correct without discarding — and re-decrypting — the whole 3-7k set.
 *  `update()` returns the re-read document, so the patched value is authoritative.
 *  A contact absent from the cache is a no-op (it isn't being displayed either). */
export function upsertContactInCache(lead: Lead): void {
  for (const [region, entry] of cache) {
    const index = entry.leads.findIndex((l) => l.id === lead.id);
    if (index === -1) continue;
    // New array (not an in-place splice) so any live consumer sees a changed reference.
    const leads = entry.leads.slice();
    leads[index] = lead;
    cache.set(region, { ...entry, leads });
  }
}

export function ContactsDataProvider({ children }: { children: React.ReactNode }) {
  const { activeRegion } = useRegion();
  const [leads, setLeads] = useState<Lead[]>(
    () => cache.get(activeRegion)?.leads ?? []
  );
  const [loading, setLoading] = useState<boolean>(() => !cache.get(activeRegion));
  const [isFullyLoaded, setIsFullyLoaded] = useState<boolean>(
    () => !!cache.get(activeRegion)
  );
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef(0);
  // Edits made while a load is in flight. A load that started before an edit would otherwise bring the old
  // record back; we keep the edited copy unless the loaded one is newer.
  const pendingRef = useRef(new Map<string, Lead>());

  const withPatches = useCallback((loaded: Lead[]): Lead[] => {
    if (pendingRef.current.size === 0) return loaded;
    return loaded.map((l) => {
      const p = pendingRef.current.get(l.id);
      if (!p) return l;
      const loadedAt = l.updatedAt ? String(l.updatedAt) : "";
      const patchedAt = p.updatedAt ? String(p.updatedAt) : "";
      return loadedAt && patchedAt && loadedAt > patchedAt ? l : { ...p, region: p.region ?? l.region };
    });
  }, []);

  const patchLead = useCallback((lead: Lead) => {
    pendingRef.current.set(lead.id, lead);
    setLeads((prev) => {
      const i = prev.findIndex((l) => l.id === lead.id);
      if (i === -1) return prev;
      const next = prev.slice();
      next[i] = { ...lead, region: lead.region ?? prev[i].region };
      return next;
    });
    upsertContactInCache(lead);
  }, []);

  const load = useCallback(
    async (force: boolean) => {
      const cached = cache.get(activeRegion);
      if (!force && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
        setLeads(cached.leads);
        setIsFullyLoaded(true);
        setLoading(false);
        return;
      }

      const reqId = ++reqIdRef.current;
      setLoading(true);
      setIsFullyLoaded(false);
      setError(null);
      try {
        // firestoreLeadsApi reads the active region via its synced module state.
        // 1) Fast first paint: the most-recent PARTIAL_LIMIT contacts (ordered by
        //    updatedAt desc, same as the full list) so the table shows instantly.
        const { leads: partialRaw } = await firestoreLeadsApi.list({ limit: PARTIAL_LIMIT });
        if (reqId !== reqIdRef.current) return; // a newer load superseded this one
        const partial = withPatches(partialRaw);
        setLeads(partial);
        setLoading(false);

        if (partial.length < PARTIAL_LIMIT) {
          // The whole collection fit in the first page — nothing more to fetch.
          cache.set(activeRegion, { leads: partial, ts: Date.now() });
          pendingRef.current.clear();
          setIsFullyLoaded(true);
          return;
        }

        // 2) Background: the full set, so search / filters / total count are complete.
        const { leads: fullRaw } = await firestoreLeadsApi.list();
        if (reqId !== reqIdRef.current) return;
        const full = withPatches(fullRaw);
        pendingRef.current.clear();
        cache.set(activeRegion, { leads: full, ts: Date.now() });
        setLeads(full);
        setIsFullyLoaded(true);
      } catch (err: unknown) {
        if (reqId !== reqIdRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load contacts");
        setLoading(false);
      }
    },
    [activeRegion, withPatches]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  return (
    <ContactsDataContext.Provider value={{ leads, loading, isFullyLoaded, error, refresh, patchLead }}>
      {children}
    </ContactsDataContext.Provider>
  );
}

export function useContactsData(): ContactsDataValue {
  const ctx = useContext(ContactsDataContext);
  if (!ctx) {
    throw new Error("useContactsData must be used within a ContactsDataProvider");
  }
  return ctx;
}
