export interface Coupon {
  id: string;
  code: string;            // Unique, uppercase, e.g. "WELCOME20"
  type: "percentage" | "fixed";  // 20% off vs $10 off
  value: number;           // 20 (for 20%) or 10 (for $10)
  minOrderAmount?: number; // Minimum subtotal to apply
  maxUses?: number;        // Total times coupon can be used (null = unlimited)
  usedCount: number;       // How many times used so far
  reservedCount?: number;  // Reservations pending payment capture
  isActive: boolean;       // Admin toggle
  expiresAt?: string;      // ISO date string (null = never)
  createdAt: string;
  createdBy: string;       // Admin user ID
  // Targeting fields
  programId?: string;                     // Lock to specific program (undefined = all programs)
  programName?: string;                   // Denormalized for display
  scope?: "all" | "programs" | "store";   // Where coupon applies (default "all")
  regionLock?: string;                    // "IN" for India-only, undefined = global
  gateway?: "stripe" | "razorpay";       // Payment routing (derived from region)
  currencyMode?: "USD" | "INR_CONVERTED"; // Pricing currency
  // Coupon amendments — override program offers when applied (India coupons only)
  removePartnerOffer?: boolean;  // Strip 1+1 partner enrollment
  removeShipping?: boolean;      // Strip kit/shipping requirement
  // Ownership — set only on coupons minted for one person (Wellness Points
  // redemption). ABSENT means unrestricted: every coupon issued before this
  // field existed has no value here and must stay usable by anyone.
  restrictedToUserId?: string;
  // Store sale (Thanksgiving THANKS10): dates are "YYYY-MM-DD" in the shopper's local time, both
  // ends inclusive. Staff-entered orders use America/Chicago. Absent on every older coupon.
  startsOn?: string;
  endsOn?: string;
  storeRegions?: string[];
  excludedProductIds?: string[];   // e.g. KYH camp places: no discount on these items
  // CP / referral code fields
  codeCategory?: "marketing" | "cp_code" | "points_redemption" | "store_sale";
  cpAssociateId?: string;
  cpAssociateName?: string;
  applicablePrograms?: string[];
}

export interface PricingSnapshot {
  baseUsdCents: number;
  discountType: "percentage" | "fixed";
  discountValue: number;
  finalInrPaise: number;
  fxRate: number;
  computedAt: string;  // ISO timestamp
}
