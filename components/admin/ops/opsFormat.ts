/** Shared formatters for the Live Ops/Status page. */

export function money(currency: string, n: number): string {
  const sym = currency === "inr" ? "₹" : "$";
  return `${sym}${Math.round(n).toLocaleString()}`;
}

export function fmtDate(isoDate: string): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate + "T00:00:00");
  return isNaN(d.getTime()) ? isoDate : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/** "2026-06" → "Jun 2026". */
export function fmtPeriod(ym: string): string {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym;
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1, 1);
  return isNaN(d.getTime()) ? ym : d.toLocaleDateString(undefined, { month: "short", year: "numeric" });
}
