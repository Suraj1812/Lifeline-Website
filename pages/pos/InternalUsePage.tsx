import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, Package, Check, AlertCircle, ChefHat, Beaker, PackageX, HelpCircle, Plus, Minus, Trash2 } from "lucide-react";
import { usePOS } from "../../contexts/POSContext";
import { useAuth } from "../../contexts/AuthContext";
import { firestoreInventoryApi } from "../../services/firestoreInventory";
import { firestoreOrdersApi } from "../../services/firestoreOrders";

const INTERNAL_USE_REASONS = [
  { value: "Kitchen/Cooking", label: "Kitchen/Cooking", icon: ChefHat, color: "orange" },
  { value: "Sample", label: "Sample/Testing", icon: Beaker, color: "purple" },
  { value: "Damaged", label: "Damaged", icon: PackageX, color: "red" },
  { value: "Other", label: "Other", icon: HelpCircle, color: "gray" },
];

export default function InternalUsePage() {
  const navigate = useNavigate();
  const { items, itemCount, clearCart, internalUseReason, setInternalUseReason, removeItem, updateQuantity } = usePOS();
  const { user, hasAnyAdminRole, loading: authLoading } = useAuth();
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Redirect to admin login if not authenticated or not an admin
  React.useEffect(() => {
    if (!authLoading && (!user || !hasAnyAdminRole)) {
      navigate("/admin/login");
    }
  }, [user, hasAnyAdminRole, authLoading, navigate]);

  React.useEffect(() => {
    if (itemCount === 0 && !success) {
      navigate("/pos/internal-scan");
    }
  }, [itemCount, success, navigate]);

  // Show loading while checking auth
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-dark-bg">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Not authenticated
  if (!user || !hasAnyAdminRole) {
    return null;
  }

  const handleSubmit = async () => {
    if (!internalUseReason) {
      setError("Please select a reason for internal use");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Create internal use order for tracking
      const orderData: any = {
        items: items.map((item) => ({
          productId: item.productId,
          name: item.name,
          quantity: item.quantity,
          price: 0, // Internal use has no cost
          barcode: item.barcode,
        })),
        customerName: "Internal Use",
        customerEmail: "",
        subtotal: 0,
        tax: 0,
        total: 0,
        paymentMethod: "cash",
        paymentStatus: "paid",
        orderType: "internal_use",
        staffId: user?.uid || "",
        internalUseReason,
      };
      // Only add notes if not empty
      if (notes && notes.trim()) {
        orderData.notes = notes.trim();
      }
      const order = await firestoreOrdersApi.create(orderData);

      // Record internal use for each item
      for (const item of items) {
        await firestoreInventoryApi.recordInternalUse(
          item.productId,
          item.quantity,
          internalUseReason,
          user?.uid || "",
          user?.displayName,
          notes || undefined
        );
      }

      clearCart();
      setSuccess(true);
    } catch (err: any) {
      console.error("Internal use error:", err);
      setError(err.message || "Failed to record internal use");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gray-100 dark:bg-dark-bg py-8">
        <div className="max-w-md mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-lg p-8 text-center"
          >
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
              <Check className="w-8 h-8 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              Internal Use Recorded
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Inventory has been updated successfully.
            </p>
            <button
              onClick={() => navigate("/pos/internal-scan")}
              className="px-6 py-3 bg-brand-primary text-white rounded-lg font-semibold hover:bg-opacity-90"
            >
              Continue Scanning
            </button>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-dark-bg">
      {/* Header */}
      <div className="bg-amber-500 text-white shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/pos/internal-scan")}
              className="p-2 hover:bg-white/20 rounded-full transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h1 className="text-xl font-bold">Internal Use</h1>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg"
          >
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <p className="text-red-600 dark:text-red-400">{error}</p>
          </motion.div>
        )}

        {/* Items Summary with Edit Controls */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
            Items ({itemCount})
          </h2>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {items.map((item) => (
              <div
                key={item.productId}
                className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-dark-border last:border-0"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Package className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  <span className="text-gray-900 dark:text-white truncate">{item.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  {/* Quantity Controls */}
                  <div className="flex items-center gap-1 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg">
                    <button
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="p-1.5 hover:bg-gray-200 dark:hover:bg-dark-bg rounded-l-lg transition-colors"
                    >
                      <Minus className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium text-gray-900 dark:text-white">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      disabled={item.quantity >= item.maxStock}
                      className="p-1.5 hover:bg-gray-200 dark:hover:bg-dark-bg rounded-r-lg transition-colors
                               disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                    </button>
                  </div>
                  {/* Remove Button */}
                  <button
                    onClick={() => removeItem(item.productId)}
                    className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Reason Selection */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
            Reason for Internal Use *
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {INTERNAL_USE_REASONS.map((reason) => {
              const Icon = reason.icon;
              const isSelected = internalUseReason === reason.value;
              return (
                <button
                  key={reason.value}
                  onClick={() => setInternalUseReason(reason.value)}
                  className={`p-4 rounded-xl border-2 transition-all ${
                    isSelected
                      ? `border-${reason.color}-500 bg-${reason.color}-50 dark:bg-${reason.color}-900/20`
                      : "border-gray-200 dark:border-dark-border hover:border-gray-300"
                  }`}
                >
                  <Icon
                    className={`w-6 h-6 mx-auto mb-2 ${
                      isSelected ? `text-${reason.color}-500` : "text-gray-400"
                    }`}
                  />
                  <p
                    className={`text-sm font-medium ${
                      isSelected ? `text-${reason.color}-600` : "text-gray-600 dark:text-gray-400"
                    }`}
                  >
                    {reason.label}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Notes */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
            Notes (Optional)
          </h2>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any additional notes..."
            rows={3}
            className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
          />
        </div>

        {/* Submit Button */}
        <button
          onClick={handleSubmit}
          disabled={!internalUseReason || loading}
          className="w-full py-4 bg-amber-500 text-white rounded-xl font-semibold
                   hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed
                   flex items-center justify-center gap-2 transition-colors"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Check className="w-5 h-5" />
              Confirm Internal Use
            </>
          )}
        </button>
      </div>
    </div>
  );
}
