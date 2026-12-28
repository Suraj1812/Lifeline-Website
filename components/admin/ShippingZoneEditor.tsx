import React, { useState, useEffect } from "react";
import { Save, Truck, MapPin, Calculator } from "lucide-react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { ShippingZoneConfig, DEFAULT_SHIPPING_CONFIG, calculateShipping } from "../../services/shippingCalculator";

export default function ShippingZoneEditor() {
  const [config, setConfig] = useState<ShippingZoneConfig>(DEFAULT_SHIPPING_CONFIG);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testZip, setTestZip] = useState("");
  const [testResult, setTestResult] = useState<any>(null);

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    if (!db) return;
    try {
      const docRef = doc(db, "settings", "store");
      const snap = await getDoc(docRef);
      if (snap.exists() && snap.data()?.shipping?.zoneBased) {
        setConfig(snap.data().shipping.zoneBased);
      }
    } catch (err) {
      console.error("Failed to load shipping config:", err);
    }
  };

  const saveConfig = async () => {
    if (!db) return;
    setSaving(true);
    try {
      const docRef = doc(db, "settings", "store");
      await setDoc(docRef, { shipping: { zoneBased: config } }, { merge: true });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save shipping config:", err);
    } finally {
      setSaving(false);
    }
  };

  const updateZoneRate = (zone: number, field: string, value: any) => {
    setConfig({
      ...config,
      zones: config.zones.map((z) =>
        z.zone === zone ? { ...z, [field]: value } : z
      ),
    });
  };

  const handleTestCalculation = () => {
    if (!testZip) return;
    const result = calculateShipping(testZip, 3, 50, config);
    setTestResult(result);
  };

  return (
    <div className="space-y-6">
      {/* Facility ZIP */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          <MapPin className="w-4 h-4 inline mr-1" />
          Facility ZIP Code
        </label>
        <input
          type="text"
          value={config.facilityZip}
          onChange={(e) => setConfig({ ...config, facilityZip: e.target.value })}
          maxLength={5}
          className="w-32 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
        <p className="text-xs text-gray-500 mt-1">Zones are calculated relative to this ZIP</p>
      </div>

      {/* Zone Rates Table */}
      <div>
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
          <Truck className="w-4 h-4" />
          Zone Rates
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-dark-border">
                <th className="text-left py-2 px-2 text-gray-500 font-medium">Zone</th>
                <th className="text-left py-2 px-2 text-gray-500 font-medium">Base Rate ($)</th>
                <th className="text-left py-2 px-2 text-gray-500 font-medium">Est. Delivery</th>
              </tr>
            </thead>
            <tbody>
              {config.zones.map((zone) => (
                <tr key={zone.zone} className="border-b border-gray-100 dark:border-dark-border">
                  <td className="py-2 px-2 font-medium text-gray-900 dark:text-white">
                    Zone {zone.zone}
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={zone.baseRate}
                      onChange={(e) => updateZoneRate(zone.zone, "baseRate", parseFloat(e.target.value) || 0)}
                      className="w-24 px-2 py-1 border border-gray-300 dark:border-dark-border rounded bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm focus:ring-1 focus:ring-brand-primary"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      value={zone.estimatedDays}
                      onChange={(e) => updateZoneRate(zone.zone, "estimatedDays", e.target.value)}
                      className="w-40 px-2 py-1 border border-gray-300 dark:border-dark-border rounded bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm focus:ring-1 focus:ring-brand-primary"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Weight Surcharge */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Weight Surcharge</h4>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={config.weightSurcharge.enabled}
              onChange={(e) =>
                setConfig({ ...config, weightSurcharge: { ...config.weightSurcharge, enabled: e.target.checked } })
              }
              className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
            />
            <span className="text-xs text-gray-500">Enabled</span>
          </label>
        </div>
        {config.weightSurcharge.enabled && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Free weight (lbs)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={config.weightSurcharge.freeWeightLbs}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    weightSurcharge: { ...config.weightSurcharge, freeWeightLbs: parseFloat(e.target.value) || 0 },
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
              <p className="text-xs text-gray-400 mt-1">Weight included in base rate</p>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Per lb rate ($)</label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={config.weightSurcharge.perLbRate}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    weightSurcharge: { ...config.weightSurcharge, perLbRate: parseFloat(e.target.value) || 0 },
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
              <p className="text-xs text-gray-400 mt-1">Extra cost per lb over free weight</p>
            </div>
          </div>
        )}
      </div>

      {/* Free Shipping Threshold */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Free Shipping Threshold ($)
        </label>
        <input
          type="number"
          step="5"
          min="0"
          value={config.freeShippingThreshold || 0}
          onChange={(e) => setConfig({ ...config, freeShippingThreshold: parseFloat(e.target.value) || 0 })}
          className="w-32 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
        <p className="text-xs text-gray-500 mt-1">Set to 0 to disable free shipping</p>
      </div>

      {/* Test Calculator */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
          <Calculator className="w-4 h-4" />
          Test Calculator
        </h4>
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            value={testZip}
            onChange={(e) => setTestZip(e.target.value)}
            placeholder="Enter ZIP code"
            maxLength={5}
            className="w-32 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm"
          />
          <button
            onClick={handleTestCalculation}
            className="px-4 py-2 bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-lg text-sm hover:bg-gray-200"
          >
            Calculate
          </button>
        </div>
        {testResult && (
          <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-3 text-sm space-y-1">
            <p><span className="text-gray-500">Zone:</span> {testResult.zone ?? "Unknown"}</p>
            <p><span className="text-gray-500">Rate:</span> ${testResult.rate.toFixed(2)}</p>
            <p><span className="text-gray-500">Delivery:</span> {testResult.estimatedDays}</p>
            {testResult.isFreeShipping && (
              <p className="text-green-600 font-medium">FREE SHIPPING</p>
            )}
          </div>
        )}
      </div>

      {/* Save Button */}
      <button
        onClick={saveConfig}
        disabled={saving}
        className="flex items-center gap-2 px-6 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 disabled:opacity-50 transition-colors"
      >
        <Save className="w-4 h-4" />
        {saving ? "Saving..." : saved ? "Saved!" : "Save Configuration"}
      </button>
    </div>
  );
}
