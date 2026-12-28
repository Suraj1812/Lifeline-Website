import type { PromoTickerSettings } from '@/types/siteContent';
import { isInDateWindow } from '@/utils/localDateWindow';
import type { PreviewState } from '@/utils/salePreview';

/**
 * When the sale strip and its reminders show (hooks/usePromoTicker.ts). Everything fails closed:
 * a bad shape, `enabled: false` or `autoPaused: true` mean nothing shows, preview or not.
 */

export function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string');
}

/** The settings value when it has a usable shape, otherwise null. */
export function asPromoTicker(value: unknown): PromoTickerSettings | null {
  if (!value || typeof value !== 'object') return null;
  const t = value as Record<string, unknown>;
  if (typeof t.enabled !== 'boolean') return null;
  if (t.autoPaused !== undefined && typeof t.autoPaused !== 'boolean') return null;
  if (typeof t.code !== 'string' || !t.code.trim()) return null;
  if (typeof t.startsOn !== 'string' || typeof t.endsOn !== 'string') return null;
  if (t.excludedProductIds !== undefined && !isStringList(t.excludedProductIds)) return null;
  if (t.link !== undefined && typeof t.link !== 'string') return null;
  if (t.lines !== undefined && (typeof t.lines !== 'object' || t.lines === null)) return null;
  if (t.percentOff !== undefined && (typeof t.percentOff !== 'number' || !(t.percentOff > 0 && t.percentOff <= 100))) {
    return null;
  }
  return value as PromoTickerSettings;
}

export interface TickerDecision {
  isActive: boolean;
  /** Showing only because of preview, or with a previewed day: the strip says "Preview". */
  isPreview: boolean;
  /** The day whose copy to show: the previewed day when there is one, else today. */
  displayDate: string;
}

export function decideTicker(
  ticker: PromoTickerSettings | null,
  realLocalDate: string,
  preview: PreviewState,
): TickerDecision {
  const off: TickerDecision = { isActive: false, isPreview: false, displayDate: realLocalDate };
  if (!ticker || ticker.enabled !== true || ticker.autoPaused === true || !realLocalDate) return off;
  const isRealWindow = isInDateWindow(realLocalDate, ticker.startsOn, ticker.endsOn);
  if (!isRealWindow && !preview.isOn) return off;
  const previewDate =
    preview.isOn && preview.date && isInDateWindow(preview.date, ticker.startsOn, ticker.endsOn) ? preview.date : null;
  return {
    isActive: true,
    isPreview: preview.isOn && (!isRealWindow || previewDate !== null),
    displayDate: previewDate ?? realLocalDate,
  };
}

/** The strip's segments for a day: that day's lines, otherwise the default lines. */
export function segmentsFor(ticker: PromoTickerSettings, date: string): string[] {
  const lines = ticker.lines ?? {};
  const forDay = lines[date];
  const chosen = isStringList(forDay) && forDay.length ? forDay : isStringList(lines.default) ? lines.default : [];
  return chosen.map(s => s.trim()).filter(Boolean);
}

/** Copies of the line in each half of the scrolling track: always at least 1. */
export const MAX_TICKER_COPIES = 8;

/**
 * How many copies fill `available` pixels when one copy is `copyWidth` wide, capped at
 * MAX_TICKER_COPIES. It depends only on the window width and one copy's width, never on how many
 * copies are on screen now, so re-measuring after an update gives the same answer.
 */
export function tickerCopies(available: number, copyWidth: number): number {
  if (!(available > 0) || !(copyWidth > 0)) return 1;
  return Math.min(MAX_TICKER_COPIES, Math.max(1, Math.ceil(available / copyWidth)));
}
