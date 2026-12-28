/**
 * Market Signal reads for /admin/market-signal.
 *
 * One doc per day in `lifeline_market_signal`, id = YYYY-MM-DD, written by the local
 * nightly job (functions/scripts/ops/marketSignalPull.cjs + the `market-signal` skill).
 *
 * Read-only. The docs contain no PHI by contract — quotes are de-identified at write
 * time and identity travels only as a `SignalRef` that resolveRefHref() turns into an
 * admin deep link.
 */
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "@/services/firebase";
import { COLLECTIONS } from "@/services/collectionNames";
import type { MarketSignalDoc, SignalRef } from "@/types/marketSignal";

/** Fetch one day's signal. Returns null when that day was never generated. */
export async function getSignalForDate(date: string): Promise<MarketSignalDoc | null> {
  if (!db) throw new Error("Firestore not initialized");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Invalid date: ${date}`);

  const snap = await getDoc(doc(db, COLLECTIONS.marketSignal, date));
  if (!snap.exists()) return null;
  return { ...(snap.data() as MarketSignalDoc), date: snap.id };
}

/** Dates that have a signal doc, newest first. Powers the date picker. */
export async function getAvailableDates(max = 60): Promise<string[]> {
  if (!db) throw new Error("Firestore not initialized");
  const q = query(collection(db, COLLECTIONS.marketSignal), orderBy("date", "desc"), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.id);
}

/** The most recent day that has a doc, or null if none exist yet. */
export async function getLatestSignalDate(): Promise<string | null> {
  const dates = await getAvailableDates(1);
  return dates[0] ?? null;
}

/**
 * Turn a de-identified reference into an admin URL so a finding can be traced back to
 * the record it came from.
 *
 * Only `lead`/`form` and `order` have per-record detail routes (Root.tsx
 * `crm/contacts/:id` and `orders/:orderId`). Bookings and enrollments have list pages
 * only, so those resolve to the list and `exact: false` tells the UI to also show the
 * raw id for searching — better than a link that 404s.
 */
export function resolveRef(ref: SignalRef): { href: string; exact: boolean } | null {
  switch (ref.kind) {
    case 'lead':
    case 'form':
      return { href: `/admin/crm/contacts/${ref.id}`, exact: true };
    case 'order':
      return { href: `/admin/orders/${ref.id}`, exact: true };
    case 'whatsapp':
      // Root.tsx registers the inbox at crm/whatsapp (not crm/whatsapp-inbox).
      return { href: `/admin/crm/whatsapp`, exact: false };
    case 'booking':
      return { href: `/admin/scheduling`, exact: false };
    case 'enrollment':
      return { href: `/admin/enrollments`, exact: false };
    default:
      return null;
  }
}
