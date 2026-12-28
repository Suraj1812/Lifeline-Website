/**
 * Program Offers Types
 * Types for promotional offers system on programs
 */

export type OfferType = 'partner' | 'free_kit' | 'percentage_discount';

export interface KitItem {
  id: string;
  name: string;
  description?: string;
  image?: string;
  icon?: string;  // Lucide icon name
}

export interface OfferRules {
  expiryDate?: string;           // ISO date string
  quantityLimit?: number;        // Total available
  quantityUsed?: number;         // Already claimed
  alwaysOn?: boolean;            // Never expires
}

export interface OfferDisplay {
  showBanner: boolean;
  showFloatingBadge: boolean;
  showInPricing: boolean;
  bannerPosition: 'below_hero' | 'above_cta';
  badgePosition: 'top_right' | 'bottom_right' | 'bottom_left';
}

export interface ProgramOffer {
  id: string;
  type: OfferType;
  title: string;
  description: string;
  shortLabel?: string;           // For badges: "1+1 FREE"

  // Type-specific fields
  partnerDetails?: {
    buyQuantity: number;
    getQuantity: number;
    getDescription?: string;     // e.g., "for your partner or friend"
  };
  kitItems?: KitItem[];
  discountPercentage?: number;
  discountCode?: string;

  rules: OfferRules;
  display: OfferDisplay;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// Computed state for display purposes
export interface OfferDisplayState {
  isVisible: boolean;
  isExpired: boolean;
  isQuantityExhausted: boolean;
  spotsRemaining: number | null;
  timeRemaining: TimeRemaining | null;
  urgencyLevel: 'none' | 'low' | 'medium' | 'high';
}

export interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

// Helper type for creating offers
export type ProgramOfferInput = Omit<ProgramOffer, 'id' | 'createdAt' | 'updatedAt'>;

// Offer type metadata for UI
export interface OfferTypeInfo {
  type: OfferType;
  label: string;
  icon: string;
  description: string;
}

export const OFFER_TYPES: OfferTypeInfo[] = [
  {
    type: 'partner',
    label: 'Partner Offer',
    icon: 'users',
    description: 'Buy one, get one for a partner or friend',
  },
  {
    type: 'free_kit',
    label: 'Free Kit',
    icon: 'gift',
    description: 'Include free items with enrollment',
  },
  {
    type: 'percentage_discount',
    label: 'Percentage Discount',
    icon: 'percent',
    description: 'Percentage off enrollment price',
  },
];

// Create a new offer with defaults
export function createDefaultOffer(type: OfferType): ProgramOfferInput {
  const base = {
    type,
    title: '',
    description: '',
    shortLabel: '',
    rules: {
      alwaysOn: true,
    },
    display: {
      showBanner: true,
      showFloatingBadge: true,
      showInPricing: true,
      bannerPosition: 'below_hero' as const,
      badgePosition: 'bottom_right' as const,
    },
    isActive: true,
  };

  switch (type) {
    case 'partner':
      return {
        ...base,
        title: 'Bring a Partner',
        description: 'Enroll with a friend or family member',
        shortLabel: '1+1 FREE',
        partnerDetails: {
          buyQuantity: 1,
          getQuantity: 1,
          getDescription: 'for your partner or friend',
        },
      };
    case 'free_kit':
      return {
        ...base,
        title: 'Free Wellness Kit',
        description: 'Get a complimentary kit with your enrollment',
        shortLabel: 'FREE KIT',
        kitItems: [],
      };
    case 'percentage_discount':
      return {
        ...base,
        title: 'Special Discount',
        description: 'Limited time offer',
        shortLabel: '20% OFF',
        discountPercentage: 20,
      };
    default:
      return base;
  }
}
