/**
 * Height of the sale strip above the navbar, in pixels: the `--promo-ticker-h` variable that
 * components/promos/PromoTicker.tsx sets on <html> while it shows. 0 when there is no strip,
 * so scroll offsets that add it behave exactly as before outside the sale.
 */
export function promoTickerHeight(): number {
  try {
    if (typeof document === 'undefined') return 0;
    const value = getComputedStyle(document.documentElement).getPropertyValue('--promo-ticker-h');
    const px = parseFloat(value);
    return Number.isFinite(px) && px > 0 ? px : 0;
  } catch {
    return 0;
  }
}
