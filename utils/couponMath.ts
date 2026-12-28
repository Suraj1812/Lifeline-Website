/**
 * Store coupon arithmetic, kept identical to the server (functions/src/api/orders.ts and
 * functions/src/utils/storeCoupon.ts) so the checkout shows the discount the order will get.
 *
 * Eligible subtotal = sum of price x quantity over the items, skipping excluded products (and bundles
 * that contain one), added in cart order with no rounding in between. Percentage codes then round once to cents; fixed codes take
 * at most the eligible subtotal.
 */

export interface CouponLineItem {
  productId: string;
  price: number;
  quantity: number;
  /** A bundle is left out when any product inside it is excluded (the server does the same). */
  bundleComponents?: Array<{ productId: string }>;
}

function isExcluded(item: CouponLineItem, excluded: ReadonlySet<string>): boolean {
  if (excluded.has(item.productId)) return true;
  return (item.bundleComponents ?? []).some(component => excluded.has(component?.productId));
}

export function eligibleSubtotal(items: CouponLineItem[], excludedProductIds: readonly string[] = []): number {
  const excluded = new Set(excludedProductIds);
  if (excluded.size === 0) return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return items.reduce((sum, item) => (isExcluded(item, excluded) ? sum : sum + item.price * item.quantity), 0);
}

/** The discount for `type`/`value` on an eligible subtotal; null for a type this page cannot work out. */
export function couponDiscountFor(type: string, value: number, eligible: number): number | null {
  if (!Number.isFinite(value) || !Number.isFinite(eligible)) return null;
  if (type === 'percentage') return Math.round(eligible * (value / 100) * 100) / 100;
  if (type === 'fixed') return Math.min(value, eligible);
  return null;
}

/** A key that changes whenever the items, prices or quantities change. */
export function cartKeyOf(items: CouponLineItem[]): string {
  return items.map(i => `${i.productId}:${i.price}:${i.quantity}`).join('|');
}

/** Levenshtein distance, stopping early once it is certainly above `max`. */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      rowMin = Math.min(rowMin, row[j]);
    }
    if (rowMin > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

/** True when `typed` is close to `code` (1-2 edits) but not the code itself. Case and spaces ignored. */
export function isNearMiss(typed: string, code: string): boolean {
  const a = typed.replace(/\s+/g, '').toUpperCase();
  const b = code.replace(/\s+/g, '').toUpperCase();
  if (!a || !b || a === b || a.length < 4) return false;
  return editDistance(a, b, 2) <= 2;
}
