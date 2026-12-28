/**
 * Phone helpers for the app-login number (US-only product).
 * normalizeAppPhone mirrors the shared Backend/Website rule exactly.
 */

/** Returns an E.164 number, or null when the input is not valid. */
export function normalizeAppPhone(raw: string): string | null {
  const s = (raw || "").replace(/[\s\-.()]/g, "");
  if (s.startsWith("+")) return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
  if (/^\d{10}$/.test(s)) return `+1${s}`;
  if (/^1\d{10}$/.test(s)) return `+${s}`;
  return null;
}

/** "(•••) •••-1234" from the last 4 digits; "" when there is no number. */
export function maskAppPhone(e164?: string | null): string {
  const digits = (e164 || "").replace(/\D/g, "");
  if (digits.length < 4) return "";
  return `(•••) •••-${digits.slice(-4)}`;
}
