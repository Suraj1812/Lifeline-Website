/**
 * Preview of the store sale before its dates, on a phone, without developer tools.
 *
 *   ?sale_preview=1           preview on (this browser), today's copy
 *   ?sale_preview=2026-11-26  preview on, and the dated copy shows as on that day
 *                             (used only when the date is inside the sale's dates)
 *   ?sale_preview=off         preview off
 *
 * The choice is kept in localStorage (`ff_promo_ticker = "force:YYYY-MM-DD"`, plus
 * `ff_promo_preview_date`) and ends by itself after PREVIEW_LINK_EXPIRES_ON. The parameter is taken
 * out of the address bar so a shared link does not pass it on. Preview changes only what this
 * browser shows; it never changes what the server accepts.
 */

import { activePhase, type AutoSaleConfig, type AutoSalePhase } from '@/utils/autoSale';

export const PREVIEW_PARAM = 'sale_preview';
export const PREVIEW_KEY = 'ff_promo_ticker';
export const PREVIEW_DATE_KEY = 'ff_promo_preview_date';
/** A preview link turns preview on until this local date (the end of the Thanksgiving sale). */
export const PREVIEW_LINK_EXPIRES_ON = '2026-11-30';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const FORCE_VALUE = /^force:(\d{4}-\d{2}-\d{2})$/;

export interface PreviewStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type PreviewParam = { action: 'on'; date?: string } | { action: 'off' };

export interface PreviewState {
  isOn: boolean;
  /** The day the dated copy should use, when the link named one. */
  date: string | null;
}

const PREVIEW_OFF: PreviewState = { isOn: false, date: null };

/** "YYYY-MM-DD" that names a real day (rejects 2026-02-30). */
function isCalendarDate(value: string): boolean {
  if (!DATE_KEY.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** What a `sale_preview` value asks for; null for a value it does not understand. */
export function parsePreviewParam(raw: string | null): PreviewParam | null {
  if (raw === null) return null;
  const value = raw.trim().toLowerCase();
  if (value === '1' || value === 'on' || value === 'true') return { action: 'on' };
  if (value === 'off' || value === '0' || value === 'false') return { action: 'off' };
  if (isCalendarDate(value)) return { action: 'on', date: value };
  return null;
}

export function applyPreviewParam(param: PreviewParam, storage: PreviewStorage): void {
  if (param.action === 'off') {
    storage.removeItem(PREVIEW_KEY);
    storage.removeItem(PREVIEW_DATE_KEY);
    return;
  }
  storage.setItem(PREVIEW_KEY, `force:${PREVIEW_LINK_EXPIRES_ON}`);
  if (param.date) storage.setItem(PREVIEW_DATE_KEY, param.date);
  else storage.removeItem(PREVIEW_DATE_KEY);
}

/** Preview is on while the stored "force:" date has not passed in the shopper's calendar. */
export function readPreview(storage: PreviewStorage | null, realLocalDate: string): PreviewState {
  try {
    if (!storage || !realLocalDate) return PREVIEW_OFF;
    const match = FORCE_VALUE.exec((storage.getItem(PREVIEW_KEY) || '').trim());
    if (!match || realLocalDate > match[1]) return PREVIEW_OFF;
    const date = (storage.getItem(PREVIEW_DATE_KEY) || '').trim();
    return { isOn: true, date: isCalendarDate(date) ? date : null };
  } catch {
    return PREVIEW_OFF;
  }
}

export interface SaleDay {
  /** The automatic sale phase the page uses; null = no sale. */
  phase: AutoSalePhase | null;
  /** The day the sale copy is for: a previewed day, or the shopper's local date. */
  localDate: string;
  isPreview: boolean;
}

/**
 * The automatic sale day the page shows (hooks/useAutoSale.ts). `isStaging` is the build's
 * staging flag (services/collectionNames.ts).
 * - Staging: a dated preview drives everything, prices included, so the whole flow can be tested.
 * - Production: a dated preview never changes a price. Before the sale it shows the bar (with its
 *   Preview tag) at no rates, so no previewed price reaches the cart, checkout, till or enroll
 *   page. On a real sale day the real day wins over a stored preview.
 */
export function saleDayFor(cfg: AutoSaleConfig, realLocalDate: string, preview: PreviewState, isStaging: boolean): SaleDay {
  const realPhase = realLocalDate ? activePhase(cfg, realLocalDate) : null;
  const previewDate = preview.isOn && preview.date ? preview.date : null;
  if (!previewDate || (!isStaging && realPhase)) return { phase: realPhase, localDate: realLocalDate, isPreview: false };
  const phase = activePhase(cfg, previewDate);
  return { phase: phase && !isStaging ? { ...phase, rates: {} } : phase, localDate: previewDate, isPreview: true };
}

/** The query string without `sale_preview` ("" or "?a=b"). */
export function searchWithoutPreview(search: string): string {
  const params = new URLSearchParams(search);
  params.delete(PREVIEW_PARAM);
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** Browser only: store a `?sale_preview=` choice and take it out of the address bar. */
export function consumePreviewLink(): void {
  if (typeof window === 'undefined') return;
  let search: string;
  try {
    search = window.location.search;
    if (!new URLSearchParams(search).has(PREVIEW_PARAM)) return;
  } catch {
    return;
  }
  try {
    const parsed = parsePreviewParam(new URLSearchParams(search).get(PREVIEW_PARAM));
    if (parsed) applyPreviewParam(parsed, window.localStorage);
  } catch {
    // Storage blocked (private mode): preview simply stays off.
  }
  try {
    const { pathname, hash } = window.location;
    // Keep history.state: the router keeps its own keys there.
    window.history.replaceState(window.history.state, '', `${pathname}${searchWithoutPreview(search)}${hash}`);
  } catch {
    // Nothing else depends on the address bar change.
  }
}
