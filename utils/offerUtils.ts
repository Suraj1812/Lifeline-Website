/**
 * Offer Utility Functions
 * Helper functions for computing offer state and visibility
 */

import { ProgramOffer, OfferDisplayState, TimeRemaining } from '../types/programOffer';

/**
 * Get time remaining until expiry date
 */
export function getTimeRemaining(expiryDate: string): TimeRemaining | null {
  const now = new Date().getTime();
  const expiry = new Date(expiryDate).getTime();
  const diff = expiry - now;

  if (diff <= 0) {
    return null;
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / (60 * 60 * 24));
  const hours = Math.floor((totalSeconds % (60 * 60 * 24)) / (60 * 60));
  const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    totalSeconds,
  };
}

/**
 * Get spots remaining for a quantity-limited offer
 */
export function getSpotsRemaining(offer: ProgramOffer): number | null {
  if (!offer.rules.quantityLimit) {
    return null;
  }
  const used = offer.rules.quantityUsed || 0;
  return Math.max(0, offer.rules.quantityLimit - used);
}

/**
 * Check if an offer is expired
 */
export function isOfferExpired(offer: ProgramOffer): boolean {
  if (offer.rules.alwaysOn) {
    return false;
  }
  if (!offer.rules.expiryDate) {
    return false;
  }
  return new Date(offer.rules.expiryDate).getTime() < Date.now();
}

/**
 * Check if an offer has exhausted its quantity
 */
export function isQuantityExhausted(offer: ProgramOffer): boolean {
  const remaining = getSpotsRemaining(offer);
  return remaining !== null && remaining <= 0;
}

/**
 * Determine urgency level based on time remaining and spots
 */
export function getUrgencyLevel(offer: ProgramOffer): 'none' | 'low' | 'medium' | 'high' {
  // Check spots
  const spotsRemaining = getSpotsRemaining(offer);
  if (spotsRemaining !== null && spotsRemaining <= 3) {
    return 'high';
  }
  if (spotsRemaining !== null && spotsRemaining <= 10) {
    return 'medium';
  }

  // Check time
  if (offer.rules.expiryDate && !offer.rules.alwaysOn) {
    const timeRemaining = getTimeRemaining(offer.rules.expiryDate);
    if (!timeRemaining) {
      return 'none';
    }
    // Less than 1 hour
    if (timeRemaining.totalSeconds < 60 * 60) {
      return 'high';
    }
    // Less than 24 hours
    if (timeRemaining.totalSeconds < 24 * 60 * 60) {
      return 'medium';
    }
    // Less than 7 days
    if (timeRemaining.days < 7) {
      return 'low';
    }
  }

  return 'none';
}

/**
 * Check if an offer should be visible
 */
export function isOfferVisible(offer: ProgramOffer): boolean {
  // Must be active
  if (!offer.isActive) {
    return false;
  }
  // Cannot be expired
  if (isOfferExpired(offer)) {
    return false;
  }
  // Cannot have exhausted quantity
  if (isQuantityExhausted(offer)) {
    return false;
  }
  return true;
}

/**
 * Compute full display state for an offer
 */
export function computeOfferState(offer: ProgramOffer): OfferDisplayState {
  const isExpired = isOfferExpired(offer);
  const quantityExhausted = isQuantityExhausted(offer);
  const spotsRemaining = getSpotsRemaining(offer);
  const timeRemaining = offer.rules.expiryDate && !offer.rules.alwaysOn
    ? getTimeRemaining(offer.rules.expiryDate)
    : null;
  const urgencyLevel = getUrgencyLevel(offer);
  const isVisible = offer.isActive && !isExpired && !quantityExhausted;

  return {
    isVisible,
    isExpired,
    isQuantityExhausted: quantityExhausted,
    spotsRemaining,
    timeRemaining,
    urgencyLevel,
  };
}

/**
 * Apply percentage discount to a price in cents
 */
export function applyDiscount(priceInCents: number, percentage: number): number {
  const discount = Math.round(priceInCents * (percentage / 100));
  return priceInCents - discount;
}

/**
 * Format time remaining as a string
 */
export function formatTimeRemaining(timeRemaining: TimeRemaining): string {
  if (timeRemaining.days > 0) {
    return `${timeRemaining.days}d ${timeRemaining.hours}h`;
  }
  if (timeRemaining.hours > 0) {
    return `${timeRemaining.hours}h ${timeRemaining.minutes}m`;
  }
  if (timeRemaining.minutes > 0) {
    return `${timeRemaining.minutes}m ${timeRemaining.seconds}s`;
  }
  return `${timeRemaining.seconds}s`;
}

/**
 * Get active offers from a list, filtered and sorted by priority
 */
export function getActiveOffers(offers: ProgramOffer[] | undefined): ProgramOffer[] {
  if (!offers || offers.length === 0) {
    return [];
  }

  return offers
    .filter(isOfferVisible)
    .sort((a, b) => {
      // Sort by urgency level first (high urgency first)
      const urgencyOrder = { high: 0, medium: 1, low: 2, none: 3 };
      const aUrgency = getUrgencyLevel(a);
      const bUrgency = getUrgencyLevel(b);
      if (urgencyOrder[aUrgency] !== urgencyOrder[bUrgency]) {
        return urgencyOrder[aUrgency] - urgencyOrder[bUrgency];
      }
      // Then by type (partner > free_kit > discount)
      const typeOrder = { partner: 0, free_kit: 1, percentage_discount: 2 };
      return typeOrder[a.type] - typeOrder[b.type];
    });
}

/**
 * Get the primary offer to display prominently
 */
export function getPrimaryOffer(offers: ProgramOffer[] | undefined): ProgramOffer | null {
  const activeOffers = getActiveOffers(offers);
  return activeOffers.length > 0 ? activeOffers[0] : null;
}
