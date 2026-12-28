import React, { useEffect, useState } from "react";
import { Gift, Clock, Check, AlertCircle } from "lucide-react";
import { userRewardsApi } from "../../services/api";

interface VoucherSummary {
  userId: string;
  availableVoucherCount: number;
  totalEarned: number;
  totalRedeemed: number;
  lastIssuedAt: string | null;
}

interface Voucher {
  id?: string;
  voucherId?: string;
  type?: string;
  discountPercentage?: number;
  status?: string;
  earnedAs?: string;
  sourceCode?: string;
  expiresAt?: string | null;
  issuedAt?: string | null;
  redeemedOnProgramSlug?: string | null;
}

/**
 * Read-only widget for the account dashboard showing the user's referral
 * voucher rewards. Vouchers auto-apply on the user's next program enrollment.
 */
export default function MyReferralRewardsCard() {
  const [summary, setSummary] = useState<VoucherSummary | null>(null);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const [summaryRes, vouchersRes] = await Promise.all([
          userRewardsApi.getSummary(),
          userRewardsApi.listVouchers(),
        ]);
        if (cancelled) return;
        setSummary(summaryRes);
        setVouchers((vouchersRes.vouchers || []) as Voucher[]);
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "Failed to load rewards";
        setError(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="p-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">
        <AlertCircle className="w-4 h-4 inline mr-1" />
        {error}
      </div>
    );
  }

  const available = summary?.availableVoucherCount || 0;
  const totalEarned = summary?.totalEarned || 0;

  return (
    <div className="p-4 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-900/20 dark:to-gray-800">
      <div className="flex items-center gap-2 mb-3">
        <Gift className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
        <h3 className="font-semibold text-emerald-900 dark:text-emerald-100">Referral Rewards</h3>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">{available}</div>
          <div className="text-xs text-gray-600 dark:text-gray-400">Available vouchers</div>
        </div>
        <div>
          <div className="text-2xl font-bold text-gray-700 dark:text-gray-300">{totalEarned}</div>
          <div className="text-xs text-gray-600 dark:text-gray-400">Total earned</div>
        </div>
      </div>

      {available > 0 && (
        <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/30 rounded p-2 mb-3">
          <Check className="w-3 h-3 inline mr-1" />
          Vouchers will auto-apply on your next program enrollment
        </div>
      )}

      {vouchers.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          No vouchers yet. Share your referral code to earn rewards.
        </p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {vouchers.slice(0, 10).map((v) => (
            <div
              key={v.id || v.voucherId}
              className="flex items-center justify-between text-xs p-2 rounded bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
            >
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                  v.status === "available" ? "bg-emerald-100 text-emerald-700"
                  : v.status === "redeemed" ? "bg-gray-100 text-gray-700"
                  : v.status === "reserved" ? "bg-blue-100 text-blue-700"
                  : "bg-red-100 text-red-700"
                }`}>
                  {v.status}
                </span>
                <span className="text-gray-700 dark:text-gray-300">
                  {v.discountPercentage}% off · {v.earnedAs === "referrer" ? "earned" : "received"}
                </span>
              </div>
              {v.expiresAt && (
                <span className="text-gray-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(v.expiresAt).toLocaleDateString()}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
