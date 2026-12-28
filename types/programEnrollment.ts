/**
 * Program Enrollment Types - For tracking payment-based enrollments
 */

import type { OrderShipment } from '@/types/shipstation';

export interface ShippingAddress {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface PartnerEnrolleeData {
  name: string;
  email: string;
  phone: string;
  shippingAddress?: ShippingAddress;
  usePrimaryAddress: boolean;
}

export type StayOccupancy = 'solo' | 'pair';
export type StayPaymentPlan = 'full' | 'deposit';

/** A residential stay booking. Amounts are in cents and are set by the server from Stripe. */
export interface EnrollmentStay {
  occupancy: StayOccupancy;
  paymentPlan: StayPaymentPlan;
  totalCents: number;             // price of the stay for this booking (after a sale, if any)
  paidCents: number;              // paid online plus any balance staff marked as collected
  balanceDueCents: number;        // still owed at the institute
  saleId?: string;                // the automatic sale that lowered the total
  balanceCollectedAt?: string;
  balanceCollectedBy?: string;
  balanceMethod?: 'cash' | 'card' | 'zelle';
}

export type AttachState =
  | 'pending'
  | 'running'
  | 'done'
  | 'failed'
  | 'permanently_failed'
  | 'superseded'
  | 'needs_review'
  | 'skipped_staging';

export interface AttachRole {
  state: AttachState;
  uid?: string;
  version?: number;
  lastErrorCode?: string;
  needsReview?: boolean;
}

export interface EnrollmentAttach {
  buyer?: AttachRole;
  partner?: AttachRole;
}

export interface ProgramEnrollment {
  id: string;
  programId: string;
  programSlug: string;
  userId: string;
  userEmail: string;
  userName?: string;
  userPhone?: string;
  // E.164 numbers the app attaches to (display masked only)
  userPhoneE164?: string;
  partnerPhoneE164?: string;
  // App-account attach progress per role (absent on old rows)
  attach?: EnrollmentAttach;
  // Truthy once that role's app number has been changed (one change allowed)
  appPhoneChanged?: { buyer?: boolean; partner?: boolean };
  partnerDetailsSavedAt?: string;
  shippingAddress?: ShippingAddress;
  stripePaymentIntentId?: string;
  stripeSessionId?: string;
  /** Stripe's payment status at checkout completion ("paid", "unpaid" for a pending bank transfer). */
  stripePaymentStatus?: string;
  amountPaid: number;
  currency: string;
  enrolledAt: string;
  status: 'pending' | 'active' | 'expired' | 'cancelled' | 'refunded';
  createdAt: string;
  updatedAt: string;
  // Partner enrollment fields
  isPartnerEnrollment?: boolean;
  enrollmentGroup?: string;
  partnerEnrollee?: PartnerEnrolleeData;
  // Two-phase enrollment fields
  detailsCompleted?: boolean;    // false until post-payment form submitted
  hasPartnerOffer?: boolean;     // true if program had active 1+1 offer
  requiresShipping?: boolean;    // true if program requires shipping address
  partnerEmailSent?: boolean;    // true after partner email sent
  // Schedule info for scheduled programs
  scheduleId?: string;
  scheduleStartDate?: string;
  scheduleEndDate?: string;
  scheduleLocation?: string;
  // Residential stay booking (occupancy, payment plan, total, paid, balance)
  stay?: EnrollmentStay;
  // ShipStation integration
  shipStationOrderId?: number;
  shipStationOrderKey?: string;
  shipStationPushedAt?: string;
  shipments?: OrderShipment[];
  partnerShipStationOrderId?: number;
  partnerShipStationOrderKey?: string;
  partnerShipments?: OrderShipment[];
  // Admin counter enrollment fields
  enrolledByAdmin?: boolean;
  adminId?: string;
  adminEmail?: string;
  counterPaymentMethod?: "cash" | "upi" | "card_manual";
  kitHandedOver?: boolean;
  kitHandedOverAt?: string;
  adminNotes?: string;
  transactionRef?: string;       // UPI ref / card receipt number
  idempotencyKey?: string;
  // Refund fields (admin enrollments)
  refundedAt?: string;
  refundedBy?: string;
  refundedByEmail?: string;
  // Razorpay / India enrollment fields
  paymentGateway?: "stripe" | "razorpay" | "cash" | "upi" | "card_manual";
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  currencyPaid?: string;              // "inr" or "usd"
  amountPaidLocal?: number;           // In smallest unit (paise for INR)
  couponCode?: string;
  isIndiaEnrollment?: boolean;
  pricingSnapshot?: {
    baseUsdCents: number;
    discountType: "percentage" | "fixed";
    discountValue: number;
    finalInrPaise: number;
    fxRate: number;
    computedAt: string;               // ISO timestamp
  };
  // Coupon reservation fields
  couponReservationExpiry?: string;
  couponReservationReleased?: boolean;
  couponRedeemed?: boolean;
  couponDecrementedOnRefund?: boolean;
  // Coupon amendment audit trail
  couponAmendments?: {
    removePartnerOffer: boolean;
    removeShipping: boolean;
  };
  // Crash-safe side-effect flags
  activationCompleted?: boolean;
  confirmationEmailSent?: boolean;
  staffNotificationSent?: boolean;
  crmUpdated?: boolean;
  journeyEventCreated?: boolean;
  processingLock?: boolean;
  processingLockExpiry?: string;
  scheduleCountIncremented?: boolean;
  // Backend user account creation (Step 1.5 of finalization)
  userAccountCreated?: boolean;
  userAccountCreationFailed?: boolean;
  userAccountCreationError?: string;
  backendUserId?: string;  // Firebase Auth UID created/found by Backend
  // CRM attribution snapshot — captured at finalizeEnrollment step 4 so
  // "By Agent" breakdowns can credit the historic agent who closed the deal
  // even after the lead is reassigned later. Set when the enrollment doc
  // gets activated; never overwritten on subsequent updates.
  assignedToAtEnrollment?: string;       // care-partner ID at enrollment time
  assignedToNameAtEnrollment?: string;   // human-readable agent name snapshot
  // Self-reported "Where did you hear about us?" — captured on the success page after payment.
  // Stored here so a page reload doesn't re-prompt and the answer is never lost; also mirrored
  // to the lead for CRM/reporting.
  hearAboutUs?: string;
  hearAboutUsDetail?: string;            // free text when hearAboutUs === 'other'
  // Written by checkout and the CP portal; read by the Reach column (Care Partner vs Organic).
  cpAssociateId?: string;                // CP behind the code used at checkout
  codeType?: 'cp_code' | 'user_referral' | 'marketing' | '';
  associateId?: string;                  // CP who enrolled them through the CP portal
  enrolledByAssociate?: boolean;
}

/** Did a sale come from a Care Partner or from organic reach? Worked out by the server. */
export type ReachKind = 'care_partner' | 'organic' | 'unknown';

export interface Reach {
  kind: ReachKind;
  cpId: string | null;
  cpName: string | null;
  /** One short line shown under the label, e.g. "KYH camp" or "via friend". */
  reason: string;
  /** Every signal found, for the tooltip. */
  details: string[];
  /** "approved" when an approved monthly record decided it. */
  basis: 'approved' | 'live';
  /** The camp booking that decided Reach (no guest details). */
  camp?: ReachCamp;
}

export interface ReachCamp {
  eventTypeId: string;
  name: string;
  location?: string;
  /** When the camp happens (ms since epoch). */
  dateMs: number;
}

export interface CreateEnrollmentData {
  programId: string;
  programSlug: string;
  userId?: string;
  userEmail: string;
  userName?: string;
  userPhone?: string;
  shippingAddress?: ShippingAddress;
  stripeSessionId?: string;
  amountPaid: number;
  currency?: string;
}

export interface CheckoutSessionData {
  programId: string;
  programSlug: string;
  programName: string;
  stripePriceId?: string;
  priceInCents: number;
  userEmail?: string;
  userName?: string;
  userPhone?: string;
  userId?: string;
  successUrl: string;
  cancelUrl: string;
  // Schedule info for scheduled programs
  scheduleId?: string;
  scheduleStartDate?: string;
  scheduleEndDate?: string;
  scheduleLocation?: string;
  // Two-phase enrollment: flag only, details collected post-payment
  isPartnerOffer?: boolean;
  requiresShipping?: boolean;
  // Timezone for user account creation
  userTimezone?: string;
  // Residential stay: the two choices. The server works out the price from them.
  stayOccupancy?: StayOccupancy;
  stayPlan?: StayPaymentPlan;
}

export interface CheckoutSessionResponse {
  sessionId: string;
  url: string;
}

// Admin counter enrollment types
export interface AdminEnrollmentRequest {
  programId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  paymentMethod: "cash" | "upi" | "card_manual";
  amountPaid: number;           // smallest unit: cents (USD) or paise (INR)
  currency?: 'usd' | 'inr';
  priceOverride?: boolean;
  couponCode?: string;
  scheduleId?: string;
  kitHandedOver?: boolean;
  partnerEnrollee?: PartnerEnrolleeData;
  adminNotes?: string;
  transactionRef?: string;
  leadId?: string;
  carePartnerId?: string;
  idempotencyKey: string;
}

export interface AdminEnrollmentResponse {
  enrollmentId: string;
  leadId?: string;
  message: string;
}
