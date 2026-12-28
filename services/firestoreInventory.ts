/**
 * Direct Firestore service for inventory management
 * This bypasses the API and talks directly to Firestore
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  Timestamp,
  limit,
  runTransaction,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";
import type { ProductVariant } from "./firestoreProducts";

export interface InventoryTransaction {
  id: string;
  productId: string;
  productName: string;
  type: "sale" | "restock" | "internal_use" | "adjustment" | "return" | "order_edit_restore" | "order_edit_deduct";
  quantity: number; // Negative for deductions
  previousStock: number;
  newStock: number;
  reason?: string;
  userId: string;
  userName?: string;
  orderId?: string;
  notes?: string;
  createdAt?: string;
}

export interface LowStockAlert {
  productId: string;
  productName: string;
  currentStock: number;
  threshold: number;
  barcode: string;
}

export interface InventoryItem {
  productId: string;
  name: string;
  barcode: string;
  sku: string;
  stockQuantity: number;
  lowStockThreshold: number;
  category: string;
  price: number;
  isLowStock: boolean;
  variants?: ProductVariant[];
}

const getTransactionsCollection = () => getRegionCollections(getActiveRegion()).inventoryTransactions;
const getProductsCollection = () => getRegionCollections(getActiveRegion()).products;

// Get Firestore collection reference
const getTransactionsRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - inventory transactions will not be available");
    return null;
  }
  return collection(db, getTransactionsCollection());
};

const getProductsRef = () => {
  if (!db) return null;
  return collection(db, getProductsCollection());
};

// Convert Firestore doc to InventoryTransaction
const docToTransaction = (doc: any): InventoryTransaction => {
  const data = doc.data();
  return {
    id: doc.id,
    productId: data.productId || "",
    productName: data.productName || "",
    type: data.type || "adjustment",
    quantity: data.quantity || 0,
    previousStock: data.previousStock || 0,
    newStock: data.newStock || 0,
    reason: data.reason,
    userId: data.userId || "",
    userName: data.userName,
    orderId: data.orderId,
    notes: data.notes,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
  };
};

export const firestoreInventoryApi = {
  // Adjust stock (generic adjustment)
  adjust: async (
    productId: string,
    quantity: number, // Can be positive or negative
    reason: string,
    userId: string,
    userName?: string,
    notes?: string
  ): Promise<InventoryTransaction> => {
    if (!db) throw new Error("Firestore not initialized");

    const productRef = doc(db, getProductsCollection(), productId);
    const transactionsRef = getTransactionsRef();
    if (!transactionsRef) throw new Error("Firestore not initialized");

    // Use transaction to ensure consistency
    const transaction = await runTransaction(db, async (t) => {
      const productDoc = await t.get(productRef);
      if (!productDoc.exists()) {
        throw new Error("Product not found");
      }

      const productData = productDoc.data();
      const previousStock = productData.stockQuantity || 0;
      const newStock = Math.max(0, previousStock + quantity);

      // Update product stock
      t.update(productRef, {
        stockQuantity: newStock,
        updatedAt: Timestamp.now(),
      });

      // Create transaction record
      const now = Timestamp.now();
      const transactionData: Record<string, unknown> = {
        productId,
        productName: productData.name || "",
        type: "adjustment" as const,
        quantity,
        previousStock,
        newStock,
        reason,
        userId,
        createdAt: now,
      };
      if (userName) transactionData.userName = userName;
      if (notes) transactionData.notes = notes;

      return { transactionData, previousStock, newStock, productName: productData.name };
    });

    // Add transaction record outside of transaction
    const docRef = await addDoc(transactionsRef, transaction.transactionData);

    return {
      id: docRef.id,
      productId,
      productName: transaction.productName,
      type: "adjustment",
      quantity,
      previousStock: transaction.previousStock,
      newStock: transaction.newStock,
      reason,
      userId,
      userName,
      notes,
      createdAt: new Date().toISOString(),
    };
  },

  // Record internal use
  recordInternalUse: async (
    productId: string,
    quantity: number,
    reason: string,
    userId: string,
    userName?: string,
    notes?: string
  ): Promise<InventoryTransaction> => {
    if (!db) throw new Error("Firestore not initialized");

    const productRef = doc(db, getProductsCollection(), productId);
    const transactionsRef = getTransactionsRef();
    if (!transactionsRef) throw new Error("Firestore not initialized");

    const productDoc = await getDoc(productRef);
    if (!productDoc.exists()) {
      throw new Error("Product not found");
    }

    const productData = productDoc.data();
    const previousStock = productData.stockQuantity || 0;
    const newStock = Math.max(0, previousStock - quantity);

    // Update product stock
    await updateDoc(productRef, {
      stockQuantity: newStock,
      updatedAt: Timestamp.now(),
    });

    // Create transaction record
    const now = Timestamp.now();
    const transactionData: Record<string, unknown> = {
      productId,
      productName: productData.name || "",
      type: "internal_use" as const,
      quantity: -quantity, // Negative for deduction
      previousStock,
      newStock,
      reason,
      userId,
      createdAt: now,
    };
    if (userName) transactionData.userName = userName;
    if (notes) transactionData.notes = notes;

    const docRef = await addDoc(transactionsRef, transactionData);

    return {
      id: docRef.id,
      ...transactionData,
      createdAt: now.toDate().toISOString(),
    };
  },

  // Deduct stock for sale
  deductForSale: async (
    productId: string,
    quantity: number,
    orderId: string,
    userId?: string
  ): Promise<InventoryTransaction> => {
    if (!db) throw new Error("Firestore not initialized");

    const productRef = doc(db, getProductsCollection(), productId);
    const transactionsRef = getTransactionsRef();
    if (!transactionsRef) throw new Error("Firestore not initialized");

    const productDoc = await getDoc(productRef);
    if (!productDoc.exists()) {
      throw new Error("Product not found");
    }

    const productData = productDoc.data();
    const previousStock = productData.stockQuantity || 0;
    const newStock = Math.max(0, previousStock - quantity);

    // Update product stock
    await updateDoc(productRef, {
      stockQuantity: newStock,
      updatedAt: Timestamp.now(),
    });

    // Create transaction record
    const now = Timestamp.now();
    const transactionData = {
      productId,
      productName: productData.name || "",
      type: "sale" as const,
      quantity: -quantity,
      previousStock,
      newStock,
      reason: "Sale",
      userId: userId || "system",
      orderId,
      createdAt: now,
    };

    const docRef = await addDoc(transactionsRef, transactionData);

    return {
      id: docRef.id,
      ...transactionData,
      createdAt: now.toDate().toISOString(),
    };
  },

  // Restock product
  restock: async (
    productId: string,
    quantity: number,
    userId: string,
    userName?: string,
    notes?: string
  ): Promise<InventoryTransaction> => {
    if (!db) throw new Error("Firestore not initialized");

    const productRef = doc(db, getProductsCollection(), productId);
    const transactionsRef = getTransactionsRef();
    if (!transactionsRef) throw new Error("Firestore not initialized");

    const productDoc = await getDoc(productRef);
    if (!productDoc.exists()) {
      throw new Error("Product not found");
    }

    const productData = productDoc.data();
    const previousStock = productData.stockQuantity || 0;
    const newStock = previousStock + quantity;

    // Update product stock
    await updateDoc(productRef, {
      stockQuantity: newStock,
      updatedAt: Timestamp.now(),
    });

    // Create transaction record
    const now = Timestamp.now();
    const transactionData: Record<string, unknown> = {
      productId,
      productName: productData.name || "",
      type: "restock" as const,
      quantity: quantity, // Positive for addition
      previousStock,
      newStock,
      reason: "Restock",
      userId,
      createdAt: now,
    };
    if (userName) transactionData.userName = userName;
    if (notes) transactionData.notes = notes;

    const docRef = await addDoc(transactionsRef, transactionData);

    return {
      id: docRef.id,
      ...transactionData,
      createdAt: now.toDate().toISOString(),
    };
  },

  // Get low stock alerts
  getLowStock: async (): Promise<LowStockAlert[]> => {
    try {
      const productsRef = getProductsRef();
      if (!productsRef) return [];

      const snapshot = await getDocs(productsRef);
      const alerts: LowStockAlert[] = [];

      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        const currentStock = data.stockQuantity || 0;
        const threshold = data.lowStockThreshold || 10;
        // Use name, title, or productName field, with fallback to barcode/SKU
        const productName = data.name || data.title || data.productName ||
          (data.barcode ? `Barcode: ${data.barcode}` : null) ||
          (data.sku ? `SKU: ${data.sku}` : null) ||
          `Product ${doc.id.slice(0, 8)}`;

        if (currentStock <= threshold && data.isActive !== false) {
          alerts.push({
            productId: doc.id,
            productName,
            currentStock,
            threshold,
            barcode: data.barcode || "",
          });
        }
      });

      // Sort by stock level (lowest first)
      return alerts.sort((a, b) => a.currentStock - b.currentStock);
    } catch (error) {
      console.error("Error getting low stock alerts:", error);
      return [];
    }
  },

  // Get transaction history for a product
  getTransactions: async (
    productId?: string,
    limitCount: number = 50
  ): Promise<InventoryTransaction[]> => {
    try {
      const transactionsRef = getTransactionsRef();
      if (!transactionsRef) return [];

      let q = query(
        transactionsRef,
        orderBy("createdAt", "desc"),
        limit(limitCount)
      );

      if (productId) {
        q = query(
          transactionsRef,
          where("productId", "==", productId),
          orderBy("createdAt", "desc"),
          limit(limitCount)
        );
      }

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToTransaction);
    } catch (error) {
      console.error("Error getting transactions:", error);
      return [];
    }
  },

  // Get inventory list (all products with stock info)
  list: async (params?: { lowStockOnly?: boolean }): Promise<{ inventory: InventoryItem[] }> => {
    try {
      const productsRef = getProductsRef();
      if (!productsRef) return { inventory: [] };

      const snapshot = await getDocs(productsRef);
      let items = snapshot.docs.map((doc) => {
        const data = doc.data();
        const stockQuantity = data.stockQuantity || 0;
        const threshold = data.lowStockThreshold || 10;
        const barcode = data.barcode || "";
        const sku = data.sku || "";
        // Use name, title, or productName field, with fallback to barcode/SKU
        const name = data.name || data.title || data.productName ||
          (barcode ? `Barcode: ${barcode}` : null) ||
          (sku ? `SKU: ${sku}` : null) ||
          `Product ${doc.id.slice(0, 8)}`;

        return {
          productId: doc.id,
          name,
          barcode,
          sku,
          stockQuantity,
          lowStockThreshold: threshold,
          category: data.category || "Uncategorized",
          price: data.price || 0,
          isLowStock: stockQuantity <= threshold,
          variants: Array.isArray(data.variants) && data.variants.length > 0
            ? (data.variants as ProductVariant[])
            : undefined,
        };
      });

      // Filter by low stock if requested
      if (params?.lowStockOnly) {
        items = items.filter((item) => item.isLowStock);
      }

      return { inventory: items };
    } catch (error) {
      console.error("Error getting inventory list:", error);
      return { inventory: [] };
    }
  },

  // Adjust stock for a specific variant
  adjustVariantStock: async (
    productId: string,
    variantId: string,
    quantity: number, // Can be positive or negative
    reason: string,
    userId: string,
    userName?: string,
    notes?: string
  ): Promise<void> => {
    if (!db) throw new Error("Firestore not initialized");

    const productRef = doc(db, getProductsCollection(), productId);
    const transactionsRef = getTransactionsRef();
    if (!transactionsRef) throw new Error("Firestore not initialized");

    const result = await runTransaction(db, async (t) => {
      const productDoc = await t.get(productRef);
      if (!productDoc.exists()) throw new Error("Product not found");

      const productData = productDoc.data();
      const variants = productData.variants || [];
      const variantIndex = variants.findIndex((v: { id: string }) => v.id === variantId);
      if (variantIndex === -1) throw new Error("Variant not found");

      const variant = variants[variantIndex];
      const previousStock = variant.stockQuantity || 0;
      const newStock = Math.max(0, previousStock + quantity);

      // Update the variant in the array
      const updatedVariants = [...variants];
      updatedVariants[variantIndex] = { ...variant, stockQuantity: newStock };

      // Sync parent stockQuantity to sum of all variant stocks
      const totalVariantStock = updatedVariants.reduce(
        (sum: number, v: { stockQuantity?: number }) => sum + (v.stockQuantity || 0), 0
      );

      t.update(productRef, {
        variants: updatedVariants,
        stockQuantity: totalVariantStock,
        updatedAt: Timestamp.now(),
      });

      const variantLabel = variant.options && Object.keys(variant.options).length > 0
        ? Object.values(variant.options).join(" / ")
        : [variant.size, variant.color].filter(Boolean).join(" / ");
      return { previousStock, newStock, productName: productData.name, variantLabel };
    });

    // Create transaction record
    const now = Timestamp.now();
    const transactionData: Record<string, unknown> = {
      productId,
      productName: `${result.productName} (${result.variantLabel})`,
      type: "adjustment" as const,
      quantity,
      previousStock: result.previousStock,
      newStock: result.newStock,
      reason,
      userId,
      variantId,
      createdAt: now,
    };
    if (userName) transactionData.userName = userName;
    if (notes) transactionData.notes = notes;

    await addDoc(transactionsRef!, transactionData);
  },

  // Bulk deduct for order
  bulkDeductForSale: async (
    items: Array<{ productId: string; quantity: number }>,
    orderId: string,
    userId?: string
  ): Promise<void> => {
    if (!db) throw new Error("Firestore not initialized");

    const batch = writeBatch(db);
    const transactionsRef = getTransactionsRef();
    if (!transactionsRef) throw new Error("Firestore not initialized");

    const now = Timestamp.now();

    for (const item of items) {
      const productRef = doc(db, getProductsCollection(), item.productId);
      const productDoc = await getDoc(productRef);

      if (productDoc.exists()) {
        const productData = productDoc.data();
        const previousStock = productData.stockQuantity || 0;
        const newStock = Math.max(0, previousStock - item.quantity);

        // Update product stock
        batch.update(productRef, {
          stockQuantity: newStock,
          updatedAt: now,
        });

        // Create transaction record
        const transactionRef = doc(transactionsRef);
        batch.set(transactionRef, {
          productId: item.productId,
          productName: productData.name || "",
          type: "sale",
          quantity: -item.quantity,
          previousStock,
          newStock,
          reason: "Sale",
          userId: userId || "system",
          orderId,
          createdAt: now,
        });
      }
    }

    await batch.commit();
  },
};

export default firestoreInventoryApi;
