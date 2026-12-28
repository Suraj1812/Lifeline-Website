import React from "react";
import { CreditCard, Banknote, Smartphone } from "lucide-react";

export type CheckoutPaymentMethod = "card" | "cash_on_pickup" | "zelle";

interface PaymentMethodSelectorProps {
  selectedMethod: CheckoutPaymentMethod;
  onSelect: (method: CheckoutPaymentMethod) => void;
}

export default function PaymentMethodSelector({
  selectedMethod,
  onSelect,
}: PaymentMethodSelectorProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">Payment Method</h3>

      {/* Pay Online */}
      <label
        className={`flex items-center gap-4 p-4 border rounded-xl cursor-pointer transition-all ${
          selectedMethod === "card"
            ? "border-brand-primary bg-brand-primary/5 ring-1 ring-brand-primary"
            : "border-gray-200 dark:border-dark-border hover:border-brand-primary/50"
        }`}
      >
        <input
          type="radio"
          name="paymentMethod"
          value="card"
          checked={selectedMethod === "card"}
          onChange={() => onSelect("card")}
          className="text-brand-primary focus:ring-brand-primary"
        />
        <CreditCard className="w-5 h-5 text-brand-primary flex-shrink-0" />
        <div className="flex-1">
          <span className="font-medium text-gray-900 dark:text-white">Pay Online</span>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Pay securely with your credit or debit card
          </p>
        </div>
      </label>

      {/* Pay at Pickup (Cash) */}
      <label
        className={`flex items-center gap-4 p-4 border rounded-xl cursor-pointer transition-all ${
          selectedMethod === "cash_on_pickup"
            ? "border-brand-primary bg-brand-primary/5 ring-1 ring-brand-primary"
            : "border-gray-200 dark:border-dark-border hover:border-brand-primary/50"
        }`}
      >
        <input
          type="radio"
          name="paymentMethod"
          value="cash_on_pickup"
          checked={selectedMethod === "cash_on_pickup"}
          onChange={() => onSelect("cash_on_pickup")}
          className="text-brand-primary focus:ring-brand-primary"
        />
        <Banknote className="w-5 h-5 text-brand-primary flex-shrink-0" />
        <div className="flex-1">
          <span className="font-medium text-gray-900 dark:text-white">Pay at Pickup (Cash)</span>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Pay cash when you pick up your order
          </p>
        </div>
      </label>

      {/* Pay with Zelle */}
      <label
        className={`flex items-center gap-4 p-4 border rounded-xl cursor-pointer transition-all ${
          selectedMethod === "zelle"
            ? "border-brand-primary bg-brand-primary/5 ring-1 ring-brand-primary"
            : "border-gray-200 dark:border-dark-border hover:border-brand-primary/50"
        }`}
      >
        <input
          type="radio"
          name="paymentMethod"
          value="zelle"
          checked={selectedMethod === "zelle"}
          onChange={() => onSelect("zelle")}
          className="text-brand-primary focus:ring-brand-primary"
        />
        <Smartphone className="w-5 h-5 text-brand-primary flex-shrink-0" />
        <div className="flex-1">
          <span className="font-medium text-gray-900 dark:text-white">Pay with Zelle</span>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Send payment via Zelle before pickup
          </p>
        </div>
      </label>
    </div>
  );
}
