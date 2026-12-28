/**
 * Prices of a residential stay as the page shows them. Twin of the server's rule in
 * functions/src/utils/stayCheckout.ts (priceStay): keep both in step. The server alone
 * decides what is charged; this file only lets the page show the same numbers.
 */
import type { StayPricing } from '@/types/program';
import type { StayOccupancy, StayPaymentPlan } from '@/types/programEnrollment';
import { programSaleCents } from '@/utils/autoSale';

export interface StayPrice {
  /** The stay total before any sale. */
  baseCents: number;
  totalCents: number;
  chargeCents: number;
  balanceDueCents: number;
}

/** `saleRate` is the automatic sale's residential rate today (0 = no sale). */
export function priceStay(pricing: StayPricing, occupancy: StayOccupancy, plan: StayPaymentPlan, saleRate = 0): StayPrice {
  const baseCents = occupancy === 'pair' ? pricing.pairCents : pricing.soloCents;
  const totalCents = saleRate > 0 && saleRate < 1 ? programSaleCents(baseCents, saleRate) : baseCents;
  const chargeCents = plan === 'deposit' ? Math.min(pricing.depositCents, totalCents) : totalCents;
  return { baseCents, totalCents, chargeCents, balanceDueCents: totalCents - chargeCents };
}

/** "$1,929" or "$1,446.75": cents shown only when there are any. */
export function stayDollars(cents: number): string {
  const whole = cents % 100 === 0;
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  })}`;
}

/** What the second guest saves against two solo prices; 0 when the pair price is not lower. */
export function pairSavingCents(pricing: StayPricing): number {
  return Math.max(0, pricing.soloCents * 2 - pricing.pairCents);
}

/** The institute's phone number, as the rest of the site prints it. */
export const LIFELINE_PHONE = { href: 'tel:+13092892150', text: '309-289-2150' } as const;

/** "Dec 6" from "2026-12-06", in the date's own calendar day (no time zone shift). */
export function stayDay(dateKey: string, withWeekday = false): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return dateKey;
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    ...(withWeekday ? { weekday: 'short' as const } : {}),
    month: 'short',
    day: 'numeric',
  });
}
