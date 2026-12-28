import React from "react";
import { Truck, MapPin, Package } from "lucide-react";
import { ShippingCalculationResult } from "../../services/shippingCalculator";

export type ShippingMethod = "standard" | "pickup";

interface ShippingMethodSelectorProps {
  shippingResult: ShippingCalculationResult | null;
  selectedMethod: ShippingMethod;
  onSelect: (method: ShippingMethod) => void;
  loading?: boolean;
}

export default function ShippingMethodSelector({
  shippingResult,
  selectedMethod,
  onSelect,
  loading = false,
}: ShippingMethodSelectorProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">Shipping Method</h3>

      {/* Standard Shipping */}
      <label
        className={`flex items-center gap-4 p-4 border rounded-xl cursor-pointer transition-all min-w-0 ${
          selectedMethod === "standard"
            ? "border-brand-primary bg-brand-primary/5 ring-1 ring-brand-primary"
            : "border-gray-200 dark:border-dark-border hover:border-brand-primary/50"
        }`}
      >
        <input
          type="radio"
          name="shipping"
          value="standard"
          checked={selectedMethod === "standard"}
          onChange={() => onSelect("standard")}
          className="text-brand-primary focus:ring-brand-primary flex-shrink-0"
        />
        <Truck className="w-5 h-5 text-brand-primary flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-3 min-w-0">
            <span className="font-medium text-gray-900 dark:text-white">Standard Shipping</span>
            {loading ? (
              <div className="w-4 h-4 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
            ) : shippingResult ? (
              <span className="font-semibold text-gray-900 dark:text-white">
                {shippingResult.isFreeShipping ? (
                  <span className="text-green-600">FREE</span>
                ) : (
                  `$${shippingResult.rate.toFixed(2)}`
                )}
              </span>
            ) : (
              <span className="text-sm text-gray-500">Enter ZIP to calculate</span>
            )}
          </div>
          {shippingResult && (
            <div className="mt-1">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {shippingResult.estimatedDays}
                {shippingResult.zone && ` (Zone ${shippingResult.zone})`}
              </p>
              {shippingResult.isFreeShipping && shippingResult.freeShippingReason && (
                <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
                  {shippingResult.freeShippingReason}
                </p>
              )}
            </div>
          )}
        </div>
      </label>

      {/* Local Pickup */}
      <label
        className={`flex items-center gap-4 p-4 border rounded-xl cursor-pointer transition-all min-w-0 ${
          selectedMethod === "pickup"
            ? "border-brand-primary bg-brand-primary/5 ring-1 ring-brand-primary"
            : "border-gray-200 dark:border-dark-border hover:border-brand-primary/50"
        }`}
      >
        <input
          type="radio"
          name="shipping"
          value="pickup"
          checked={selectedMethod === "pickup"}
          onChange={() => onSelect("pickup")}
          className="text-brand-primary focus:ring-brand-primary flex-shrink-0"
        />
        <MapPin className="w-5 h-5 text-brand-primary flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-3 min-w-0">
            <span className="font-medium text-gray-900 dark:text-white">Local Pickup</span>
            <span className="font-semibold text-green-600">FREE</span>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Pick up at our location - ready in 1-2 business days
          </p>
        </div>
      </label>
    </div>
  );
}
