/**
 * Session cache for the CONTACT SCHEMA (layout doc + custom-field definitions).
 *
 * The schema is GLOBAL — identical for every contact — yet `useContactLayout` used to
 * re-read the layout doc + ALL custom-field docs (~200) from Firestore on EVERY contact
 * open, blocking the Contact Information tab behind a "Loading…" spinner every time.
 *
 * This module loads it ONCE, keeps it in memory for the session, and persists it to
 * localStorage (stale-while-revalidate) so even a hard refresh paints instantly. Editors
 * call {@link invalidateContactSchema} after changing a field/layout so the next read
 * refetches. The services are imported LAZILY (dynamic import) so this module never forms
 * a static circular import with them.
 */
import { DEFAULT_CONTACT_LAYOUT } from "@/services/contacts/defaultLayout";
import type { ContactLayout } from "@/types/contactLayout";
import type { CustomFieldDefinition } from "@/types/customField";

export interface ContactSchema {
  layout: ContactLayout;
  customDefs: CustomFieldDefinition[];
}

const STAGING = import.meta.env.VITE_STAGING_MODE === "true";
const LS_KEY = `lifeline_contact_schema_v1${STAGING ? "_staging" : ""}`;
const TTL_MS = 2 * 60 * 1000; // background-revalidate once memory is older than this

let mem: ContactSchema | null = null;
let loadedAt = 0;
let inFlight: Promise<ContactSchema> | null = null;
const subscribers = new Set<() => void>();

function notify() {
  subscribers.forEach((cb) => { try { cb(); } catch { /* ignore subscriber errors */ } });
}

function readLS(): ContactSchema | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ContactSchema;
    if (parsed && parsed.layout && Array.isArray(parsed.customDefs)) return parsed;
  } catch { /* corrupt/unavailable cache — ignore */ }
  return null;
}

function writeLS(s: ContactSchema) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch { /* quota / serialization — non-fatal */ }
}

async function fetchFresh(): Promise<ContactSchema> {
  // Lazy import breaks any static import cycle (the services invalidate this cache).
  const [{ firestoreContactLayoutApi }, { firestoreCustomFieldsApi }] = await Promise.all([
    import("@/services/firestoreContactLayout"),
    import("@/services/firestoreCustomFields"),
  ]);
  const [saved, defs] = await Promise.all([
    firestoreContactLayoutApi.get(),
    firestoreCustomFieldsApi.listActive(),
  ]);
  return { layout: saved ?? DEFAULT_CONTACT_LAYOUT, customDefs: defs };
}

/** Synchronous best-effort read: memory → localStorage. `null` if never loaded this device. */
export function getCachedContactSchema(): ContactSchema | null {
  if (mem) return mem;
  const ls = readLS();
  if (ls) mem = ls; // warm memory from LS; loadedAt stays 0 so it will revalidate
  return mem;
}

/** Ensure a fresh-enough schema is in memory and return it. Dedupes concurrent loads. */
export async function ensureContactSchema(force = false): Promise<ContactSchema> {
  if (!force && mem && Date.now() - loadedAt < TTL_MS) return mem;
  if (!force && inFlight) return inFlight;
  inFlight = fetchFresh()
    .then((s) => { mem = s; loadedAt = Date.now(); writeLS(s); inFlight = null; notify(); return s; })
    .catch((e) => { inFlight = null; throw e; });
  return inFlight;
}

/** Drop the cache so the next read refetches. Call after editing custom fields or the layout. */
export function invalidateContactSchema() {
  mem = null;
  loadedAt = 0;
  inFlight = null;
  try {
    if (typeof localStorage !== "undefined") localStorage.removeItem(LS_KEY);
  } catch { /* ignore */ }
  notify();
}

export function subscribeContactSchema(cb: () => void): () => void {
  subscribers.add(cb);
  return () => { subscribers.delete(cb); };
}
