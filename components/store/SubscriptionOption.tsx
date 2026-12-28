import React, { useState } from "react";
import { RefreshCw, Check, ChevronDown } from "lucide-react";

export type SubscriptionInterval = "weekly" | "biweekly" | "monthly";

interface SubscriptionOptionProps {
  price: number;
  intervals: SubscriptionInterval[];
  selectedInterval: SubscriptionInterval | null;
  onToggle: (enabled: boolean) => void;
  onIntervalChange: (interval: SubscriptionInterval) => void;
  discountPercent?: number;
}

const intervalLabels: Record<SubscriptionInterval, string> = {
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
};

export default function SubscriptionOption({
  price,
  intervals,
  selectedInterval,
  onToggle,
  onIntervalChange,
  discountPercent = 10,
}: SubscriptionOptionProps) {
  const [isSubscription, setIsSubscription] = useState(selectedInterval !== null);
  const discountedPrice = Math.round(price * (1 - discountPercent / 100) * 100) / 100;

  const handleToggle = () => {
    const next = !isSubscription;
    setIsSubscription(next);
    onToggle(next);
    if (next && !selectedInterval && intervals.length > 0) {
      onIntervalChange(intervals[0]);
    }
  };

  return (
    <div className="border border-gray-200 dark:border-dark-border rounded-xl overflow-hidden">
      {/* One-time purchase option */}
      <label
        className={`flex items-center gap-3 p-4 cursor-pointer transition-colors ${
          !isSubscription ? "bg-brand-primary/5" : "hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
        }`}
      >
        <input
          type="radio"
          name="purchaseType"
          checked={!isSubscription}
          onChange={() => handleToggle()}
          className="text-brand-primary focus:ring-brand-primary"
        />
        <div className="flex-1">
          <span className="font-medium text-gray-900 dark:text-white">One-time purchase</span>
        </div>
        <span className="font-semibold text-gray-900 dark:text-white">${price.toFixed(2)}</span>
      </label>

      {/* Subscribe option */}
      <label
        className={`flex items-center gap-3 p-4 border-t border-gray-200 dark:border-dark-border cursor-pointer transition-colors ${
          isSubscription ? "bg-brand-primary/5" : "hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
        }`}
      >
        <input
          type="radio"
          name="purchaseType"
          checked={isSubscription}
          onChange={() => handleToggle()}
          className="text-brand-primary focus:ring-brand-primary"
        />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-brand-primary" />
            <span className="font-medium text-gray-900 dark:text-white">Subscribe & Save</span>
            <span className="text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full font-medium">
              {discountPercent}% off
            </span>
          </div>
        </div>
        <span className="font-semibold text-brand-primary">${discountedPrice.toFixed(2)}</span>
      </label>

      {/* Interval selector */}
      {isSubscription && (
        <div className="p-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bgTertiary">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Delivery frequency</p>
          <div className="flex gap-2">
            {intervals.map((interval) => (
              <button
                key={interval}
                onClick={() => onIntervalChange(interval)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  selectedInterval === interval
                    ? "bg-brand-primary text-white"
                    : "bg-white dark:bg-dark-bg text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-dark-border hover:border-brand-primary"
                }`}
              >
                {intervalLabels[interval]}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
            Cancel or modify anytime from your account
          </p>
        </div>
      )}
    </div>
  );
}
