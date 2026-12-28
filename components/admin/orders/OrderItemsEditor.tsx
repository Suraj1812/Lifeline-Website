import { useState, useEffect, useMemo } from "react";
import { Plus, Minus, Trash2, Search, Package, Loader, X, ChevronDown, ChevronUp } from "lucide-react";
import { firestoreProductsApi, type Product, type ProductVariant, getVariantLabel } from "@/services/firestoreProducts";
import { useStoreSettings } from "@/services/storeSettings";
import type { OrderItem, OrderEditChange } from "@/services/firestoreOrders";
import { useAutoSale } from "@/hooks/useAutoSale";
import { saleDiscountFor } from "@/utils/autoSale";

interface OrderItemsEditorProps {
  items: OrderItem[];
  originalItems: OrderItem[];
  originalSubtotal: number;
  originalTax: number;
  originalTotal: number;
  couponCode?: string;
  saleLabel?: string;
  saleRate?: number;
  discount?: number;
  shippingCost?: number;
  onChange: (items: OrderItem[]) => void;
  onSave: (items: OrderItem[], reason: string) => Promise<void>;
  onCancel: () => void;
  isSaving: boolean;
}

const itemKey = (item: { productId: string; barcode: string }) =>
  `${item.productId}:${item.barcode}`;

export default function OrderItemsEditor({
  items,
  originalItems,
  originalSubtotal,
  originalTax,
  originalTotal,
  couponCode,
  saleLabel,
  saleRate,
  discount,
  shippingCost,
  onChange,
  onSave,
  onCancel,
  isSaving,
}: OrderItemsEditorProps) {
  const { taxRate } = useStoreSettings();
  const [showAddItem, setShowAddItem] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [editReason, setEditReason] = useState("");
  const [variantPickerProductId, setVariantPickerProductId] = useState<string | null>(null);

  useEffect(() => {
    if (showAddItem && products.length === 0) {
      setLoadingProducts(true);
      firestoreProductsApi
        .list()
        .then(({ products: fetched }) => setProducts(fetched))
        .catch(() => {})
        .finally(() => setLoadingProducts(false));
    }
  }, [showAddItem]);

  // Compute diff between original and current items
  const changes = useMemo<OrderEditChange[]>(() => {
    const result: OrderEditChange[] = [];
    const originalMap = new Map(originalItems.map((item) => [itemKey(item), item]));
    const currentMap = new Map(items.map((item) => [itemKey(item), item]));

    // Check for added and quantity-changed items
    for (const item of items) {
      const key = itemKey(item);
      const original = originalMap.get(key);
      if (!original) {
        result.push({ type: "added", productId: item.productId, productName: item.name });
      } else if (original.quantity !== item.quantity) {
        result.push({
          type: "quantity_changed",
          productId: item.productId,
          productName: item.name,
          previousQuantity: original.quantity,
          newQuantity: item.quantity,
        });
      }
    }

    // Check for removed items
    for (const item of originalItems) {
      const key = itemKey(item);
      if (!currentMap.has(key)) {
        result.push({ type: "removed", productId: item.productId, productName: item.name });
      }
    }

    return result;
  }, [items, originalItems]);

  const hasChanges = changes.length > 0;

  // Price calculations
  const newSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  // Sale orders: the server recomputes the discount from the edited items at the order's own rate.
  const { cfg: saleCfg } = useAutoSale();
  const effectiveDiscount =
    saleLabel && typeof saleRate === "number"
      ? saleDiscountFor(items, saleCfg, saleRate)
      : (couponCode || saleLabel) && discount ? discount : 0;
  const discountedSubtotal = Math.max(0, newSubtotal - effectiveDiscount);
  const newTax = Math.round(discountedSubtotal * taxRate * 100) / 100;
  const newTotal = Math.round((discountedSubtotal + newTax + (shippingCost || 0)) * 100) / 100;

  // Product filtering for add-item section
  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category).filter(Boolean))],
    [products]
  );

  const addedKeys = useMemo(() => new Set(items.map(itemKey)), [items]);

  const filteredProducts = useMemo(() => {
    let filtered = products.filter((p) => {
      if (!p.isActive) return false;
      if (p.hasVariants && p.variants?.length) {
        // Show product if at least one active variant with a valid barcode is not yet added
        return p.variants.some(
          (v) => v.isActive && v.barcode && !addedKeys.has(`${p.id}:${v.barcode}`)
        );
      }
      return !addedKeys.has(`${p.id}:${p.barcode}`);
    });
    if (categoryFilter) {
      filtered = filtered.filter(
        (p) => p.category.toLowerCase() === categoryFilter.toLowerCase()
      );
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter((p) => p.name.toLowerCase().includes(q));
    }
    return filtered;
  }, [products, addedKeys, categoryFilter, searchQuery]);

  const handleQuantityChange = (index: number, delta: number) => {
    const updated = [...items];
    const newQty = updated[index].quantity + delta;
    if (newQty < 1) return;
    updated[index] = { ...updated[index], quantity: newQty };
    onChange(updated);
  };

  const handleRemoveItem = (index: number) => {
    const updated = items.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleAddProduct = (product: Product) => {
    if (product.hasVariants && product.variants?.length) {
      // Toggle variant picker instead of adding directly
      setVariantPickerProductId(
        variantPickerProductId === product.id ? null : product.id
      );
      return;
    }
    // No variants — add directly
    const newItem: OrderItem = {
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity: 1,
      barcode: product.barcode,
    };
    onChange([...items, newItem]);
  };

  const handleAddVariant = (product: Product, variant: ProductVariant) => {
    const label = getVariantLabel(variant);
    const newItem: OrderItem = {
      productId: product.id,
      name: `${product.name} (${label})`,
      price: variant.price ?? product.price,
      quantity: 1,
      barcode: variant.barcode,
    };
    onChange([...items, newItem]);
    setVariantPickerProductId(null);
  };

  const canSave = hasChanges && editReason.trim().length > 0 && !isSaving;

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
      <div className="p-4 border-b border-gray-200 dark:border-dark-border">
        <h3 className="font-semibold text-gray-900 dark:text-white">Edit Order Items</h3>
      </div>

      {/* Editable items list */}
      <div className="divide-y divide-gray-200 dark:divide-dark-border">
        {items.map((item, idx) => (
          <div key={itemKey(item)} className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg flex items-center justify-center flex-shrink-0">
                <Package className="w-5 h-5 text-gray-400" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-gray-900 dark:text-white truncate">{item.name}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  ${item.price.toFixed(2)} each
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleQuantityChange(idx, -1)}
                  disabled={item.quantity <= 1}
                  className="w-7 h-7 flex items-center justify-center rounded-md border border-gray-300
                           dark:border-dark-border text-gray-600 dark:text-gray-400
                           hover:bg-gray-50 dark:hover:bg-dark-bgTertiary disabled:opacity-40"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center text-sm font-medium text-gray-900 dark:text-white">
                  {item.quantity}
                </span>
                <button
                  onClick={() => handleQuantityChange(idx, 1)}
                  className="w-7 h-7 flex items-center justify-center rounded-md border border-gray-300
                           dark:border-dark-border text-gray-600 dark:text-gray-400
                           hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="w-20 text-right font-semibold text-gray-900 dark:text-white text-sm">
                ${(item.price * item.quantity).toFixed(2)}
              </span>
              <button
                onClick={() => handleRemoveItem(idx)}
                className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            No items in order. Add items below.
          </div>
        )}
      </div>

      {/* Add item section */}
      <div className="border-t border-gray-200 dark:border-dark-border">
        {!showAddItem ? (
          <button
            onClick={() => setShowAddItem(true)}
            className="w-full p-3 flex items-center justify-center gap-2 text-brand-primary
                     hover:bg-gray-50 dark:hover:bg-dark-bgTertiary text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        ) : (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-gray-900 dark:text-white">Add Product</h4>
              <button
                onClick={() => {
                  setShowAddItem(false);
                  setSearchQuery("");
                  setCategoryFilter("");
                  setVariantPickerProductId(null);
                }}
                className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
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
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="max-h-64 overflow-y-auto border border-gray-200 dark:border-dark-border rounded-lg divide-y divide-gray-200 dark:divide-dark-border">
              {loadingProducts ? (
                <div className="p-6 flex items-center justify-center">
                  <Loader className="w-5 h-5 animate-spin text-gray-400" />
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                  No products found
                </div>
              ) : (
                filteredProducts.map((product) => {
                  const hasVariants = product.hasVariants && product.variants?.length;
                  const isExpanded = variantPickerProductId === product.id;
                  const selectableVariants = hasVariants
                    ? product.variants!.filter((v) => v.isActive && v.barcode && !addedKeys.has(`${product.id}:${v.barcode}`))
                    : [];

                  return (
                    <div key={product.id}>
                      <button
                        onClick={() => handleAddProduct(product)}
                        className="w-full p-3 flex items-center justify-between hover:bg-gray-50
                                 dark:hover:bg-dark-bgTertiary text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 bg-gray-100 dark:bg-dark-bgTertiary rounded flex items-center justify-center flex-shrink-0">
                            <Package className="w-4 h-4 text-gray-400" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {product.name}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              ${product.price.toFixed(2)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {hasVariants ? (
                            <>
                              <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                                {selectableVariants.length} variant{selectableVariants.length !== 1 ? "s" : ""}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-gray-400" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-gray-400" />
                              )}
                            </>
                          ) : (
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full ${
                                product.stockQuantity > 10
                                  ? "bg-green-100 dark:bg-green-900/30 text-green-600"
                                  : product.stockQuantity > 0
                                  ? "bg-amber-100 dark:bg-amber-900/30 text-amber-600"
                                  : "bg-red-100 dark:bg-red-900/30 text-red-600"
                              }`}
                            >
                              {product.stockQuantity > 0 ? `${product.stockQuantity} in stock` : "Out of stock"}
                            </span>
                          )}
                        </div>
                      </button>
                      {/* Inline variant picker */}
                      {isExpanded && selectableVariants.length > 0 && (
                        <div className="bg-gray-50 dark:bg-dark-bgTertiary border-t border-gray-100 dark:border-dark-border">
                          {selectableVariants.map((variant) => {
                            const variantPrice = variant.price ?? product.price;
                            const isOOS = variant.stockQuantity <= 0;
                            return (
                              <div
                                key={variant.id}
                                className={`px-3 py-2 pl-14 flex items-center justify-between ${
                                  isOOS ? "opacity-50" : ""
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-sm text-gray-700 dark:text-gray-300 truncate">
                                    {getVariantLabel(variant)}
                                  </p>
                                  {variantPrice !== product.price && (
                                    <p className="text-xs text-brand-primary">${variantPrice.toFixed(2)}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <span
                                    className={`text-xs px-2 py-0.5 rounded-full ${
                                      isOOS
                                        ? "bg-red-100 dark:bg-red-900/30 text-red-600"
                                        : variant.stockQuantity <= 5
                                        ? "bg-amber-100 dark:bg-amber-900/30 text-amber-600"
                                        : "bg-green-100 dark:bg-green-900/30 text-green-600"
                                    }`}
                                  >
                                    {isOOS ? "Out of stock" : `${variant.stockQuantity} in stock`}
                                  </span>
                                  <button
                                    onClick={() => handleAddVariant(product, variant)}
                                    disabled={isOOS}
                                    className="text-xs px-2.5 py-1 rounded-md bg-brand-primary text-white
                                             hover:bg-opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    Add
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Change summary */}
      {hasChanges && (
        <div className="mx-4 mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <h4 className="text-sm font-medium text-blue-800 dark:text-blue-300 mb-2">Changes</h4>
          <div className="space-y-1">
            {changes.map((change, i) => (
              <p key={i} className="text-sm">
                {change.type === "added" && (
                  <span className="text-green-600 dark:text-green-400">
                    + Added {change.productName}
                  </span>
                )}
                {change.type === "removed" && (
                  <span className="text-red-600 dark:text-red-400">
                    - Removed {change.productName}
                  </span>
                )}
                {change.type === "quantity_changed" && (
                  <span className="text-blue-600 dark:text-blue-400">
                    {change.productName}: qty {change.previousQuantity} &rarr; {change.newQuantity}
                  </span>
                )}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Price preview */}
      <div className="p-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bgTertiary">
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div />
          <div className="text-center text-gray-500 dark:text-gray-400 font-medium">Original</div>
          <div className="text-center text-gray-500 dark:text-gray-400 font-medium">New</div>

          <div className="text-gray-600 dark:text-gray-400">Subtotal</div>
          <div className="text-center text-gray-600 dark:text-gray-400">
            ${originalSubtotal.toFixed(2)}
          </div>
          <div className="text-center text-gray-900 dark:text-white font-medium">
            ${newSubtotal.toFixed(2)}
          </div>

          {(couponCode || saleLabel) && effectiveDiscount > 0 && (
            <>
              <div className="text-green-600 dark:text-green-400">{saleLabel ?? `Discount (${couponCode})`}</div>
              <div className="text-center text-green-600 dark:text-green-400">
                -${effectiveDiscount.toFixed(2)}
              </div>
              <div className="text-center text-green-600 dark:text-green-400">
                -${effectiveDiscount.toFixed(2)}
              </div>
            </>
          )}

          <div className="text-gray-600 dark:text-gray-400">Tax</div>
          <div className="text-center text-gray-600 dark:text-gray-400">
            ${originalTax.toFixed(2)}
          </div>
          <div className="text-center text-gray-900 dark:text-white font-medium">
            ${newTax.toFixed(2)}
          </div>

          <div className="font-bold text-gray-900 dark:text-white pt-2 border-t border-gray-200 dark:border-dark-border">
            Total
          </div>
          <div className="text-center font-bold text-gray-900 dark:text-white pt-2 border-t border-gray-200 dark:border-dark-border">
            ${originalTotal.toFixed(2)}
          </div>
          <div className="text-center pt-2 border-t border-gray-200 dark:border-dark-border">
            <span className="font-bold text-gray-900 dark:text-white">
              ${newTotal.toFixed(2)}
            </span>
            {hasChanges && (
              <span
                className={`ml-2 text-sm ${
                  newTotal < originalTotal
                    ? "text-green-600"
                    : newTotal > originalTotal
                    ? "text-red-600"
                    : "text-gray-500"
                }`}
              >
                ({newTotal > originalTotal ? "+" : ""}
                ${(newTotal - originalTotal).toFixed(2)})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Edit reason + save */}
      <div className="p-4 border-t border-gray-200 dark:border-dark-border space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Why are you editing this order? <span className="text-red-500">*</span>
          </label>
          <textarea
            value={editReason}
            onChange={(e) => setEditReason(e.target.value)}
            placeholder="e.g. Customer requested item change, wrong item added..."
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
          />
        </div>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300
                     rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary text-sm"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(items, editReason.trim())}
            disabled={!canSave}
            className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg
                     hover:bg-opacity-90 disabled:opacity-50 text-sm"
          >
            {isSaving && (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
