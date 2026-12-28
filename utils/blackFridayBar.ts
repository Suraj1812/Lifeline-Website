import type { AutoSalePhase } from '@/utils/autoSale';

/**
 * The Black Friday bar's offer line (components/promos/PromoTicker.tsx). Pure, so the site's
 * node tests can load it without the page's React and Firebase imports.
 */

const COUNTDOWN_TOKEN = '{countdown}';
const ENDS_IN_COUNTDOWN = `Ends in ${COUNTDOWN_TOKEN}`;
const PREVIEW_ENDS = 'Ends tonight at midnight';

/** "5h 12m", or "12m" under an hour. Rounds up to the minute, so the last minute reads "1m", never "0m". */
export function formatCountdown(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/**
 * The bar's offer line: the copy for `localDate` if the phase has one, else its default line, with
 * `{countdown}` filled from `msUntilEnd`. In preview (`msUntilEnd` null) there is no real clock,
 * so "Ends in {countdown}" reads "Ends tonight at midnight".
 */
export function blackFridayLine(phase: AutoSalePhase, localDate: string, msUntilEnd: number | null): string {
  const line = phase.lines?.[localDate] ?? phase.line;
  if (!line.includes(COUNTDOWN_TOKEN)) return line;
  if (msUntilEnd === null) {
    return line.split(ENDS_IN_COUNTDOWN).join(PREVIEW_ENDS).split(COUNTDOWN_TOKEN).join('midnight');
  }
  return line.split(COUNTDOWN_TOKEN).join(formatCountdown(msUntilEnd));
}
