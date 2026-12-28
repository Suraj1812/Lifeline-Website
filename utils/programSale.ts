/**
 * Program prices during the automatic sale (sale id bf2026, rules in utils/autoSale.ts).
 *
 * - Digital: on a phase with a digital rate (30 Nov), a digital program other than KYH is sold at
 *   programSaleCents(base, rate). The server charges the same (functions/src/api/payments.ts).
 * - Residential: the residential rate (5%) is for display only. Staff honour it by phone.
 * Each surface takes the sale off the price it already shows.
 */
import { programSaleCents, type AutoSalePhase } from '@/utils/autoSale';
import { phaseName } from '@/hooks/useAutoSale';

/** KYH camps never take the sale (same pattern as utils/autoSale.ts). */
const EXCLUDED_NAME = /KYH|Know Your Health|camp/i;

/** "$3,450", "$975", "$1,929.50" or "975". Anything else is not a plain price. */
const DOLLAR_STRING = /^\s*\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*$/;

/** The line shown next to every residential sale price. */
export const RESIDENTIAL_SALE_CALL_LINE = 'Call +1-309-289-2150 to book at this price';
/** The same line for a residential stay that is sold online: its checkout charges the sale price. */
export const STAY_SALE_ONLINE_LINE = 'Book online today at this price';

/** The line next to a residential program's sale price: by phone, or online when it is a stay sold online. */
export function residentialSaleLine(program: object): string {
  const config = (program as { enrollmentConfig?: { stay?: unknown } }).enrollmentConfig;
  return config?.stay ? STAY_SALE_ONLINE_LINE : RESIDENTIAL_SALE_CALL_LINE;
}

export interface ProgramSaleInput {
  type?: string;
  slug?: string;
  name?: string;
  /** The price the surface shows, in dollars. */
  price: number;
}

export interface ProgramSale {
  /** The sale price in dollars, in whole cents: base - round(base * rate), as the server rounds it. */
  sale: number;
  rate: number;
  /** The reason on the pill: the phase label for digital ("Cyber Monday 10%"), "Cyber Monday 5%" for residential. */
  label: string;
}

/** The sale price of a program today, or null when the sale does not apply to it. */
export function programSalePrice(input: ProgramSaleInput, phase: AutoSalePhase | null): ProgramSale | null {
  if (!phase || !Number.isFinite(input.price) || input.price <= 0) return null;
  if ((input.slug ?? '').trim().toLowerCase() === 'kyh') return null;
  if (typeof input.name === 'string' && EXCLUDED_NAME.test(input.name)) return null;
  let rate: number;
  let label: string;
  if (input.type === 'digital') {
    rate = phase.rates.digital ?? 0;
    label = phase.label;
  } else if (input.type === 'residential') {
    rate = phase.rates.residential ?? 0;
    label = `${phaseName(phase)} ${Math.round(rate * 100)}%`;
  } else {
    return null;
  }
  if (!(rate > 0)) return null;
  const baseCents = Math.round(input.price * 100);
  const saleCents = programSaleCents(baseCents, rate);
  if (saleCents >= baseCents) return null;
  return { sale: saleCents / 100, rate, label };
}

/** A price string such as "$3,450" in dollars, or null when it is not a plain price. */
export function parseDollarString(s: string | null | undefined): number | null {
  if (typeof s !== 'string') return null;
  const match = DOLLAR_STRING.exec(s);
  if (!match) return null;
  const whole = Number(match[1].replace(/,/g, ''));
  const cents = match[2] ? Number(match[2].padEnd(2, '0')) : 0;
  const value = whole + cents / 100;
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** A sale price for display: "$877.50", or "$540" when it has no cents. */
export function formatSaleDollars(dollars: number): string {
  const cents = Math.round(dollars * 100);
  const hasCents = cents % 100 !== 0;
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}
