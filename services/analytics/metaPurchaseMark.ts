// "This browser started this Stripe checkout." The success page sends the browser Purchase only when it finds the
// mark for its ?session_id, so staff opening the page from admin, or a buyer re-opening it from their dashboard,
// never sends a second Purchase. The server copy (functions/src/meta/programPurchaseCapi.ts) counts every sale anyway.
//
// Storage can throw (Safari "Block all cookies", private modes): every helper here swallows that, so a checkout
// redirect never depends on storage. Relative imports and injectable storage: node tests load this file.

const MARK_KEY = 'll_meta_purchase_marks';
const MARK_LIFETIME_MS = 48 * 60 * 60 * 1000;
const MAX_MARKS = 5;
const CHECKOUT_START_PREFIX = 'll_meta_ic:';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

type Marks = Record<string, number>;

function readMarks(storage: StorageLike): Marks {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(MARK_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const marks: Marks = {};
    for (const [id, at] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof at === 'number' && Number.isFinite(at)) marks[id] = at;
    }
    return marks;
  } catch {
    return {};
  }
}

function writeMarks(storage: StorageLike, marks: Marks): void {
  try {
    if (Object.keys(marks).length === 0) storage.removeItem(MARK_KEY);
    else storage.setItem(MARK_KEY, JSON.stringify(marks));
  } catch { /* storage blocked: the server copy still counts the sale */ }
}

const fresh = (marks: Marks, nowMs: number): Marks =>
  Object.fromEntries(Object.entries(marks).filter(([, at]) => nowMs - at >= 0 && nowMs - at <= MARK_LIFETIME_MS));

/** Before the redirect to Stripe. Keeps the newest few marks (a buyer may open two checkouts). Never throws. */
export function saveCheckoutMark(sessionId: string, nowMs: number, storage: StorageLike | null = safeLocalStorage()): void {
  if (!storage || !sessionId) return;
  const marks = fresh(readMarks(storage), nowMs);
  marks[sessionId] = nowMs;
  const newest = Object.entries(marks).sort((a, b) => b[1] - a[1]).slice(0, MAX_MARKS);
  writeMarks(storage, Object.fromEntries(newest));
}

/** True when this browser started this checkout in the last 48 hours. */
export function hasCheckoutMark(sessionId: string, nowMs: number, storage: StorageLike | null = safeLocalStorage()): boolean {
  if (!storage || !sessionId) return false;
  return sessionId in fresh(readMarks(storage), nowMs);
}

/** Removes the mark and says whether it was there: the Purchase is sent only by the call that gets true. */
export function takeCheckoutMark(sessionId: string, nowMs: number, storage: StorageLike | null = safeLocalStorage()): boolean {
  if (!storage || !sessionId) return false;
  const marks = fresh(readMarks(storage), nowMs);
  const had = sessionId in marks;
  delete marks[sessionId];
  writeMarks(storage, marks);
  return had;
}

/** InitiateCheckout once per tab per program: true the first time only. Blocked storage = send once per page view. */
export function firstCheckoutStartInTab(programSlug: string, storage: StorageLike | null = safeSessionStorage()): boolean {
  if (!storage) return true;
  const key = `${CHECKOUT_START_PREFIX}${programSlug}`;
  try {
    if (storage.getItem(key)) return false;
    storage.setItem(key, '1');
  } catch { /* blocked: send it */ }
  return true;
}

/** sessionStorage.setItem that never throws (used before the Stripe redirect). */
export function safeSessionSet(key: string, value: string): void {
  try { safeSessionStorage()?.setItem(key, value); } catch { /* storage blocked: nothing depends on it */ }
}

function safeLocalStorage(): StorageLike | null {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
}

function safeSessionStorage(): StorageLike | null {
  try { return typeof window !== 'undefined' ? window.sessionStorage : null; } catch { return null; }
}
