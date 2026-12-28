import { useState, useEffect } from "react";
import type { ShippingZoneConfig } from "./shippingCalculator";
import { doc, onSnapshot } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";

const isStagingMode = import.meta.env.VITE_STAGING_MODE === "true";
const SETTINGS_DOC_PATH = isStagingMode ? "staging_settings/store" : "settings/store";

interface StorePaymentSettings {
  taxEnabled: boolean;
  taxRate: number; // percentage, e.g. 8.25
  currency: string;
  currencySymbol: string;
}

interface StoreShippingSettings {
  freeShippingEnabled: boolean;
  freeShippingThreshold: number;
  flatRateEnabled: boolean;
  flatRateAmount: number;
  localPickupEnabled: boolean;
  localPickupAddress: string;
  /**
   * Zone-based rates — the mode checkout actually uses. It was already being SAVED by the
   * admin Settings page but never read by anything, so editing zone rates or the free-
   * shipping threshold there had no effect on what a customer was charged.
   *
   * Optional: when absent or malformed, the checkout falls back to DEFAULT_SHIPPING_CONFIG.
   * The top-level freeShipping* fields above belong to the FLAT-RATE mode and are unrelated;
   * on production flatRateEnabled is false, which is why those read 0/false.
   */
  zoneBased?: ShippingZoneConfig;
}

interface StoreSettingsData {
  payment: StorePaymentSettings;
  shipping: StoreShippingSettings;
}

const DEFAULT_PAYMENT: StorePaymentSettings = {
  taxEnabled: true,
  taxRate: 8.25,
  currency: "USD",
  currencySymbol: "$",
};

const DEFAULT_SHIPPING: StoreShippingSettings = {
  freeShippingEnabled: true,
  freeShippingThreshold: 75,
  flatRateEnabled: true,
  flatRateAmount: 5.99,
  localPickupEnabled: true,
  localPickupAddress: "",
};

export function useStoreSettings() {
  const [payment, setPayment] = useState<StorePaymentSettings>(DEFAULT_PAYMENT);
  const [shipping, setShipping] = useState<StoreShippingSettings>(DEFAULT_SHIPPING);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setLoading(false);
      return;
    }

    const docRef = doc(db, SETTINGS_DOC_PATH);
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.payment) {
            setPayment({ ...DEFAULT_PAYMENT, ...data.payment });
          }
          if (data.shipping) {
            setShipping({ ...DEFAULT_SHIPPING, ...data.shipping });
          }
        }
        setLoading(false);
      },
      (error) => {
        console.error("Error listening to store settings:", error);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const taxRate = payment.taxEnabled ? payment.taxRate / 100 : 0;

  return {
    taxEnabled: payment.taxEnabled,
    taxRate, // decimal, e.g. 0.0825
    taxRatePercent: payment.taxRate, // percentage, e.g. 8.25
    currency: payment.currency,
    currencySymbol: payment.currencySymbol,
    shipping,
    loading,
  };
}
