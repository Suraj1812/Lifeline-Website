/**
 * Timestamp helpers for the run-log viewers.
 * Run-LIST endpoints return raw Firestore timestamps ({_seconds,_nanoseconds});
 * the TIMELINE endpoint returns ISO strings. These accept either (plus Timestamp-like,
 * epoch millis, or null) so callers never have to branch.
 */

/** Coerce any of the timestamp shapes the graph-automations API returns into epoch millis. */
export function tsToMillis(ts: unknown): number | null {
  if (ts == null) return null;
  if (typeof ts === "number") return Number.isFinite(ts) ? ts : null;
  if (typeof ts === "string") {
    const ms = Date.parse(ts);
    return Number.isNaN(ms) ? null : ms;
  }
  const a = ts as { toMillis?: () => number; _seconds?: number; seconds?: number };
  if (typeof a.toMillis === "function") return a.toMillis();
  if (typeof a._seconds === "number") return a._seconds * 1000;
  if (typeof a.seconds === "number") return a.seconds * 1000;
  return null;
}

/** Absolute, locale-formatted timestamp — em-dash when absent/unparseable. */
export function fmtTs(ts: unknown): string {
  const ms = tsToMillis(ts);
  return ms ? new Date(ms).toLocaleString() : "—";
}

/** Short relative time ("just now", "5m ago", "3h ago", "2d ago") — falls back to absolute. */
export function relTs(ts: unknown): string {
  const ms = tsToMillis(ts);
  if (!ms) return "—";
  const diff = Date.now() - ms;
  if (diff < 0) return new Date(ms).toLocaleString();
  const sec = Math.floor(diff / 1000);
  if (sec < 45) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(ms).toLocaleDateString();
}
