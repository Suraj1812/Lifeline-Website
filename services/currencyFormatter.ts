/**
 * Region-aware currency formatting.
 *
 * Auto-detects region from RegionContext (india → ₹, global → $).
 * Provides both full and abbreviated formats for analytics display.
 */

type Region = 'india' | 'global' | 'all';

let _currentRegion: Region = 'global';

/** Called by analytics pages to sync the region. */
export function setCurrencyRegion(region: Region): void {
  _currentRegion = region;
}

function getLocaleAndCurrency(): { locale: string; currency: string; symbol: string } {
  if (_currentRegion === 'india') {
    return { locale: 'en-IN', currency: 'INR', symbol: '₹' };
  }
  return { locale: 'en-US', currency: 'USD', symbol: '$' };
}

/**
 * Format currency with abbreviation for large numbers.
 * - < 1,000: "$591" / "₹591"
 * - >= 1,000: "$1.5K" / "₹1.5K"
 * - >= 100,000: "$150K" / "₹1.5L"
 * - >= 1,000,000: "$1.5M" / "₹15L"
 */
export function formatCurrency(amount: number): string {
  const { symbol } = getLocaleAndCurrency();
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (_currentRegion === 'india') {
    // Indian numbering: lakhs (L) and crores (Cr)
    if (abs >= 10_000_000) {
      return `${sign}${symbol}${(abs / 10_000_000).toFixed(1).replace(/\.0$/, '')}Cr`;
    }
    if (abs >= 100_000) {
      return `${sign}${symbol}${(abs / 100_000).toFixed(1).replace(/\.0$/, '')}L`;
    }
    if (abs >= 1_000) {
      return `${sign}${symbol}${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    }
    return `${sign}${symbol}${Math.round(abs).toLocaleString('en-IN')}`;
  }

  // US/Global numbering
  if (abs >= 1_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${symbol}${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `${sign}${symbol}${Math.round(abs).toLocaleString('en-US')}`;
}

/**
 * Format currency with full precision (no abbreviation).
 * "$1,234.56" / "₹1,234.56"
 */
export function formatCurrencyFull(amount: number): string {
  const { locale, currency } = getLocaleAndCurrency();
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Get the currency symbol for the current region.
 */
export function getCurrencySymbol(): string {
  return getLocaleAndCurrency().symbol;
}
