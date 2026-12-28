import React from "react";
import { CheckCircle, Gift, UserCheck, Tag } from "lucide-react";

interface Props {
  codeType?: "cp_code" | "user_referral" | "marketing";
  referralMode?: "tracking_only" | "discount_on_next_enrollment";
  voucherDiscountPercentage?: number;
  cpName?: string;
  /**
   * cp_code only. A Referral Partner refers clients but does not deliver
   * programs, so the enrollment path deliberately withholds them from
   * `assignedAp` — promising a Care Partner connection here would be wrong.
   */
  isReferralOnly?: boolean;
  // For cp_code paths — current-purchase discount info
  hasDiscount?: boolean;
  discountType?: "percentage" | "fixed";
  discountValue?: number;
}

/**
 * Mode-aware badge that explains exactly what happens when a referral code
 * is applied. Solves the "Coupon Applied but nothing changes" UX problem by
 * always rendering a clear, specific message.
 */
export default function ReferralCodeBadge({
  codeType,
  referralMode,
  voucherDiscountPercentage = 0,
  cpName,
  isReferralOnly,
  hasDiscount,
  discountType,
  discountValue,
}: Props) {
  // CP code path (existing behavior — has CP name + immediate discount)
  if (codeType === "cp_code") {
    return (
      <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
        <div className="flex items-start gap-2">
          <UserCheck className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-green-800 dark:text-green-200">
            {isReferralOnly ? (
              cpName ? (
                <>Referral code from <strong>{cpName}</strong> applied</>
              ) : (
                <>Referral code applied</>
              )
            ) : cpName ? (
              <>You'll be connected with <strong>{cpName}</strong> as your Care Partner</>
            ) : (
              <>You'll be connected with a Care Partner</>
            )}
            {hasDiscount && discountValue && discountValue > 0 && (
              <div className="mt-1 text-green-700 dark:text-green-300">
                <Tag className="inline w-3 h-3 mr-1" />
                {discountType === "percentage"
                  ? `${discountValue}% off applied`
                  : `$${discountValue} off applied`}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // User referral path
  if (codeType === "user_referral") {
    if (referralMode === "discount_on_next_enrollment" && voucherDiscountPercentage > 0) {
      return (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
          <div className="flex items-start gap-2">
            <Gift className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-emerald-800 dark:text-emerald-200">
              <div className="font-semibold">Referral code accepted</div>
              <div className="mt-1">
                You and your friend will both get{" "}
                <strong>{voucherDiscountPercentage}% off</strong> your next program enrollment
              </div>
            </div>
          </div>
        </div>
      );
    }

    // tracking_only (or any non-discount mode)
    return (
      <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
        <div className="flex items-start gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-emerald-800 dark:text-emerald-200">
            <div className="font-semibold">Referral code accepted</div>
            <div className="mt-1">You'll be linked to your friend's Care Partner</div>
          </div>
        </div>
      </div>
    );
  }

  // Marketing coupon or unknown — generic confirmation
  return (
    <p className="text-sm text-green-600 dark:text-green-400 flex items-center gap-1">
      <CheckCircle className="w-4 h-4" />
      Coupon applied
    </p>
  );
}
