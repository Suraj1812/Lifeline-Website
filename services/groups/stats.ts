/**
 * Score percentile + list stats over the current (filtered) contact set.
 *
 * Ontraport shows Score as `raw (percentile%)` where the percentile is the
 * contact's rank within the CURRENT list, not an absolute /100. We use the
 * cumulative "<=" method (median ~= 50%, max = 100%) on the unrounded score.
 */

import type { Lead } from "@/types/lead";

/**
 * Build a percentile function over the given lead set. The returned fn maps a
 * raw score to its percentile rank (0-100) within that set. If all scores are
 * equal (e.g. all 0), everyone ranks 100% — acceptable per spec.
 */
export function buildPercentileFn(leads: Lead[]): (score: number) => number {
  const sorted = leads.map((l) => l.score ?? 0).sort((a, b) => a - b);
  const n = sorted.length;
  return (score: number): number => {
    if (n === 0) return 0;
    // upper bound: count of scores <= score
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] <= score) lo = mid + 1;
      else hi = mid;
    }
    return Math.round((lo / n) * 100);
  };
}
