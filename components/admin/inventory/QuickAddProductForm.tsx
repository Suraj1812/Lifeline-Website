import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Package, Barcode, DollarSign, Tag, Check, X, Wand2 } from "lucide-react";
import { firestoreProductsApi } from "../../../services/firestoreProducts";

interface QuickAddProductFormProps {
  barcode: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function QuickAddProductForm({
  barcode,
  onSuccess,
  onCancel,
}: QuickAddProductFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    name: "",
    price: 0,
    stockQuantity: 0,
    category: "",
    description: "",
    sku: "",
    barcode: barcode,
    images: [] as string[],
    lowStockThreshold: 10,
    isActive: true,
    isFeatured: false,
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const result = await firestoreProductsApi.getCategories();
      setCategories(result.categories);
    } catch (err) {
      console.error("Failed to fetch categories:", err);
    }
  };

  const generateSKU = () => {
    const prefix = formData.category
      ? formData.category.substring(0, 3).toUpperCase()
      : "PRD";
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, "0");
    setFormData({ ...formData, sku: `${prefix}-${random}` });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.price || !formData.sku) {
      setError("Please fill in all required fields (Name, Price, SKU)");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await firestoreProductsApi.create(formData);
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to create product");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center">
          <Package className="w-5 h-5 text-amber-600" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            New Product
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Barcode not found - create a new product
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Barcode (read-only) */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Barcode
          </label>
          <div className="relative">
            <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={formData.barcode}
              readOnly
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-gray-50 dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       cursor-not-allowed"
            />
          </div>
        </div>

        {/* Name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Product Name *
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Organic Green Tea"
            className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>

        {/* Price and Initial Stock */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Price *
            </label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) =>
                  setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })
                }
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Initial Stock *
            </label>
            <input
              type="number"
              min="0"
              value={formData.stockQuantity}
              onChange={(e) =>
                setFormData({ ...formData, stockQuantity: parseInt(e.target.value) || 0 })
              }
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
        </div>

        {/* Category */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Category
          </label>
          <div className="relative">
            <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            >
              <option value="">Select category...</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="__new">+ Add new category</option>
            </select>
          </div>
          {formData.category === "__new" && (
            <input
              type="text"
              placeholder="Enter new category name"
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="mt-2 w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          )}
        </div>

        {/* SKU */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            SKU *
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={formData.sku}
              onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
              placeholder="e.g., TEA-0001"
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
            <button
              type="button"
              onClick={generateSKU}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-dark-bgTertiary
                       text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200
                       dark:hover:bg-dark-bg transition-colors"
            >
              <Wand2 className="w-4 h-4" />
              Auto
            </button>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Description
          </label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={2}
            placeholder="Product description (optional)"
            className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
          />
        </div>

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
            disabled={loading || !formData.name || !formData.price || !formData.sku}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-brand-primary
                     text-white rounded-lg hover:bg-opacity-90 disabled:opacity-50
                     disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            Create Product
          </button>
        </div>
      </form>
    </motion.div>
  );
}
