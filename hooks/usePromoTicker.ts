import { useEffect, useMemo, useState } from 'react';
import { useSiteSettings } from '@/contexts/SiteContentContext';
import type { PromoTickerSettings } from '@/types/siteContent';
import { getShopperZone, localDateIn, msUntilNextLocalMidnight } from '@/utils/localDateWindow';
import { asPromoTicker, decideTicker, segmentsFor } from '@/utils/promoTickerRules';
import { consumePreviewLink, readPreview } from '@/utils/salePreview';

/**
 * The store sale strip and its reminders (Thanksgiving sale, plan F3).
 *
 * Source: `promoTicker` in the site settings. A copy is kept in localStorage so a returning visitor's
 * first frame already has the strip (no 36px jump when settings arrive). Once settings load they win,
 * and they are fetched again every 5 minutes while the page is open, so switching the sale off
 * (`enabled: false` or `autoPaused: true`) reaches open pages. Everything fails closed.
 *
 * Preview: `?sale_preview=1` / `?sale_preview=YYYY-MM-DD` / `?sale_preview=off` (utils/salePreview.ts).
 * Preview opens the dates only; it never overrides `enabled: false` or `autoPaused: true`.
 */

const CACHE_KEY = 'lifeline_promo_ticker_v1';
const RECHECK_MS = 60 * 1000;
const REFETCH_AFTER_MS = 5 * 60 * 1000;
const DEFAULT_PERCENT_OFF = 10;
const DEFAULT_SALE_NAME = 'Store Sale';
const INTERNAL_LINK = /^\/[^/]/;

// A preview link is read once, when the page loads, before anything renders.
consumePreviewLink();

interface CachedTicker {
  savedAt: number;
  ticker: PromoTickerSettings;
}

// Shared by every mounted copy of the hook, so settings are fetched again once, not once per user.
let lastSettingsSeenAt = 0;
let lastRefetchAt = 0;

function readCache(): CachedTicker | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const entry = parsed as { savedAt?: unknown; ticker?: unknown };
    const ticker = asPromoTicker(entry.ticker);
    if (!ticker || typeof entry.savedAt !== 'number') return null;
    return { savedAt: entry.savedAt, ticker };
  } catch {
    return null;
  }
}

function writeCache(ticker: PromoTickerSettings | null): void {
  try {
    if (ticker) localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), ticker }));
    else localStorage.removeItem(CACHE_KEY);
  } catch {
    // Storage can be blocked (private mode); the strip then simply waits for settings.
  }
}

function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function currentClock(staffEntry: boolean): { zone: string; localDate: string } {
  try {
    const zone = getShopperZone({ staffEntry });
    return { zone, localDate: localDateIn(zone) };
  } catch {
    return { zone: '', localDate: '' };
  }
}

/**
 * Keeps the shopper's local date current (every 60 s, at local midnight and when the tab returns)
 * and asks for fresh settings on those same checks.
 */
function useLocalClock(staffEntry: boolean, maybeRefetch: () => void) {
  const [clock, setClock] = useState(() => currentClock(staffEntry));

  useEffect(() => {
    const update = () => setClock(prev => {
      const next = currentClock(staffEntry);
      return prev.zone === next.zone && prev.localDate === next.localDate ? prev : next;
    });
    update();
    const interval = window.setInterval(() => {
      update();
      if (document.visibilityState === 'visible') maybeRefetch();
    }, RECHECK_MS);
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
      maybeRefetch();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(midnight);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [staffEntry, maybeRefetch]);

  return clock;
}

export interface PromoTickerState {
  /** Strip and reminders should show: enabled, not auto-paused, and inside the dates or previewing. */
  isActive: boolean;
  /** Showing because of a preview link (or with a previewed day): the strip says "Preview". */
  isPreview: boolean;
  code: string;
  /** Where the strip links: an internal path, otherwise "/store". */
  link: string;
  /** The day's segments (`lines[day]` or `lines.default`); each may contain `{code}`. */
  segments: string[];
  startsOn: string;
  endsOn: string;
  excludedProductIds: string[];
  percentOff: number;
  /** The sale's name for the store heading and reminders ("Holiday Sale"). */
  name: string;
  /** The day the copy is for (a previewed day, or the shopper's local date). */
  localDate: string;
}

const INACTIVE: PromoTickerState = {
  isActive: false,
  isPreview: false,
  code: '',
  name: DEFAULT_SALE_NAME,
  link: '/store',
  segments: [],
  startsOn: '',
  endsOn: '',
  excludedProductIds: [],
  percentOff: DEFAULT_PERCENT_OFF,
  localDate: '',
};

export function usePromoTicker(options: { staffEntry?: boolean } = {}): PromoTickerState {
  const staffEntry = options.staffEntry === true;
  const { settings, refetch } = useSiteSettings();
  const [cached] = useState(readCache);

  // `settings` is null only until the first load; a later refetch keeps the previous value meanwhile,
  // so the strip never blinks off while settings reload.
  const ticker = settings ? asPromoTicker(settings.promoTicker) : cached?.ticker ?? null;

  // Settings are the truth once loaded: keep the local copy in step (removed when there is none).
  useEffect(() => {
    if (!settings) return;
    lastSettingsSeenAt = Date.now();
    writeCache(asPromoTicker(settings.promoTicker));
  }, [settings]);

  // Settings older than 5 minutes are fetched again (the provider's own cache also lasts 5 minutes).
  const maybeRefetch = useMemo(() => () => {
    const now = Date.now();
    if (now - lastSettingsSeenAt < REFETCH_AFTER_MS || now - lastRefetchAt < REFETCH_AFTER_MS) return;
    lastRefetchAt = now;
    refetch().catch(() => { /* the provider already falls back and logs */ });
  }, [refetch]);

  const { localDate } = useLocalClock(staffEntry, maybeRefetch);

  return useMemo(() => {
    try {
      const decision = decideTicker(ticker, localDate, readPreview(browserStorage(), localDate));
      if (!ticker || !decision.isActive) return { ...INACTIVE, localDate };
      const link = typeof ticker.link === 'string' && INTERNAL_LINK.test(ticker.link) ? ticker.link : '/store';
      return {
        isActive: true,
        isPreview: decision.isPreview,
        code: ticker.code.trim().toUpperCase(),
        link,
        segments: segmentsFor(ticker, decision.displayDate),
        startsOn: ticker.startsOn,
        endsOn: ticker.endsOn,
        excludedProductIds: ticker.excludedProductIds ?? [],
        percentOff: ticker.percentOff ?? DEFAULT_PERCENT_OFF,
        name: typeof ticker.name === 'string' && ticker.name.trim() ? ticker.name.trim() : DEFAULT_SALE_NAME,
        localDate: decision.displayDate,
      };
    } catch {
      return { ...INACTIVE, localDate };
    }
  }, [ticker, localDate]);
}

export interface PromoSaleState {
  inWindow: boolean;
  code: string;
  excludedProductIds: string[];
  percentOff: number;
  endsOn: string;
  name: string;
}

/** The sale as the reminders need it (cart drawer, product page, store heading, checkout). */
export function usePromoSale(options: { staffEntry?: boolean } = {}): PromoSaleState {
  const { isActive, code, excludedProductIds, percentOff, endsOn, name } = usePromoTicker(options);
  return useMemo(
    () => ({ inWindow: isActive && !!code, code, excludedProductIds, percentOff, endsOn, name }),
    [isActive, code, excludedProductIds, percentOff, endsOn, name],
  );
}
