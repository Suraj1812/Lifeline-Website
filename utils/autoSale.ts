/**
 * Black Friday / Cyber Monday automatic sale rules (sale id bf2026).
 * Pure rules. Twin files: functions/src/utils/autoSale.ts (server) and utils/autoSale.ts (site).
 * Keep both in step. Phase dates are LOCAL calendar dates "YYYY-MM-DD", compared as strings.
 */

export type SaleScope = "store" | "digital" | "residential";

export interface AutoSalePhase {
  id: "black-friday" | "cyber-monday";
  pill: string;
  label: string;
  /** First local date of the phase, inclusive. */
  from: string;
  /** Last local date of the phase, inclusive. */
  to: string;
  rates: Partial<Record<SaleScope, number>>;
  line: string;
  linkLabel: string;
  link: string;
  /** Copy for one local date; replaces `line` on that day. */
  lines?: Record<string, string>;
}

export interface AutoSaleConfig {
  id: "bf2026";
  enabled: boolean;
  phases: AutoSalePhase[];
  excludedProductIds: string[];
}

export const DEFAULT_AUTO_SALE: AutoSaleConfig = {
  id: "bf2026",
  enabled: true,
  excludedProductIds: [],
  phases: [
    {
      id: "black-friday",
      pill: "BLACK FRIDAY",
      label: "Black Friday 10%",
      from: "2026-11-27",
      to: "2026-11-29",
      rates: { store: 0.1 },
      line: "10% off the Lifeline store · No code needed · Ends Mon, Nov 30",
      lines: {
        "2026-11-29": "10% off the Lifeline store · No code needed · Ends tomorrow",
      },
      linkLabel: "Shop the sale →",
      link: "/store",
    },
    {
      id: "cyber-monday",
      pill: "CYBER MONDAY",
      label: "Cyber Monday 10%",
      from: "2026-11-30",
      to: "2026-11-30",
      rates: { store: 0.1, digital: 0.1, residential: 0.05 },
      line: "10% off store + digital programs · 5% off residential · Ends in {countdown}",
      linkLabel: "See offers →",
      link: "/programs",
    },
  ],
};

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const PHASE_IDS = ["black-friday", "cyber-monday"];
const SCOPES: SaleScope[] = ["store", "digital", "residential"];
const EXCLUDED_NAME = /KYH|Know Your Health|camp/i;

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function asPhase(raw: unknown): AutoSalePhase | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== "string" || !PHASE_IDS.includes(raw.id)) return null;
  if (!isText(raw.pill) || !isText(raw.label) || !isText(raw.line) || !isText(raw.linkLabel) || !isText(raw.link)) {
    return null;
  }
  if (typeof raw.from !== "string" || !DATE_KEY.test(raw.from)) return null;
  if (typeof raw.to !== "string" || !DATE_KEY.test(raw.to) || raw.to < raw.from) return null;
  if (!isObject(raw.rates)) return null;
  const rates: Partial<Record<SaleScope, number>> = {};
  for (const scope of SCOPES) {
    const rate = raw.rates[scope];
    if (rate === undefined) continue;
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0 || rate >= 1) return null;
    rates[scope] = rate;
  }
  const phase: AutoSalePhase = {
    id: raw.id as AutoSalePhase["id"],
    pill: raw.pill,
    label: raw.label,
    from: raw.from,
    to: raw.to,
    rates,
    line: raw.line,
    linkLabel: raw.linkLabel,
    link: raw.link,
  };
  if (isObject(raw.lines)) {
    const lines: Record<string, string> = {};
    for (const [key, value] of Object.entries(raw.lines)) {
      if (DATE_KEY.test(key) && isText(value)) lines[key] = value;
    }
    if (Object.keys(lines).length) phase.lines = lines;
  }
  return phase;
}

/** Stored settings over the defaults. A field that is missing or badly typed keeps its default. */
export function mergeAutoSale(raw: unknown): AutoSaleConfig {
  const base: AutoSaleConfig = {
    ...DEFAULT_AUTO_SALE,
    phases: DEFAULT_AUTO_SALE.phases.map((p) => ({ ...p, rates: { ...p.rates }, ...(p.lines ? { lines: { ...p.lines } } : {}) })),
    excludedProductIds: [...DEFAULT_AUTO_SALE.excludedProductIds],
  };
  if (!isObject(raw)) return base;
  if (typeof raw.enabled === "boolean") base.enabled = raw.enabled;
  if (Array.isArray(raw.excludedProductIds) && raw.excludedProductIds.every((v) => typeof v === "string")) {
    base.excludedProductIds = [...(raw.excludedProductIds as string[])];
  }
  if (Array.isArray(raw.phases) && raw.phases.length > 0) {
    const phases = raw.phases.map(asPhase);
    if (phases.every((p): p is AutoSalePhase => p !== null)) base.phases = phases;
  }
  return base;
}

/** The phase that covers `localDate` ("YYYY-MM-DD"), or null. Null when the sale is switched off. */
export function activePhase(cfg: AutoSaleConfig, localDate: string): AutoSalePhase | null {
  if (!cfg.enabled || !DATE_KEY.test(localDate)) return null;
  return cfg.phases.find((p) => p.from <= localDate && localDate <= p.to) ?? null;
}

function localDateInZone(zone: string, now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/**
 * The phase for an order placed at `now`: the phase on the shopper's local date, or the phase
 * that was active `endGraceMs` ago (a short grace after a phase ends; there is none at the start).
 */
export function phaseForOrderTime(cfg: AutoSaleConfig, zone: string, now: Date, endGraceMs: number): AutoSalePhase | null {
  const current = activePhase(cfg, localDateInZone(zone, now));
  if (current) return current;
  if (!(endGraceMs > 0)) return null;
  return activePhase(cfg, localDateInZone(zone, new Date(now.getTime() - endGraceMs)));
}

interface SaleItemLike {
  productId?: string;
  name?: string;
  isSubscription?: boolean;
  bundleComponents?: Array<{ productId?: string; name?: string }>;
}

function isNameOrIdExcluded(entry: { productId?: string; name?: string }, cfg: AutoSaleConfig): boolean {
  if (entry.productId && cfg.excludedProductIds.includes(entry.productId)) return true;
  return typeof entry.name === "string" && EXCLUDED_NAME.test(entry.name);
}

/** True when the sale must not touch this item (excluded id or name, subscription, or a bundle with such a part). */
export function isSaleExcluded(item: SaleItemLike, cfg: AutoSaleConfig): boolean {
  if (item.isSubscription === true) return true;
  if (isNameOrIdExcluded(item, cfg)) return true;
  return (item.bundleComponents ?? []).some((component) => isNameOrIdExcluded(component, cfg));
}

/** The discount on ONE unit, in dollars, rounded to cents. */
export function saleUnitDiscount(unitPrice: number, rate: number): number {
  return Math.round(unitPrice * rate * 100) / 100;
}

/** The discount on a line: per-unit discount times quantity, rounded to cents. */
export function saleLineDiscount(unitPrice: number, qty: number, rate: number): number {
  return Math.round(saleUnitDiscount(unitPrice, rate) * qty * 100) / 100;
}

/** The sale discount for a list of items; excluded items add nothing. */
export function saleDiscountFor(
  items: Array<SaleItemLike & { price: number; quantity: number }>,
  cfg: AutoSaleConfig,
  rate: number,
): number {
  let total = 0;
  for (const item of items) {
    if (isSaleExcluded(item, cfg)) continue;
    total += saleLineDiscount(item.price, item.quantity, rate);
  }
  return Math.round(total * 100) / 100;
}

/** A program price in cents after the sale: base - round(base * rate). */
export function programSaleCents(baseCents: number, rate: number): number {
  return baseCents - Math.round(baseCents * rate);
}

function offsetMs(zone: string, utcMs: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const n = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour") % 24, n("minute"), n("second"));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** The UTC time (ms) of local 00:00 on the day after `phase.to` in `zone`. Handles clock changes. */
export function phaseEndUtcMs(phase: AutoSalePhase, zone: string): number {
  const [y, m, d] = phase.to.split("-").map(Number);
  const wallAsUtc = Date.UTC(y, m - 1, d + 1, 0, 0, 0);
  let guess = wallAsUtc - offsetMs(zone, wallAsUtc);
  guess = wallAsUtc - offsetMs(zone, guess);
  guess = wallAsUtc - offsetMs(zone, guess);
  return guess;
}
