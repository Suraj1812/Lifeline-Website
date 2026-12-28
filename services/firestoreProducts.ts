/**
 * Direct Firestore service for products
 * This bypasses the API and talks directly to Firestore
 * Use this when backend functions are not deployed
 */
import {
    collection,
    doc,
    getDocs,
    getDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

export interface VariationAxis {
    name: string;       // "Size", "Color", "Language", "Material"
    values: string[];   // ["Small", "Medium", "Large"]
}

export const MAX_VARIATION_AXES = 3;
export const MAX_TOTAL_VARIANTS = 100;

export interface ProductVariant {
    id: string;
    sku: string;
    barcode: string;
    size?: string;
    color?: string;
    options?: Record<string, string>; // { "Size": "Medium", "Color": "Red", "Language": "English" }
    price?: number; // Override parent price
    stockQuantity: number;
    lowStockThreshold: number;
    images?: string[];
    weight?: number;
    isActive: boolean;
}

export interface BundleItem {
    productId: string;
    quantity: number;        // how many of this product in the bundle
    name: string;            // denormalized for display
    price: number;           // individual price at bundle creation
    image: string;           // first image of component
}

export interface Product {
    id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    barcode: string;
    sku: string;
    images: string[];
    stockQuantity: number;
    lowStockThreshold: number;
    isActive: boolean;
    isFeatured: boolean;
    weight?: number;
    hasVariants?: boolean;
    variants?: ProductVariant[];
    availableSizes?: string[];
    availableColors?: string[];
    variationAxes?: VariationAxis[];
    sortOrder?: number;
    isSubscribable?: boolean;
    subscriptionIntervals?: ("weekly" | "biweekly" | "monthly")[];
    subscriptionDiscount?: number; // percent off for subscribers
    isBundle?: boolean;
    bundleItems?: BundleItem[];
    createdAt?: string;
    updatedAt?: string;
}

/**
 * Compute available stock for a bundle based on its component products.
 * Returns min(componentStock / componentQty) across all components.
 */
export function computeBundleStock(bundleItems: BundleItem[], allProducts: Product[]): number {
    if (!bundleItems || bundleItems.length === 0) return 0;
    const productMap = new Map(allProducts.map(p => [p.id, p]));
    let minAvailable = Infinity;
    for (const item of bundleItems) {
        const product = productMap.get(item.productId);
        if (!product) return 0; // component not found
        const available = Math.floor(product.stockQuantity / item.quantity);
        if (available < minAvailable) minAvailable = available;
    }
    return minAvailable === Infinity ? 0 : minAvailable;
}

const getProductsCollection = () => getRegionCollections(getActiveRegion()).products;

// The shop pages show the real catalogue, read-only. The admin and POS pages, and every change, use the test products.
const getShownCollection = () => {
    const isStaffPage = /^\/(admin|pos)(\/|$)/.test(window.location.pathname);
    return isStaffPage ? getProductsCollection() : getProductsCollection().replace('staging_', '');
};

// Recursively strip undefined values from objects before Firestore writes
function stripUndefined(obj: Record<string, any>): Record<string, any> {
    const result: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
            result[key] = value.map(item =>
                item && typeof item === 'object' && !Array.isArray(item)
                    ? stripUndefined(item)
                    : item
            );
        } else if (value && typeof value === 'object' && !(value instanceof Timestamp)) {
            result[key] = stripUndefined(value);
        } else {
            result[key] = value;
        }
    }
    return result;
}

// Check if Firestore is available
const isFirestoreAvailable = (): boolean => {
    return db !== null;
};

// Get Firestore product collection reference
const getProductsRef = (name = getProductsCollection()) => {
    if (!db) {
        console.warn("Firestore not initialized - products will not be available");
        return null;
    }
    return collection(db, name);
};

// Convert Firestore doc to Product
const docToProduct = (doc: any): Product => {
    const data = doc.data();
    return {
        id: doc.id,
        name: data.name || "",
        description: data.description || "",
        price: data.price || 0,
        category: data.category || "",
        barcode: data.barcode || "",
        sku: data.sku || "",
        images: data.images || [],
        stockQuantity: data.stockQuantity || 0,
        lowStockThreshold: data.lowStockThreshold || 10,
        isActive: data.isActive !== false,
        isFeatured: data.isFeatured || false,
        weight: data.weight ?? undefined,
        hasVariants: data.hasVariants || false,
        variants: data.variants || [],
        availableSizes: data.availableSizes || [],
        availableColors: data.availableColors || [],
        variationAxes: data.variationAxes || undefined,
        sortOrder: data.sortOrder ?? 0,
        isSubscribable: data.isSubscribable || false,
        subscriptionIntervals: data.subscriptionIntervals || [],
        subscriptionDiscount: data.subscriptionDiscount ?? 10,
        isBundle: data.isBundle || false,
        bundleItems: data.bundleItems || undefined,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
        updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
    };
};

/**
 * Returns a display label for a variant from `options` or legacy `size`/`color`.
 */
export function getVariantLabel(variant: ProductVariant): string {
    if (variant.options && Object.keys(variant.options).length > 0) {
        return Object.values(variant.options).join(" / ");
    }
    return [variant.size, variant.color].filter(Boolean).join(" / ") || "Default";
}

/**
 * Returns normalized variation axes for a product. Falls back to legacy `availableSizes`/`availableColors`.
 */
export function getEffectiveVariationAxes(product: Product): VariationAxis[] {
    if (product.variationAxes && product.variationAxes.length > 0) {
        return product.variationAxes;
    }
    const axes: VariationAxis[] = [];
    if (product.availableSizes && product.availableSizes.length > 0) {
        axes.push({ name: "Size", values: product.availableSizes });
    }
    if (product.availableColors && product.availableColors.length > 0) {
        axes.push({ name: "Color", values: product.availableColors });
    }
    return axes;
}

/**
 * Gets a variant's value for a given axis name from `options` or legacy fields.
 */
export function getVariantOptionValue(variant: ProductVariant, axisName: string): string | undefined {
    if (variant.options && variant.options[axisName] !== undefined) {
        return variant.options[axisName];
    }
    if (axisName === "Size") return variant.size;
    if (axisName === "Color") return variant.color;
    return undefined;
}

export const firestoreProductsApi = {
    // List all products
    list: async (params?: {
        category?: string;
        search?: string;
        inStock?: boolean;
        featured?: boolean;
    }): Promise<{ products: Product[]; total: number }> => {
        try {
            const productsRef = getProductsRef(getShownCollection());

            // Return empty if Firestore not available
            if (!productsRef) {
                console.warn("Firestore not available - returning empty products list");
                return { products: [], total: 0 };
            }

            const snapshot = await getDocs(query(productsRef));
            let products = snapshot.docs.map(docToProduct);

            // Sort by sortOrder asc, then createdAt desc for ties
            products.sort((a, b) => {
                const orderA = a.sortOrder ?? 0;
                const orderB = b.sortOrder ?? 0;
                if (orderA !== orderB) return orderA - orderB;
                // Sub-sort by createdAt desc (newest first)
                const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                return dateB - dateA;
            });

            // Apply filters client-side (for simplicity)
            if (params?.category) {
                products = products.filter(
                    (p) => p.category.toLowerCase() === params.category!.toLowerCase()
                );
            }
            if (params?.search) {
                const search = params.search.toLowerCase();
                products = products.filter(
                    (p) =>
                        p.name.toLowerCase().includes(search) ||
                        p.description.toLowerCase().includes(search) ||
                        p.barcode.includes(search) ||
                        p.sku.toLowerCase().includes(search)
                );
            }
            if (params?.inStock) {
                products = products.filter((p) => {
                    if (p.isBundle && p.bundleItems) {
                        return computeBundleStock(p.bundleItems, products) > 0;
                    }
                    return p.stockQuantity > 0;
                });
            }
            if (params?.featured) {
                products = products.filter((p) => p.isFeatured);
            }

            return { products, total: products.length };
        } catch (error) {
            console.error("Error fetching products:", error);
            return { products: [], total: 0 };
        }
    },

    // Get single product
    get: async (id: string): Promise<Product> => {
        if (!db) throw new Error("Firestore not initialized");
        const docRef = doc(db, getShownCollection(), id);
        const snapshot = await getDoc(docRef);
        if (!snapshot.exists()) {
            throw new Error("Product not found");
        }
        return docToProduct(snapshot);
    },

    // Get product by barcode (checks both product and variant barcodes)
    getByBarcode: async (barcode: string): Promise<Product | null> => {
        const productsRef = getProductsRef();
        if (!productsRef) return null;

        // First try product-level barcode
        const q = query(productsRef, where("barcode", "==", barcode));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) return docToProduct(snapshot.docs[0]);

        // Fallback: search variant barcodes across all products
        const allSnapshot = await getDocs(query(productsRef, where("hasVariants", "==", true)));
        for (const doc of allSnapshot.docs) {
            const product = docToProduct(doc);
            if (product.variants) {
                const variant = product.variants.find((v) => v.barcode === barcode);
                if (variant) return product;
            }
        }

        return null;
    },

    // Get product and specific variant by variant barcode
    getByVariantBarcode: async (barcode: string): Promise<{ product: Product; variant: ProductVariant } | null> => {
        const productsRef = getProductsRef();
        if (!productsRef) return null;

        const allSnapshot = await getDocs(query(productsRef, where("hasVariants", "==", true)));
        for (const doc of allSnapshot.docs) {
            const product = docToProduct(doc);
            if (product.variants) {
                const variant = product.variants.find((v) => v.barcode === barcode);
                if (variant) return { product, variant };
            }
        }

        return null;
    },

    // Create new product
    create: async (
        product: Omit<Product, "id" | "createdAt" | "updatedAt">
    ): Promise<Product> => {
        const productsRef = getProductsRef();
        if (!productsRef) {
            throw new Error("Firestore not initialized - cannot create product");
        }
        const now = Timestamp.now();
        const docRef = await addDoc(productsRef, {
            ...stripUndefined(product),
            createdAt: now,
            updatedAt: now,
        });
        return {
            ...product,
            id: docRef.id,
            createdAt: now.toDate().toISOString(),
            updatedAt: now.toDate().toISOString(),
        };
    },

    // Update product
    update: async (id: string, updates: Partial<Product>): Promise<Product> => {
        if (!db) throw new Error("Firestore not initialized");
        const docRef = doc(db, getProductsCollection(), id);
        const now = Timestamp.now();
        await updateDoc(docRef, {
            ...stripUndefined(updates),
            updatedAt: now,
        });
        const updated = await getDoc(docRef);
        return docToProduct(updated);
    },

    // Delete product
    delete: async (id: string): Promise<{ message: string }> => {
        if (!db) throw new Error("Firestore not initialized");
        const docRef = doc(db, getProductsCollection(), id);
        await deleteDoc(docRef);
        return { message: "Product deleted successfully" };
    },

    // Get unique categories (case-insensitive dedup)
    getCategories: async (): Promise<{ categories: string[] }> => {
        try {
            const { products } = await firestoreProductsApi.list();
            const allCategories = products.map((p) => p.category).filter(Boolean);
            // Group by lowercase, pick the most common casing
            const grouped = new Map<string, Map<string, number>>();
            for (const cat of allCategories) {
                const key = cat.toLowerCase();
                if (!grouped.has(key)) grouped.set(key, new Map());
                const counts = grouped.get(key)!;
                counts.set(cat, (counts.get(cat) || 0) + 1);
            }
            const categories: string[] = [];
            for (const counts of grouped.values()) {
                let best = "";
                let bestCount = 0;
                for (const [name, count] of counts) {
                    if (count > bestCount) { best = name; bestCount = count; }
                }
                categories.push(best);
            }
            return { categories };
        } catch (error) {
            console.error("Error fetching categories:", error);
            return { categories: [] };
        }
    },

    // Toggle featured status
    toggleFeatured: async (id: string, featured: boolean): Promise<Product> => {
        return firestoreProductsApi.update(id, { isFeatured: featured });
    },
};

export default firestoreProductsApi;
