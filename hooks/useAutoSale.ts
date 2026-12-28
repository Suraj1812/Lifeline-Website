import { useEffect, useMemo, useState } from 'react';
import { useSiteSettings } from '@/contexts/SiteContentContext';
import {
  mergeAutoSale,
  phaseEndUtcMs,
  saleUnitDiscount,
  type AutoSaleConfig,
  type AutoSalePhase,
  type SaleScope,
} from '@/utils/autoSale';
import { getShopperZone, localDateIn, msUntilNextLocalMidnight } from '@/utils/localDateWindow';
import { readPreview, saleDayFor } from '@/utils/salePreview';
import { isStagingMode } from '@/services/collectionNames';

const TICK_MS = 60 * 1000;

export interface AutoSaleState {
  phase: AutoSalePhase | null;
  cfg: AutoSaleConfig;
  /** The day the sale copy is for: a previewed day, or the shopper's local date. */
  localDate: string;
  isPreview: boolean;
  /** Time to the end of the current phase; null with no phase or in preview. */
  msUntilEnd: number | null;
  rateFor(scope: SaleScope): number;
}

/** The sale's name from its pill, in title case: "BLACK FRIDAY" -> "Black Friday". */
export function phaseName(phase: AutoSalePhase): string {
  return phase.pill
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** The tag on a sale price: "−10% Black Friday". */
export function saleTag(phase: AutoSalePhase, rate: number): string {
  return `−${Math.round(rate * 100)}% ${phaseName(phase)}`;
}

/** One unit's price after the sale, with the server's per-unit rounding (utils/autoSale.ts). */
export function salePriceOf(unitPrice: number, rate: number): number {
  return Math.round((unitPrice - saleUnitDiscount(unitPrice, rate)) * 100) / 100;
}

function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function currentClock(staffEntry: boolean): { zone: string; localDate: string; now: number } {
  const now = Date.now();
  try {
    const zone = getShopperZone({ staffEntry });
    return { zone, localDate: localDateIn(zone, new Date(now)), now };
  } catch {
    return { zone: '', localDate: '', now };
  }
}

/** The automatic sale as the page needs it. Re-renders every 60 s and at local midnight. */
export function useAutoSale(options: { staffEntry?: boolean } = {}): AutoSaleState {
  const staffEntry = options.staffEntry === true;
  const { settings } = useSiteSettings();
  const [clock, setClock] = useState(() => currentClock(staffEntry));

  useEffect(() => {
    const update = () => setClock(currentClock(staffEntry));
    update();
    const interval = window.setInterval(update, TICK_MS);
    let midnight: number | undefined;
    const armMidnight = () => {
      window.clearTimeout(midnight);
      const zone = currentClock(staffEntry).zone;
      if (!zone) return;
      midnight = window.setTimeout(() => { update(); armMidnight(); }, msUntilNextLocalMidnight(zone) + 500);
    };
    armMidnight();
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      update();
      armMidnight();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(midnight);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [staffEntry]);

  const raw = settings ? (settings as { autoSale?: unknown }).autoSale : undefined;
  const cfg = useMemo(() => mergeAutoSale(raw), [raw]);

  return useMemo(() => {
    const preview = readPreview(browserStorage(), clock.localDate);
    const { phase, localDate, isPreview } = saleDayFor(cfg, clock.localDate, preview, isStagingMode);
    const msUntilEnd = phase && !isPreview && clock.zone
      ? Math.max(0, phaseEndUtcMs(phase, clock.zone) - clock.now)
      : null;
    return {
      phase,
      cfg,
      localDate,
      isPreview,
      msUntilEnd,
      rateFor: (scope: SaleScope) => phase?.rates[scope] ?? 0,
    };
  }, [cfg, clock]);
}
