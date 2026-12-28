/**
 * Razorpay frontend service — script loading, checkout modal, API wrappers
 */

import { apiRequest } from '@/services/api';

// Razorpay switched off 2026-12-03 (not used). Kept for reference only.
// Only checkCoupon (used by the Stripe checkout) stays live in this file.
// // Types
// interface RazorpayOrderResponse {
//   razorpayOrderId: string;
//   amountINRPaise: number;
//   keyId: string;
//   enrollmentId: string;
//   programName: string;
// }
//
// interface RazorpayPaymentResponse {
//   razorpay_order_id: string;
//   razorpay_payment_id: string;
//   razorpay_signature: string;
// }
//
// interface RazorpayVerifyResponse {
//   success: boolean;
//   enrollmentId: string;
// }
//
// interface CreateOrderData {
//   programId: string;
//   programSlug: string;
//   programName: string;
//   couponCode: string;
//   scheduleId?: string;
//   scheduleStartDate?: string;
//   scheduleEndDate?: string;
//   scheduleLocation?: string;
//   isPartnerOffer?: boolean;
//   requiresShipping?: boolean;
//   userName?: string;
//   userEmail?: string;
//   userPhone?: string;
//   journeySessionId?: string;
// }
//
// let scriptLoaded = false;
//
// /** Load Razorpay checkout.js script */
// export function loadRazorpayScript(): Promise<void> {
//   if (scriptLoaded) return Promise.resolve();
//   return new Promise((resolve, reject) => {
//     const script = document.createElement('script');
//     script.src = 'https://checkout.razorpay.com/v1/checkout.js';
//     script.onload = () => { scriptLoaded = true; resolve(); };
//     script.onerror = () => reject(new Error('Failed to load Razorpay SDK'));
//     document.body.appendChild(script);
//   });
// }
//
// /** Open Razorpay checkout modal */
// export function openRazorpayCheckout(options: {
//   keyId: string;
//   amountPaise: number;
//   orderId: string;
//   programName: string;
//   userEmail?: string;
//   userPhone?: string;
//   userName?: string;
// }): Promise<RazorpayPaymentResponse> {
//   return new Promise((resolve, reject) => {
//     const rzp = new (window as any).Razorpay({
//       key: options.keyId,
//       amount: options.amountPaise,
//       currency: 'INR',
//       name: 'Lifeline',
//       description: options.programName,
//       order_id: options.orderId,
//       prefill: {
//         email: options.userEmail || '',
//         contact: options.userPhone || '',
//         name: options.userName || '',
//       },
//       theme: { color: '#10B981' },
//       handler: (response: RazorpayPaymentResponse) => resolve(response),
//       modal: {
//         ondismiss: () => reject(new Error('Payment cancelled by user')),
//       },
//     });
//     rzp.on('payment.failed', (response: any) => {
//       reject(new Error(response.error?.description || 'Payment failed'));
//     });
//     rzp.open();
//   });
// }
//
// /** API: Create Razorpay order */
// export async function createRazorpayOrder(data: CreateOrderData): Promise<RazorpayOrderResponse> {
//   return apiRequest<RazorpayOrderResponse>('/razorpay/create-order', {
//     method: 'POST',
//     body: data,
//   });
// }
//
// /** API: Verify Razorpay payment */
// export async function verifyRazorpayPayment(data: {
//   razorpay_order_id: string;
//   razorpay_payment_id: string;
//   razorpay_signature: string;
//   enrollmentId: string;
// }): Promise<RazorpayVerifyResponse> {
//   return apiRequest<RazorpayVerifyResponse>('/razorpay/verify-payment', {
//     method: 'POST',
//     body: data,
//   });
// }
//

/** API: Check coupon (no auth required) */
export async function checkCoupon(code: string, context?: 'program_enrollment' | 'store', programId?: string): Promise<{
  exists: boolean;
  requiresPhoneVerification?: boolean;
  region?: string;
  amendments?: { removePartnerOffer: boolean; removeShipping: boolean };
  codeType?: "cp_code" | "user_referral" | "marketing";
  cpAssociateId?: string;
  cpAssociateName?: string;
  referrerUserId?: string;
  // NEW: referral config fields
  referralMode?: "tracking_only" | "discount_on_next_enrollment";
  voucherDiscountPercentage?: number;
  hasDiscount?: boolean;
  discountType?: "percentage" | "fixed";
  discountValue?: number;
  /** cp_code only — true when the partner refers but is not assigned as Care Partner. */
  isReferralOnly?: boolean;
  errorMessage?: string;
}> {
  return apiRequest<{
    exists: boolean;
    requiresPhoneVerification?: boolean;
    region?: string;
    amendments?: { removePartnerOffer: boolean; removeShipping: boolean };
    codeType?: "cp_code" | "user_referral" | "marketing";
    cpAssociateId?: string;
    cpAssociateName?: string;
    referrerUserId?: string;
    referralMode?: "tracking_only" | "discount_on_next_enrollment";
    voucherDiscountPercentage?: number;
    hasDiscount?: boolean;
    discountType?: "percentage" | "fixed";
    discountValue?: number;
    isReferralOnly?: boolean;
    errorMessage?: string;
  }>('/coupons/check', {
    method: 'POST',
    body: { code, context, ...(programId && { programId }) },
  });
}

// Razorpay switched off 2026-12-03 (not used). Kept for reference only.
// /** API: Validate coupon with phone verification */
// export async function validateIndiaCoupon(code: string, programId: string, verifiedPhone?: string): Promise<{
//   valid: boolean;
//   error?: string;
//   discount?: number;
//   gateway?: string;
//   currency?: string;
//   amountINRPaise?: number;
//   pricingSnapshot?: {
//     baseUsdCents: number;
//     discountType: 'percentage' | 'fixed';
//     discountValue: number;
//     finalInrPaise: number;
//     fxRate: number;
//     computedAt: string;
//   };
//   amendments?: { removePartnerOffer: boolean; removeShipping: boolean };
// }> {
//   return apiRequest<{
//     valid: boolean;
//     error?: string;
//     discount?: number;
//     gateway?: string;
//     currency?: string;
//     amountINRPaise?: number;
//     pricingSnapshot?: {
//       baseUsdCents: number;
//       discountType: 'percentage' | 'fixed';
//       discountValue: number;
//       finalInrPaise: number;
//       fxRate: number;
//       computedAt: string;
//     };
//     amendments?: { removePartnerOffer: boolean; removeShipping: boolean };
//   }>('/coupons/validate', {
//     method: 'POST',
//     body: { code, programId, context: 'program_enrollment', ...(verifiedPhone && { verifiedPhone }) },
//   });
// }
