import React, { useState, useEffect } from "react";
import { Search, Plus, Minus, Trash2, Package, AlertCircle } from "lucide-react";
import { BundleItem, Product, firestoreProductsApi } from "@/services/firestoreProducts";

interface BundleEditorProps {
  bundleItems: BundleItem[];
  bundlePrice: number;
  currentProductId?: string;
  onChange: (items: BundleItem[]) => void;
}

export default function BundleEditor({
  bundleItems,
  bundlePrice,
  currentProductId,
  onChange,
}: BundleEditorProps) {
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const { products } = await firestoreProductsApi.list();
      setAllProducts(products);
    } catch (error: unknown) {
      console.error("Failed to fetch products for bundle picker:", error);
    } finally {
      setLoading(false);
    }
  };

  // Filter out bundles and the current product from picker
  const pickableProducts = allProducts.filter((p) => {
    if (p.isBundle) return false;
    if (currentProductId && p.id === currentProductId) return false;
    if (!p.isActive) return false;
    return true;
  });

  const filteredProducts = pickableProducts.filter((p) => {
    const matchesSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      !categoryFilter || p.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const categories = Array.from(
    new Set(pickableProducts.map((p) => p.category).filter(Boolean))
  ).sort();

  const addItem = (product: Product) => {
    // Check if already added
    if (bundleItems.some((item) => item.productId === product.id)) return;
    const newItem: BundleItem = {
      productId: product.id,
      quantity: 1,
      name: product.name,
      price: product.price,
      image: product.images?.[0] || "",
    };
    onChange([...bundleItems, newItem]);
  };

  const removeItem = (productId: string) => {
    onChange(bundleItems.filter((item) => item.productId !== productId));
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) return;
    onChange(
      bundleItems.map((item) =>
        item.productId === productId ? { ...item, quantity } : item
      )
    );
  };

  const totalValue = bundleItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const savings = totalValue - bundlePrice;
  const savingsPercent = totalValue > 0 ? (savings / totalValue) * 100 : 0;

  const addedIds = new Set(bundleItems.map((item) => item.productId));

  return (
    <div className="space-y-4">
      {/* Bundle Items List */}
      {bundleItems.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
            <Package className="w-4 h-4" />
            Bundle Contents ({bundleItems.length} products)
          </h4>
          <div className="space-y-2">
            {bundleItems.map((item) => (
              <div
                key={item.productId}
                className="flex items-center gap-3 p-3 border border-gray-200 dark:border-dark-border rounded-lg"
              >
                <div className="w-10 h-10 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg overflow-hidden flex-shrink-0">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-5 h-5 text-gray-400" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    ${item.price.toFixed(2)} each
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                    disabled={item.quantity <= 1}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded transition-colors
                             disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Minus className="w-3.5 h-3.5 text-gray-500" />
                  </button>
                  <span className="w-8 text-center text-sm font-medium text-gray-900 dark:text-white">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-gray-500" />
                  </button>
                </div>
                <p className="text-sm font-medium text-gray-900 dark:text-white w-16 text-right">
                  ${(item.price * item.quantity).toFixed(2)}
                </p>
                <button
                  type="button"
                  onClick={() => removeItem(item.productId)}
                  className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors"
                >
                  <Trash2 className="w-4 h-4 text-red-500" />
                </button>
              </div>
            ))}
          </div>

          {/* Savings Summary */}
          <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg text-sm">
            <div>
              <span className="text-gray-500 dark:text-gray-400">Total Value: </span>
              <span className="font-medium text-gray-900 dark:text-white">
                ${totalValue.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-gray-500 dark:text-gray-400">Bundle Price: </span>
              <span className="font-medium text-gray-900 dark:text-white">
                ${bundlePrice.toFixed(2)}
              </span>
            </div>
            {savings > 0 ? (
              <span className="text-green-600 dark:text-green-400 font-medium">
                Save ${savings.toFixed(2)} ({savingsPercent.toFixed(0)}%)
              </span>
            ) : savings < 0 ? (
              <span className="text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Bundle costs more than items
              </span>
            ) : (
              <span className="text-gray-500 dark:text-gray-400">No savings</span>
            )}
          </div>
        </div>
      )}

      {/* Product Picker */}
      <div className="border border-dashed border-gray-300 dark:border-dark-border rounded-lg p-4 space-y-3">
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Add Products to Bundle
        </h4>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm
                     focus:ring-2 focus:ring-brand-primary"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-6">
            <div className="w-5 h-5 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredProducts.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
            {search || categoryFilter ? "No matching products found" : "No products available"}
          </p>
        ) : (
          <div className="max-h-48 overflow-y-auto space-y-1">
            {filteredProducts.map((product) => {
              const isAdded = addedIds.has(product.id);
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => !isAdded && addItem(product)}
                  disabled={isAdded}
                  className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors ${
                    isAdded
                      ? "opacity-50 cursor-not-allowed bg-gray-50 dark:bg-dark-bgTertiary"
                      : "hover:bg-gray-50 dark:hover:bg-dark-bgTertiary cursor-pointer"
                  }`}
                >
                  <div className="w-8 h-8 bg-gray-100 dark:bg-dark-bg rounded overflow-hidden flex-shrink-0">
                    {product.images?.[0] ? (
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-4 h-4 text-gray-400" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {product.name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {product.category} &middot; ${product.price.toFixed(2)} &middot; {product.stockQuantity} in stock
                    </p>
                  </div>
                  {isAdded ? (
                    <span className="text-xs text-gray-500 dark:text-gray-400">Added</span>
                  ) : (
                    <Plus className="w-4 h-4 text-brand-primary flex-shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
