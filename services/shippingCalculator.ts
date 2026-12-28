import { getZoneForZip, DEFAULT_FACILITY_ZIP } from "../constants/zipZoneMap";

export interface ShippingZoneConfig {
  facilityZip: string;
  zones: ShippingZoneRate[];
  weightSurcharge: {
    enabled: boolean;
    freeWeightLbs: number; // Weight included in base rate
    perLbRate: number; // Additional cost per lb over freeWeightLbs
  };
  freeShippingThreshold?: number; // Order subtotal for free shipping (0 = disabled)
}

export interface ShippingZoneRate {
  zone: number;
  baseRate: number;
  estimatedDays: string; // e.g. "2-3 business days"
}

export interface ShippingCalculationResult {
  zone: number | null;
  rate: number;
  estimatedDays: string;
  isFreeShipping: boolean;
  freeShippingReason?: string;
  weightSurcharge: number;
  breakdown: {
    baseRate: number;
    weightSurcharge: number;
    totalBeforeDiscount: number;
  };
}

export const DEFAULT_SHIPPING_CONFIG: ShippingZoneConfig = {
  // Single source of truth — the generated map defines the origin it was measured from.
  facilityZip: DEFAULT_FACILITY_ZIP,
  zones: [
    { zone: 1, baseRate: 5.99, estimatedDays: "1-2 business days" },
    { zone: 2, baseRate: 7.99, estimatedDays: "2-3 business days" },
    { zone: 3, baseRate: 9.99, estimatedDays: "3-4 business days" },
    { zone: 4, baseRate: 11.99, estimatedDays: "4-5 business days" },
    { zone: 5, baseRate: 13.99, estimatedDays: "5-6 business days" },
    { zone: 6, baseRate: 15.99, estimatedDays: "5-7 business days" },
    { zone: 7, baseRate: 17.99, estimatedDays: "6-8 business days" },
    { zone: 8, baseRate: 19.99, estimatedDays: "7-10 business days" },
  ],
  weightSurcharge: {
    enabled: true,
    freeWeightLbs: 2,
    perLbRate: 1.50,
  },
  freeShippingThreshold: 75, // Free shipping on orders over $75
};

/**
 * Calculate shipping cost based on customer ZIP, cart weight, and config.
 */
export function calculateShipping(
  customerZip: string,
  totalWeightLbs: number,
  subtotal: number,
  config: ShippingZoneConfig = DEFAULT_SHIPPING_CONFIG
): ShippingCalculationResult {
  const zone = getZoneForZip(customerZip);

  // If zone can't be determined, use highest zone rate
  const zoneRate = zone
    ? config.zones.find((z) => z.zone === zone)
    : config.zones[config.zones.length - 1];

  const baseRate = zoneRate?.baseRate ?? config.zones[config.zones.length - 1]?.baseRate ?? 9.99;
  const estimatedDays = zoneRate?.estimatedDays ?? "5-10 business days";

  // Calculate weight surcharge
  let weightSurcharge = 0;
  if (config.weightSurcharge.enabled && totalWeightLbs > config.weightSurcharge.freeWeightLbs) {
    const excessWeight = totalWeightLbs - config.weightSurcharge.freeWeightLbs;
    weightSurcharge = Math.round(excessWeight * config.weightSurcharge.perLbRate * 100) / 100;
  }

  const totalBeforeDiscount = Math.round((baseRate + weightSurcharge) * 100) / 100;

  // Check free shipping threshold
  let isFreeShipping = false;
  let freeShippingReason: string | undefined;

  if (config.freeShippingThreshold && config.freeShippingThreshold > 0 && subtotal >= config.freeShippingThreshold) {
    isFreeShipping = true;
    freeShippingReason = `Free shipping on orders over $${config.freeShippingThreshold}`;
  }

  return {
    zone,
    rate: isFreeShipping ? 0 : totalBeforeDiscount,
    estimatedDays,
    isFreeShipping,
    freeShippingReason,
    weightSurcharge,
    breakdown: {
      baseRate,
      weightSurcharge,
      totalBeforeDiscount,
    },
  };
}
