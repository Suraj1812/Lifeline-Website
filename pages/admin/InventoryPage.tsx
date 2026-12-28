import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Filter,
  AlertTriangle,
  Package,
  Plus,
  Minus,
  History,
  TrendingUp,
  TrendingDown,
  X,
  ChefHat,
  Beaker,
  PackageX,
  RefreshCw,
  Download,
  Scan,
} from "lucide-react";
import { firestoreInventoryApi, InventoryItem, InventoryTransaction } from "../../services/firestoreInventory";
import { firestoreProductsApi, getVariantLabel } from "../../services/firestoreProducts";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { toCSV, downloadCSV, todayISO } from "../../services/csvExport";

export default function InventoryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState<InventoryItem | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState<string | null>(null);
  const [stats, setStats] = useState<{
    totalProducts: number;
    lowStock: number;
    outOfStock: number;
    totalValue: number;
  } | null>(null);

  useEffect(() => {
    fetchInventory();
  }, [showLowStockOnly]);

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const inventoryData = await firestoreInventoryApi.list({ lowStockOnly: showLowStockOnly });
      setInventory(inventoryData.inventory);

      // Calculate stats from inventory data
      const totalProducts = inventoryData.inventory.length;
      const lowStock = inventoryData.inventory.filter(
        (item) => item.stockQuantity > 0 && item.stockQuantity <= item.lowStockThreshold
      ).length;
      const outOfStock = inventoryData.inventory.filter((item) => item.stockQuantity === 0).length;
      const totalValue = inventoryData.inventory.reduce(
        (sum, item) => sum + item.stockQuantity * (item.price || 0),
        0
      );

      setStats({ totalProducts, lowStock, outOfStock, totalValue });
    } catch (error) {
      console.error("Failed to fetch inventory:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTransactionHistory = async (productId: string) => {
    try {
      const transactions = await firestoreInventoryApi.getTransactions(productId, 20);
      setTransactions(transactions);
    } catch (error) {
      console.error("Failed to fetch transactions:", error);
    }
  };

  const filteredInventory = inventory.filter((item) => {
    return (
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.barcode.includes(search) ||
      item.sku.toLowerCase().includes(search.toLowerCase())
    );
  });

  const getStockStatus = (item: InventoryItem) => {
    if (item.stockQuantity === 0) return "out";
    if (item.stockQuantity <= item.lowStockThreshold) return "critical";
    if (item.stockQuantity <= item.lowStockThreshold * 2) return "low";
    return "healthy";
  };

  const STATUS_EXPORT_LABELS: Record<string, string> = {
    out: "Out of Stock",
    critical: "Critical",
    low: "Low Stock",
    healthy: "Healthy",
  };

  // Exports what's on screen — respects search + "low stock only" filter.
  const handleExportCSV = () => {
    if (filteredInventory.length === 0) {
      toast.info("No inventory to export");
      return;
    }

    const headers = [
      "Name",
      "SKU",
      "Barcode",
      "Category",
      "Stock Quantity",
      "Low Stock Threshold",
      "Status",
      "Price",
      "Stock Value",
      "Variants",
    ];

    const rows: (string | number | null | undefined)[][] = filteredInventory.map((item) => [
      item.name,
      item.sku,
      item.barcode,
      item.category,
      item.stockQuantity,
      item.lowStockThreshold,
      STATUS_EXPORT_LABELS[getStockStatus(item)],
      item.price || 0,
      item.stockQuantity * (item.price || 0),
      item.variants?.map((v) => `${getVariantLabel(v)}: ${v.stockQuantity}`).join(" | ") ?? "",
    ]);

    const csv = toCSV(headers, rows);
    downloadCSV(`inventory-${todayISO()}.csv`, csv);
    toast.success("Export complete", `${filteredInventory.length} item(s) exported`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Inventory</h1>
          <p className="text-gray-500 dark:text-gray-400">
            Track and manage stock levels
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate("/admin/scan-inventory")}
            className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white
                     rounded-lg hover:bg-opacity-90"
          >
            <Scan className="w-4 h-4" />
            Scan to Restock
          </button>
          <button
            onClick={fetchInventory}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border
                     text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button
            onClick={handleExportCSV}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border
                     text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary
                     disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Products"
          value={stats?.totalProducts || 0}
          icon={Package}
          color="blue"
        />
        <StatCard
          label="Low Stock"
          value={stats?.lowStock || 0}
          icon={AlertTriangle}
          color="amber"
        />
        <StatCard
          label="Out of Stock"
          value={stats?.outOfStock || 0}
          icon={PackageX}
          color="red"
        />
        <StatCard
          label="Total Value"
          value={`$${(stats?.totalValue || 0).toFixed(2)}`}
          icon={TrendingUp}
          color="green"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, SKU, or barcode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>
        <label className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-dark-bgTertiary">
          <input
            type="checkbox"
            checked={showLowStockOnly}
            onChange={(e) => setShowLowStockOnly(e.target.checked)}
            className="w-4 h-4 text-brand-primary rounded focus:ring-brand-primary"
          />
          <span className="text-gray-700 dark:text-gray-300">Low stock only</span>
        </label>
      </div>

      {/* Inventory Table */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredInventory.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Package className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No inventory items found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-dark-bgTertiary">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    SKU
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Stock
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                {filteredInventory.map((item) => {
                  const status = getStockStatus(item);
                  return (
                    <motion.tr
                      key={item.productId}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg flex items-center justify-center">
                            <Package className="w-5 h-5 text-gray-400" />
                          </div>
                          <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600 dark:text-gray-400">
                        {item.sku}
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 text-xs font-medium bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-full">
                          {item.category}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-lg font-bold ${
                              status === "out"
                                ? "text-red-600"
                                : status === "critical"
                                ? "text-red-500"
                                : status === "low"
                                ? "text-amber-500"
                                : "text-green-600"
                            }`}
                          >
                            {item.stockQuantity}
                          </span>
                          <span className="text-sm text-gray-400">
                            / min {item.lowStockThreshold}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${
                            status === "out"
                              ? "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"
                              : status === "critical"
                              ? "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"
                              : status === "low"
                              ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                              : "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                          }`}
                        >
                          {status === "out"
                            ? "Out of Stock"
                            : status === "critical"
                            ? "Critical"
                            : status === "low"
                            ? "Low Stock"
                            : "Healthy"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setShowAdjustModal(item)}
                            className="flex items-center gap-1 px-3 py-1 text-sm bg-brand-primary text-white rounded-lg hover:bg-opacity-90"
                          >
                            <Plus className="w-3 h-3" />
                            Adjust
                          </button>
                          <button
                            onClick={() => {
                              setShowHistoryModal(item.productId);
                              fetchTransactionHistory(item.productId);
                            }}
                            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg"
                            title="View History"
                          >
                            <History className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Adjust Stock Modal */}
      <AnimatePresence>
        {showAdjustModal && (
          <AdjustStockModal
            item={showAdjustModal}
            userId={user?.uid || ""}
            onClose={() => setShowAdjustModal(null)}
            onSuccess={() => {
              setShowAdjustModal(null);
              fetchInventory();
            }}
          />
        )}
      </AnimatePresence>

      {/* History Modal */}
      <AnimatePresence>
        {showHistoryModal && (
          <HistoryModal
            productId={showHistoryModal}
            transactions={transactions}
            onClose={() => setShowHistoryModal(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  color: "blue" | "amber" | "red" | "green";
}) {
  const colorClasses = {
    blue: "bg-blue-100 dark:bg-blue-900/30 text-blue-600",
    amber: "bg-amber-100 dark:bg-amber-900/30 text-amber-600",
    red: "bg-red-100 dark:bg-red-900/30 text-red-600",
    green: "bg-green-100 dark:bg-green-900/30 text-green-600",
  };

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 shadow-sm">
      <div className={`inline-flex items-center justify-center w-10 h-10 rounded-lg mb-3 ${colorClasses[color]}`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
    </div>
  );
}

function AdjustStockModal({
  item,
  userId,
  onClose,
  onSuccess,
}: {
  item: InventoryItem;
  userId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [adjustmentType, setAdjustmentType] = useState<"add" | "remove" | "set">("add");
  const [quantity, setQuantity] = useState(0);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Variant support
  const [variants, setVariants] = useState<Array<{ id: string; size?: string; color?: string; stockQuantity: number }>>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [loadingVariants, setLoadingVariants] = useState(false);

  // Fetch product to check for variants
  useEffect(() => {
    const fetchVariants = async () => {
      setLoadingVariants(true);
      try {
        const product = await firestoreProductsApi.get(item.productId);
        if (product?.hasVariants && product.variants && product.variants.length > 0) {
          setVariants(product.variants);
        }
      } catch {
        // Non-critical — just won't show variant selector
      } finally {
        setLoadingVariants(false);
      }
    };
    fetchVariants();
  }, [item.productId]);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId);
  const currentStock = selectedVariant ? selectedVariant.stockQuantity : item.stockQuantity;

  const handleSubmit = async () => {
    const isQuantityValid = adjustmentType === "set" ? quantity >= 0 : quantity > 0;
    if (!isQuantityValid || !reason) {
      setError(adjustmentType === "set" ? "Please enter quantity and reason" : "Please enter a positive quantity and reason");
      return;
    }
    if (variants.length > 0 && !selectedVariantId) {
      setError("Please select a variant");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let adjustQuantity = quantity;
      if (adjustmentType === "remove") {
        adjustQuantity = -quantity;
      } else if (adjustmentType === "set") {
        adjustQuantity = quantity - currentStock;
      }

      if (selectedVariantId) {
        await firestoreInventoryApi.adjustVariantStock(
          item.productId, selectedVariantId, adjustQuantity, reason, userId, undefined, notes || undefined
        );
      } else {
        await firestoreInventoryApi.adjust(item.productId, adjustQuantity, reason, userId, undefined, notes || undefined);
      }
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to adjust stock");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl max-w-md w-full p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Adjust Stock</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="mb-4">
          <p className="text-gray-700 dark:text-gray-300">{item.name}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Current stock: <span className="font-semibold">{currentStock}</span>
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
            {error}
          </div>
        )}

        <div className="space-y-4">
          {/* Variant Selector */}
          {variants.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Variant
              </label>
              <select
                value={selectedVariantId}
                onChange={(e) => { setSelectedVariantId(e.target.value); setQuantity(0); }}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
              >
                <option value="" disabled>Select a variant...</option>
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {getVariantLabel(v)} (stock: {v.stockQuantity})
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Total stock across variants: {variants.reduce((sum, v) => sum + (v.stockQuantity || 0), 0)}
              </p>
            </div>
          )}

          {/* Adjustment Type */}
          <div className="flex gap-2">
            {[
              { value: "add", label: "Add", icon: Plus },
              { value: "remove", label: "Remove", icon: Minus },
              { value: "set", label: "Set to", icon: Package },
            ].map((type) => (
              <button
                key={type.value}
                onClick={() => setAdjustmentType(type.value as any)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border-2 transition-colors ${
                  adjustmentType === type.value
                    ? "border-brand-primary bg-brand-primary/10 text-brand-primary"
                    : "border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-400"
                }`}
              >
                <type.icon className="w-4 h-4" />
                {type.label}
              </button>
            ))}
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Quantity
            </label>
            <input
              type="number"
              min="0"
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
            />
          </div>

          {/* Reason */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Reason
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
            >
              <option value="">Select reason...</option>
              <option value="Restock">Restock from supplier</option>
              <option value="Inventory count">Inventory count adjustment</option>
              <option value="Damaged">Damaged items</option>
              <option value="Returned to supplier">Returned to supplier</option>
              <option value="Other">Other</option>
            </select>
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
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white resize-none"
            />
          </div>

          {/* Preview */}
          {(adjustmentType === "set" ? quantity >= 0 : quantity > 0) && (
            <div className="p-3 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                New stock will be:{" "}
                <span className="font-semibold text-gray-900 dark:text-white">
                  {adjustmentType === "add"
                    ? currentStock + quantity
                    : adjustmentType === "remove"
                    ? Math.max(0, currentStock - quantity)
                    : quantity}
                </span>
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 py-2 border border-gray-300 dark:border-dark-border text-gray-700
                       dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || (adjustmentType === "set" ? quantity < 0 : !quantity) || !reason}
              className="flex-1 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
                       disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              Apply
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function HistoryModal({
  productId,
  transactions,
  onClose,
}: {
  productId: string;
  transactions: InventoryTransaction[];
  onClose: () => void;
}) {
  const typeColors = {
    sale: "bg-blue-100 dark:bg-blue-900/30 text-blue-600",
    restock: "bg-green-100 dark:bg-green-900/30 text-green-600",
    internal_use: "bg-amber-100 dark:bg-amber-900/30 text-amber-600",
    adjustment: "bg-purple-100 dark:bg-purple-900/30 text-purple-600",
    return: "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600",
    order_edit_restore: "bg-teal-100 dark:bg-teal-900/30 text-teal-600",
    order_edit_deduct: "bg-orange-100 dark:bg-orange-900/30 text-orange-600",
  } as Record<string, string>;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl max-w-lg w-full max-h-[80vh] overflow-hidden"
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Transaction History</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[60vh]">
          {transactions.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              No transactions found
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-dark-border">
              {transactions.map((tx) => (
                <div key={tx.id} className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${typeColors[tx.type]}`}>
                      {tx.type.replace("_", " ")}
                    </span>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      {tx.createdAt ? new Date(tx.createdAt).toLocaleString() : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {tx.quantity > 0 ? (
                      <TrendingUp className="w-4 h-4 text-green-500" />
                    ) : (
                      <TrendingDown className="w-4 h-4 text-red-500" />
                    )}
                    <span
                      className={`font-semibold ${tx.quantity > 0 ? "text-green-600" : "text-red-600"}`}
                    >
                      {tx.quantity > 0 ? "+" : ""}
                      {tx.quantity}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400">
                      ({tx.previousStock} → {tx.newStock})
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{tx.reason}</p>
                  {tx.notes && (
                    <p className="text-sm text-gray-500 dark:text-gray-500 mt-1 italic">{tx.notes}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
