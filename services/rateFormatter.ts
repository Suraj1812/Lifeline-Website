/**
 * Client-side rate formatter for the campaign dashboard. Mirrors the
 * server-side rate-matrix contract in functions/src/utils/rateMatrix.ts.
 *
 * Server returns raw percentage (0..100) or null. We format per range:
 *   - null      → "—"      (no data to compute or data-integrity warning)
 *   - == 0      → "0%"
 *   - < 0.1%    → 2 decimals (e.g. "0.05%")
 *   - < 1%      → 1 decimal (e.g. "0.2%")
 *   - ≥ 1%      → integer (e.g. "2%", "50%")
 */
export function formatRate(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0%';
  if (value < 0.1) return `${value.toFixed(2)}%`;
  if (value < 1) return `${value.toFixed(1)}%`;
  return `${Math.round(value)}%`;
}
