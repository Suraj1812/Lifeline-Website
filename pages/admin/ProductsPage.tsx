import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Search,
  Filter,
  Edit,
  Trash2,
  Package,
  AlertCircle,
  Barcode,
  Upload,
  Star,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { Product } from "@/services/api";
import { firestoreProductsApi, computeBundleStock } from "@/services/firestoreProducts";
import CSVImportModal from "@/components/admin/CSVImportModal";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/services/firebase";
import { isStagingMode } from "@/services/collectionNames";

// Use Firestore directly (no backend needed)
const productService = firestoreProductsApi;

const settingsDocRef = () => doc(db, isStagingMode ? "staging_settings" : "settings", "store");

export default function ProductsPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [categoryOrder, setCategoryOrder] = useState<string[]>([]);
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchCategoryOrder();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const data = await productService.list();
      const fetched = data?.products || [];
      // Auto-normalize: if all products in any category share the same sortOrder,
      // assign sequential values so reorder arrows work immediately
      const byCategory = new Map<string, Product[]>();
      for (const p of fetched) {
        const cat = p.category || "Uncategorized";
        if (!byCategory.has(cat)) byCategory.set(cat, []);
        byCategory.get(cat)!.push(p);
      }
      const updates: { id: string; sortOrder: number }[] = [];
      for (const group of byCategory.values()) {
        const allSame = group.every((p) => (p.sortOrder ?? 0) === (group[0].sortOrder ?? 0));
        if (allSame && group.length > 1) {
          group.forEach((p, i) => {
            p.sortOrder = i;
            updates.push({ id: p.id, sortOrder: i });
          });
        }
      }
      // Fire-and-forget Firestore normalization writes
      if (updates.length > 0) {
        Promise.all(
          updates.map((u) => productService.update(u.id, { sortOrder: u.sortOrder }))
        ).catch((err) => console.error("Failed to normalize sortOrder:", err));
      }
      setProducts(fetched);
    } catch (error) {
      console.error("Failed to fetch products:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await productService.getCategories();
      setCategories(data?.categories || []);
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  const fetchCategoryOrder = async () => {
    try {
      const snap = await getDoc(settingsDocRef());
      if (snap.exists() && snap.data()?.categoryOrder) {
        setCategoryOrder(snap.data().categoryOrder);
      }
    } catch (error) {
      console.error("Failed to fetch category order:", error);
    }
  };

  const handleDelete = async (productId: string) => {
    setDeleting(true);
    try {
      await productService.delete(productId);
      setProducts(products.filter((p) => p.id !== productId));
      setSelectedProducts((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
      setShowDeleteModal(null);
    } catch (error) {
      console.error("Failed to delete product:", error);
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    setDeleting(true);
    try {
      const idsToDelete: string[] = Array.from(selectedProducts);
      await Promise.all(idsToDelete.map((id: string) => productService.delete(id)));
      setProducts(products.filter((p) => !selectedProducts.has(p.id)));
      setSelectedProducts(new Set());
      setShowBulkDeleteModal(false);
    } catch (error) {
      console.error("Failed to delete products:", error);
    } finally {
      setDeleting(false);
    }
  };

  const handleMoveProduct = async (product: Product, direction: "up" | "down") => {
    const cat = product.category || "Uncategorized";
    // Get all products in the same category, sorted by sortOrder
    const categoryProducts = products
      .filter((p) => (p.category || "Uncategorized") === cat)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const idx = categoryProducts.findIndex((p) => p.id === product.id);
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= categoryProducts.length) return;

    const neighbor = categoryProducts[swapIdx];
    const newOrderA = swapIdx; // product gets neighbor's position
    const newOrderB = idx; // neighbor gets product's position

    try {
      await Promise.all([
        productService.update(product.id, { sortOrder: newOrderA }),
        productService.update(neighbor.id, { sortOrder: newOrderB }),
      ]);
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id === product.id) return { ...p, sortOrder: newOrderA };
          if (p.id === neighbor.id) return { ...p, sortOrder: newOrderB };
          return p;
        })
      );
    } catch (error) {
      console.error("Failed to reorder products:", error);
    }
  };

  const handleMoveCategoryOrder = async (cat: string, direction: "up" | "down") => {
    const idx = sortedCategories.indexOf(cat);
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sortedCategories.length) return;

    const newOrder = [...sortedCategories];
    [newOrder[idx], newOrder[swapIdx]] = [newOrder[swapIdx], newOrder[idx]];
    setCategoryOrder(newOrder);

    try {
      const snap = await getDoc(settingsDocRef());
      const existing = snap.exists() ? snap.data() : {};
      await setDoc(settingsDocRef(), { ...existing, categoryOrder: newOrder }, { merge: true });
    } catch (error) {
      console.error("Failed to save category order:", error);
    }
  };

  const toggleCategoryCollapse = (cat: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedProducts.size === filteredProducts.length) {
      setSelectedProducts(new Set());
    } else {
      setSelectedProducts(new Set(filteredProducts.map((p) => p.id)));
    }
  };

  const toggleSelectProduct = (productId: string) => {
    setSelectedProducts((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase()) ||
      product.barcode.includes(search) ||
      product.sku.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = !categoryFilter || product.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  // Build category grouping
  const groupedByCategory = useMemo(() => {
    const groups = new Map<string, Product[]>();
    for (const p of filteredProducts) {
      const cat = p.category || "Uncategorized";
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat)!.push(p);
    }
    // Sort products within each category by sortOrder
    for (const group of groups.values()) {
      group.sort((a, b) => {
        const oA = a.sortOrder ?? 0;
        const oB = b.sortOrder ?? 0;
        if (oA !== oB) return oA - oB;
        const dA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dB - dA;
      });
    }
    return groups;
  }, [filteredProducts]);

  const sortedCategories = useMemo(() => {
    const allCats = Array.from(groupedByCategory.keys());
    // Sort by categoryOrder first, then alphabetically for unordered ones
    allCats.sort((a, b) => {
      const idxA = categoryOrder.indexOf(a);
      const idxB = categoryOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
    return allCats;
  }, [groupedByCategory, categoryOrder]);

  // Whether to show grouped view: no category filter and no search
  const showGrouped = !categoryFilter && !search;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Products</h1>
          <p className="text-gray-500 dark:text-gray-400">
            Manage your product catalog ({products.length} products)
          </p>
        </div>
        <div className="flex items-center gap-3">
          {selectedProducts.size > 0 && (
            <button
              onClick={() => setShowBulkDeleteModal(true)}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white
                       rounded-lg font-medium hover:bg-red-700 transition-colors"
            >
              <Trash2 className="w-5 h-5" />
              Delete ({selectedProducts.size})
            </button>
          )}
          <button
            onClick={() => setShowImportModal(true)}
            className="flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border
                     text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
          >
            <Upload className="w-5 h-5" />
            Import CSV
          </button>
          <Link
            to="/admin/products/new"
            className="flex items-center justify-center gap-2 px-4 py-2 bg-brand-primary text-white
                     rounded-lg font-medium hover:bg-opacity-90 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Product
          </Link>
        </div>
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
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="pl-10 pr-8 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary appearance-none cursor-pointer"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Package className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">
              {search || categoryFilter ? "No products match your filters" : "No products yet"}
            </p>
            {!search && !categoryFilter && (
              <Link
                to="/admin/products/new"
                className="mt-4 text-brand-primary hover:underline"
              >
                Add your first product
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-dark-bgTertiary">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={filteredProducts.length > 0 && selectedProducts.size === filteredProducts.length}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 rounded border-gray-300 dark:border-dark-border text-brand-primary
                               focus:ring-brand-primary cursor-pointer"
                    />
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider w-20">
                    Order
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    SKU / Barcode
                  </th>
                  {!showGrouped && (
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Category
                    </th>
                  )}
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Price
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
                {showGrouped ? (
                  // Grouped view: category sections with collapsible product rows
                  sortedCategories.map((cat, catIdx) => {
                    const catProducts = groupedByCategory.get(cat) || [];
                    const isCollapsed = collapsedCategories.has(cat);
                    return (
                      <React.Fragment key={cat}>
                        {/* Category header row */}
                        <tr className="bg-gray-100 dark:bg-dark-bgTertiary/70">
                          <td colSpan={8} className="px-4 py-2.5">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => toggleCategoryCollapse(cat)}
                                  className="p-0.5 hover:bg-gray-200 dark:hover:bg-dark-bgTertiary rounded transition-colors"
                                >
                                  {isCollapsed ? (
                                    <ChevronRight className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                                  )}
                                </button>
                                <span className="font-semibold text-gray-900 dark:text-white text-sm">
                                  {cat}
                                </span>
                                <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-200 dark:bg-dark-bg px-2 py-0.5 rounded-full">
                                  {catProducts.length}
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5">
                                <button
                                  onClick={() => handleMoveCategoryOrder(cat, "up")}
                                  disabled={catIdx === 0}
                                  className="p-1 hover:bg-gray-200 dark:hover:bg-dark-bgTertiary rounded transition-colors
                                           disabled:opacity-30 disabled:cursor-not-allowed"
                                  title="Move category up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
                                </button>
                                <button
                                  onClick={() => handleMoveCategoryOrder(cat, "down")}
                                  disabled={catIdx === sortedCategories.length - 1}
                                  className="p-1 hover:bg-gray-200 dark:hover:bg-dark-bgTertiary rounded transition-colors
                                           disabled:opacity-30 disabled:cursor-not-allowed"
                                  title="Move category down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                        {/* Product rows within category */}
                        {!isCollapsed && catProducts.map((product, prodIdx) => (
                          <ProductRow
                            key={product.id}
                            product={product}
                            isFirst={prodIdx === 0}
                            isLast={prodIdx === catProducts.length - 1}
                            onMoveUp={() => handleMoveProduct(product, "up")}
                            onMoveDown={() => handleMoveProduct(product, "down")}
                            onEdit={() => navigate(`/admin/products/${product.id}`)}
                            onDelete={() => setShowDeleteModal(product.id)}
                            isSelected={selectedProducts.has(product.id)}
                            onToggleSelect={() => toggleSelectProduct(product.id)}
                            onClick={() => navigate(`/admin/products/${product.id}`)}
                            showCategory={false}
                            allProducts={products}
                          />
                        ))}
                      </React.Fragment>
                    );
                  })
                ) : (
                  // Flat view: single category filter or search active
                  filteredProducts
                    .sort((a, b) => {
                      const oA = a.sortOrder ?? 0;
                      const oB = b.sortOrder ?? 0;
                      if (oA !== oB) return oA - oB;
                      const dA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                      const dB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                      return dB - dA;
                    })
                    .map((product, idx) => (
                      <ProductRow
                        key={product.id}
                        product={product}
                        isFirst={idx === 0}
                        isLast={idx === filteredProducts.length - 1}
                        onMoveUp={() => handleMoveProduct(product, "up")}
                        onMoveDown={() => handleMoveProduct(product, "down")}
                        onEdit={() => navigate(`/admin/products/${product.id}`)}
                        onDelete={() => setShowDeleteModal(product.id)}
                        isSelected={selectedProducts.has(product.id)}
                        onToggleSelect={() => toggleSelectProduct(product.id)}
                        onClick={() => navigate(`/admin/products/${product.id}`)}
                        showCategory={!categoryFilter}
                        allProducts={products}
                      />
                    ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && (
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
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Delete Product?
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    Are you sure? This action cannot be undone.
                  </p>
                </div>
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowDeleteModal(null)}
                  className="px-4 py-2 border border-gray-300 dark:border-dark-border text-gray-700
                           dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(showDeleteModal)}
                  disabled={deleting}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700
                           disabled:opacity-50 flex items-center gap-2"
                >
                  {deleting && (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  )}
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bulk Delete Confirmation Modal */}
      <AnimatePresence>
        {showBulkDeleteModal && (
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
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Delete {selectedProducts.size} Product{selectedProducts.size > 1 ? 's' : ''}?
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    Are you sure? This action cannot be undone.
                  </p>
                </div>
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowBulkDeleteModal(false)}
                  className="px-4 py-2 border border-gray-300 dark:border-dark-border text-gray-700
                           dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkDelete}
                  disabled={deleting}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700
                           disabled:opacity-50 flex items-center gap-2"
                >
                  {deleting && (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  )}
                  Delete All
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CSV Import Modal */}
      <CSVImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImportComplete={fetchProducts}
      />
    </div>
  );
}

// Extracted product row component used in both grouped and flat views
interface ProductRowProps {
  product: Product;
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEdit: () => void;
  onDelete: () => void;
  isSelected: boolean;
  onToggleSelect: () => void;
  onClick: () => void;
  showCategory: boolean;
  allProducts: Product[];
}

function ProductRow({
  product, isFirst, isLast, onMoveUp, onMoveDown, onEdit, onDelete,
  isSelected, onToggleSelect, onClick, showCategory, allProducts,
}: ProductRowProps) {
  const displayStock = product.isBundle && product.bundleItems
    ? computeBundleStock(product.bundleItems as any, allProducts as any)
    : product.stockQuantity;
  return (
    <motion.tr
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={onClick}
      className="hover:bg-gray-50 dark:hover:bg-dark-bgTertiary cursor-pointer"
    >
      <td className="px-4 py-4">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggleSelect}
          onClick={(e) => e.stopPropagation()}
          className="w-4 h-4 rounded border-gray-300 dark:border-dark-border text-brand-primary
                   focus:ring-brand-primary cursor-pointer"
        />
      </td>
      <td className="px-3 py-4">
        <div className="flex items-center justify-center gap-0.5">
          <button
            onClick={(e) => { e.stopPropagation(); onMoveUp(); }}
            disabled={isFirst}
            className="p-1 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded transition-colors
                     disabled:opacity-30 disabled:cursor-not-allowed"
            title="Move up"
          >
            <ArrowUp className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onMoveDown(); }}
            disabled={isLast}
            className="p-1 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded transition-colors
                     disabled:opacity-30 disabled:cursor-not-allowed"
            title="Move down"
          >
            <ArrowDown className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>
      </td>
      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg overflow-hidden flex-shrink-0">
            {product.images?.[0] ? (
              <img
                src={product.images[0]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Package className="w-6 h-6 text-gray-400" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex items-center gap-2">
            <p className="font-medium text-gray-900 dark:text-white truncate">
              {product.name}
            </p>
            {product.isFeatured && (
              <Star className="w-4 h-4 text-amber-500 fill-amber-500 flex-shrink-0" />
            )}
            {product.isBundle && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 rounded-full flex-shrink-0">
                <Package className="w-3 h-3" />
                Bundle
              </span>
            )}
          </div>
        </div>
      </td>
      <td className="px-6 py-4">
        <div className="text-sm">
          <p className="text-gray-900 dark:text-white">{product.sku}</p>
          <p className="text-gray-500 dark:text-gray-400 flex items-center gap-1">
            <Barcode className="w-3 h-3" />
            {product.barcode}
          </p>
        </div>
      </td>
      {showCategory && (
        <td className="px-6 py-4">
          <span className="px-2 py-1 text-xs font-medium bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-full">
            {product.category}
          </span>
        </td>
      )}
      <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">
        ${product.price.toFixed(2)}
      </td>
      <td className="px-6 py-4">
        <span
          className={`font-medium ${displayStock <= product.lowStockThreshold
            ? "text-red-600"
            : displayStock <= product.lowStockThreshold * 2
              ? "text-amber-600"
              : "text-green-600"
            }`}
        >
          {displayStock}
        </span>
      </td>
      <td className="px-6 py-4">
        <span
          className={`px-2 py-1 text-xs font-medium rounded-full ${product.isActive
            ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
            : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400"
            }`}
        >
          {product.isActive ? "Active" : "Inactive"}
        </span>
      </td>
      <td className="px-6 py-4 text-right">
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
            title="Edit"
          >
            <Edit className="w-4 h-4 text-gray-600 dark:text-gray-400" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4 text-red-600" />
          </button>
        </div>
      </td>
    </motion.tr>
  );
}
