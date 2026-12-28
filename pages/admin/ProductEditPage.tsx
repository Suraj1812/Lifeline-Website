import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Save,
  Image,
  Barcode,
  Package,
  DollarSign,
  Tag,
  AlertCircle,
  Layers,
} from "lucide-react";
import { firestoreProductsApi, ProductVariant, VariationAxis, BundleItem } from "@/services/firestoreProducts";
import ImageUpload from "@/components/admin/ImageUpload";
import VariantEditor from "@/components/admin/VariantEditor";
import BundleEditor from "@/components/admin/BundleEditor";

// Use Firestore directly (no backend needed)
const productService = firestoreProductsApi;

export default function ProductEditPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const isNew = !productId || productId === "new";

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: 0,
    category: "",
    barcode: "",
    sku: "",
    images: [] as string[],
    stockQuantity: 0,
    lowStockThreshold: 10,
    isActive: true,
    isFeatured: false,
    weight: undefined as number | undefined,
    hasVariants: false,
    variants: [] as ProductVariant[],
    availableSizes: [] as string[],
    availableColors: [] as string[],
    variationAxes: [] as VariationAxis[],
    sortOrder: 0,
    isSubscribable: false,
    subscriptionIntervals: [] as ("weekly" | "biweekly" | "monthly")[],
    subscriptionDiscount: 10,
    isBundle: false,
    bundleItems: [] as BundleItem[],
  });


  useEffect(() => {
    if (!isNew && productId) {
      fetchProduct(productId);
    }
  }, [productId, isNew]);

  const fetchProduct = async (id: string) => {
    try {
      setLoading(true);
      const product = await productService.get(id);
      setFormData({
        name: product.name,
        description: product.description,
        price: product.price,
        category: product.category,
        barcode: product.barcode,
        sku: product.sku,
        images: product.images || [],
        stockQuantity: product.stockQuantity,
        lowStockThreshold: product.lowStockThreshold,
        isActive: product.isActive,
        isFeatured: product.isFeatured || false,
        weight: product.weight,
        hasVariants: product.hasVariants || false,
        variants: product.variants || [],
        availableSizes: product.availableSizes || [],
        availableColors: product.availableColors || [],
        variationAxes: product.variationAxes || [],
        sortOrder: product.sortOrder ?? 0,
        isSubscribable: product.isSubscribable || false,
        subscriptionIntervals: product.subscriptionIntervals || [],
        subscriptionDiscount: product.subscriptionDiscount || 10,
        isBundle: product.isBundle || false,
        bundleItems: product.bundleItems || [],
      });
    } catch (err) {
      setError("Failed to load product");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!formData.name || !formData.price || !formData.barcode || !formData.sku) {
      setError("Please fill in all required fields");
      return;
    }

    setSaving(true);
    try {
      // Sync parent stockQuantity from variant totals for variant products
      const saveData = { ...formData };
      if (saveData.isBundle) {
        saveData.stockQuantity = 0; // computed at read-time from component products
        saveData.hasVariants = false;
        saveData.variants = [];
      } else if (saveData.hasVariants && saveData.variants && saveData.variants.length > 0) {
        saveData.stockQuantity = saveData.variants.reduce(
          (sum, v) => sum + (v.stockQuantity || 0), 0
        );
        saveData.isBundle = false;
        saveData.bundleItems = [];
      }

      if (isNew) {
        await productService.create(saveData);
      } else {
        await productService.update(productId!, saveData);
      }
      navigate("/admin/products");
    } catch (err: any) {
      let message = "Failed to save product. Please try again.";
      if (err.message?.includes("Unsupported field value")) {
        message = "Invalid product data. Please check all fields are filled correctly.";
      } else if (err.message?.includes("not initialized")) {
        message = "Database connection error. Please refresh and try again.";
      } else if (err.message?.includes("permission")) {
        message = "You don't have permission to perform this action.";
      } else if (err.message) {
        message = err.message;
      }
      setError(message);
    } finally {
      setSaving(false);
    }
  };


  const generateBarcode = () => {
    const barcode = Math.floor(Math.random() * 9000000000000) + 1000000000000;
    setFormData({ ...formData, barcode: barcode.toString() });
  };

  const generateSKU = () => {
    const prefix = formData.category ? formData.category.substring(0, 3).toUpperCase() : "PRD";
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, "0");
    setFormData({ ...formData, sku: `${prefix}-${random}` });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/admin/products")}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {isNew ? "Add Product" : "Edit Product"}
            </h1>
            <p className="text-gray-500 dark:text-gray-400">
              {isNew ? "Create a new product" : "Update product details"}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg"
        >
          <AlertCircle className="w-5 h-5 text-red-500" />
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </motion.div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Package className="w-5 h-5 text-brand-primary" />
            Basic Information
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Product Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="e.g., Organic Green Tea"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
                placeholder="Product description..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Category
              </label>
              <input
                type="text"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="e.g., Supplements"
              />
            </div>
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
                  onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                           focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Display Order
              </label>
              <input
                type="number"
                min="0"
                value={formData.sortOrder}
                onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Lower numbers appear first (0 = default)
              </p>
            </div>
          </div>
        </div>

        {/* Identifiers */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Barcode className="w-5 h-5 text-brand-primary" />
            Identifiers
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Barcode *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                           focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="Enter or generate"
                />
                <button
                  type="button"
                  onClick={generateBarcode}
                  className="px-3 py-2 bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300
                           rounded-lg hover:bg-gray-200 dark:hover:bg-dark-bg text-sm"
                >
                  Generate
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                SKU *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                           focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="e.g., TEA-0001"
                />
                <button
                  type="button"
                  onClick={generateSKU}
                  className="px-3 py-2 bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300
                           rounded-lg hover:bg-gray-200 dark:hover:bg-dark-bg text-sm"
                >
                  Generate
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Inventory */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Tag className="w-5 h-5 text-brand-primary" />
            Inventory
          </h2>
          {formData.isBundle ? (
            <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
              <p className="text-sm text-purple-700 dark:text-purple-400 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                Stock is automatically calculated from component products.
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Stock Quantity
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
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Low Stock Threshold
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.lowStockThreshold}
                  onChange={(e) =>
                    setFormData({ ...formData, lowStockThreshold: parseInt(e.target.value) || 0 })
                  }
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                           focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Alert when stock falls below this number
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Weight */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Package className="w-5 h-5 text-brand-primary" />
            Shipping
          </h2>
          <div className="max-w-xs">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Weight (lbs)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={formData.weight ?? ""}
              onChange={(e) =>
                setFormData({ ...formData, weight: e.target.value ? parseFloat(e.target.value) : undefined })
              }
              placeholder="0.0"
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Used for shipping cost calculation
            </p>
          </div>
        </div>

        {/* Bundle */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-purple-500" />
              Product Bundle
            </h2>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isBundle}
                onChange={(e) => {
                  const isBundle = e.target.checked;
                  setFormData({
                    ...formData,
                    isBundle,
                    ...(isBundle ? { hasVariants: false, variants: [], variationAxes: [], availableSizes: [], availableColors: [] } : {}),
                  });
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-500/20 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-500"></div>
              <span className="ml-3 text-sm font-medium text-gray-900 dark:text-gray-300">
                {formData.isBundle ? "Enabled" : "Disabled"}
              </span>
            </label>
          </div>
          {formData.isBundle ? (
            <BundleEditor
              bundleItems={formData.bundleItems}
              bundlePrice={formData.price}
              currentProductId={productId}
              onChange={(items) => setFormData({ ...formData, bundleItems: items })}
            />
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Enable to create a bundle of multiple products sold together at a special price.
            </p>
          )}
        </div>

        {/* Variants */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Tag className="w-5 h-5 text-brand-primary" />
              Product Variations
            </h2>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.hasVariants}
                onChange={(e) => {
                  const hasVariants = e.target.checked;
                  setFormData({
                    ...formData,
                    hasVariants,
                    ...(hasVariants ? { isBundle: false, bundleItems: [] } : {}),
                  });
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-brand-primary/20 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-primary"></div>
              <span className="ml-3 text-sm font-medium text-gray-900 dark:text-gray-300">
                {formData.hasVariants ? "Enabled" : "Disabled"}
              </span>
            </label>
          </div>
          {formData.hasVariants ? (
            <VariantEditor
              variants={formData.variants}
              variationAxes={formData.variationAxes}
              basePrice={formData.price}
              onChange={(variants, axes) => {
                // Extract Size/Color axes for backwards-compat legacy fields
                const sizeAxis = axes.find((a) => a.name === "Size");
                const colorAxis = axes.find((a) => a.name === "Color");
                setFormData({
                  ...formData,
                  variants,
                  variationAxes: axes,
                  availableSizes: sizeAxis?.values || [],
                  availableColors: colorAxis?.values || [],
                });
              }}
              legacySizes={formData.availableSizes}
              legacyColors={formData.availableColors}
            />
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Enable to add product variations (size, color, material, etc.) with per-variant stock, pricing, and barcodes.
            </p>
          )}
        </div>

        {/* Subscription */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Subscription</h2>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isSubscribable}
                onChange={(e) => setFormData({ ...formData, isSubscribable: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-brand-primary/20 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-primary"></div>
              <span className="ml-3 text-sm font-medium text-gray-900 dark:text-gray-300">
                {formData.isSubscribable ? "Enabled" : "Disabled"}
              </span>
            </label>
          </div>
          {formData.isSubscribable ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Available Intervals
                </label>
                <div className="flex gap-3">
                  {(["weekly", "biweekly", "monthly"] as const).map((interval) => (
                    <label key={interval} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={formData.subscriptionIntervals.includes(interval)}
                        onChange={(e) => {
                          const intervals = e.target.checked
                            ? [...formData.subscriptionIntervals, interval]
                            : formData.subscriptionIntervals.filter((i) => i !== interval);
                          setFormData({ ...formData, subscriptionIntervals: intervals });
                        }}
                        className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">
                        {interval === "biweekly" ? "Every 2 weeks" : `Every ${interval.replace("ly", "")}`}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Subscriber Discount (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={formData.subscriptionDiscount}
                  onChange={(e) => setFormData({ ...formData, subscriptionDiscount: parseInt(e.target.value) || 0 })}
                  className="w-24 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">Discount applied for subscribers vs one-time purchase</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Enable to allow customers to subscribe for recurring deliveries of this product.
            </p>
          )}
        </div>

        {/* Images */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Image className="w-5 h-5 text-brand-primary" />
            Images
          </h2>
          <ImageUpload
            images={formData.images}
            onImagesChange={(urls) => setFormData({ ...formData, images: urls })}
            folder={`products/${productId || "new"}`}
            maxImages={10}
          />
        </div>

        {/* Status & Featured */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Product Status</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Inactive products won't appear in the store
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-brand-primary/20 dark:peer-focus:ring-brand-primary/40 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-brand-primary"></div>
              <span className="ml-3 text-sm font-medium text-gray-900 dark:text-gray-300">
                {formData.isActive ? "Active" : "Inactive"}
              </span>
            </label>
          </div>

          <div className="border-t border-gray-200 dark:border-dark-border pt-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <span className="text-amber-500">⭐</span> Featured / Top Selling
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Featured products appear prominently in the store
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isFeatured}
                onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-amber-500/20 dark:peer-focus:ring-amber-500/40 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-amber-500"></div>
              <span className="ml-3 text-sm font-medium text-gray-900 dark:text-gray-300">
                {formData.isFeatured ? "Featured" : "Standard"}
              </span>
            </label>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate("/admin/products")}
            className="px-6 py-2 border border-gray-300 dark:border-dark-border text-gray-700
                     dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2 bg-brand-primary text-white rounded-lg
                     hover:bg-opacity-90 disabled:opacity-50"
          >
            {saving ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            {isNew ? "Create Product" : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
