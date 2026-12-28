import React, { useState } from "react";
import { motion } from "framer-motion";
import { Package, Plus, Minus, Check, X } from "lucide-react";
import { Product } from "../../../services/firestoreProducts";
import { firestoreInventoryApi } from "../../../services/firestoreInventory";
import { useAuth } from "../../../contexts/AuthContext";

interface RestockFormProps {
  product: Product;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function RestockForm({ product, onSuccess, onCancel }: RestockFormProps) {
  const { user, userProfile } = useAuth();
  const [quantity, setQuantity] = useState(0);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quickAddAmounts = [5, 10, 25, 50];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity <= 0) {
      setError("Please enter a quantity greater than 0");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await firestoreInventoryApi.restock(
        product.id,
        quantity,
        user?.uid || "unknown",
        userProfile?.name || user?.email || "Unknown",
        notes || undefined
      );
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to restock product");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAdd = (amount: number) => {
    setQuantity((prev) => prev + amount);
  };

  const incrementQuantity = () => setQuantity((prev) => prev + 1);
  const decrementQuantity = () => setQuantity((prev) => Math.max(0, prev - 1));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
    >
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
        Restock Product
      </h2>

      {/* Product Info */}
      <div className="flex items-start gap-4 p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg mb-6">
        {product.images && product.images.length > 0 ? (
          <img
            src={product.images[0]}
            alt={product.name}
            className="w-16 h-16 object-cover rounded-lg"
          />
        ) : (
          <div className="w-16 h-16 bg-gray-200 dark:bg-dark-border rounded-lg flex items-center justify-center">
            <Package className="w-8 h-8 text-gray-400" />
          </div>
        )}
        <div className="flex-1">
          <h3 className="font-medium text-gray-900 dark:text-white">{product.name}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">SKU: {product.sku}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Barcode: {product.barcode}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-sm text-gray-600 dark:text-gray-400">Current Stock:</span>
            <span
              className={`font-semibold ${
                product.stockQuantity <= product.lowStockThreshold
                  ? "text-red-600"
                  : "text-green-600"
              }`}
            >
              {product.stockQuantity}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Quantity Input */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Quantity to Add
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={decrementQuantity}
              className="p-3 border border-gray-300 dark:border-dark-border rounded-lg
                       hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
            >
              <Minus className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <input
              type="number"
              min="0"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(0, parseInt(e.target.value) || 0))}
              className="flex-1 text-center text-2xl font-bold px-4 py-2 border border-gray-300
                       dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary
                       text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary
                       focus:border-transparent"
            />
            <button
              type="button"
              onClick={incrementQuantity}
              className="p-3 border border-gray-300 dark:border-dark-border rounded-lg
                       hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
            >
              <Plus className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
        </div>

        {/* Quick Add Buttons */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Quick Add
          </label>
          <div className="flex flex-wrap gap-2">
            {quickAddAmounts.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => handleQuickAdd(amount)}
                className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         text-gray-700 dark:text-gray-300 hover:bg-brand-primary hover:text-white
                         hover:border-brand-primary transition-colors"
              >
                +{amount}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Notes (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="e.g., Received from supplier XYZ"
            className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
          />
        </div>

        {/* Preview */}
        {quantity > 0 && (
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
            <p className="text-sm text-green-700 dark:text-green-400">
              New stock will be:{" "}
              <span className="font-bold text-lg">{product.stockQuantity + quantity}</span>
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 flex items-center justify-center gap-2 py-3 border border-gray-300
                     dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg
                     hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
          >
            <X className="w-4 h-4" />
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || quantity <= 0}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-brand-primary
                     text-white rounded-lg hover:bg-opacity-90 disabled:opacity-50
                     disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            Confirm Restock
          </button>
        </div>
      </form>
    </motion.div>
  );
}
