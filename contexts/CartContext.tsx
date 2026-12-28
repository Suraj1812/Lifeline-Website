import React, { createContext, useContext, useReducer, useEffect, ReactNode } from "react";
import { Product, getActiveRegion } from "../services/api";
import { useStoreSettings } from "../services/storeSettings";
import { bufferEvent } from "@/services/journeyEventBuffer";
import { getConsentState } from "@/services/journeySession";
import { useAutoSale } from "@/hooks/useAutoSale";
import { saleDiscountFor } from "@/utils/autoSale";

export interface CartItem {
  productId: string;
  variantId?: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  barcode: string;
  maxStock: number;
  size?: string;
  color?: string;
  options?: Record<string, string>;
  weight?: number;
  isSubscription?: boolean;
  subscriptionInterval?: "weekly" | "biweekly" | "monthly";
  subscriptionDiscount?: number;
  isBundle?: boolean;
  bundleComponents?: Array<{
    productId: string;
    name: string;
    quantity: number;
    image: string;
  }>;
}

// Composite key for deduplication: productId or productId:variantId, with subscription suffix
function getCartItemKey(item: { productId: string; variantId?: string; isSubscription?: boolean; subscriptionInterval?: string }): string {
  const base = item.variantId ? `${item.productId}:${item.variantId}` : item.productId;
  if (item.isSubscription && item.subscriptionInterval) {
    return `${base}:sub:${item.subscriptionInterval}`;
  }
  return base;
}

interface CartState {
  items: CartItem[];
  subtotal: number;
  tax: number;
  total: number;
  itemCount: number;
  totalWeight: number;
}

type CartAction =
  | { type: "ADD_ITEM"; payload: CartItem }
  | { type: "REMOVE_ITEM"; payload: string } // key = productId or productId:variantId
  | { type: "UPDATE_QUANTITY"; payload: { key: string; quantity: number } }
  | { type: "CLEAR_CART" }
  | { type: "LOAD_CART"; payload: CartItem[] }
  | { type: "REFRESH_PRICES"; payload: Record<string, number> };

interface CartContextType extends CartState {
  addItem: (product: Product, quantity?: number, variantId?: string, variantDetails?: { size?: string; color?: string; options?: Record<string, string>; price?: number; stockQuantity?: number; barcode?: string; images?: string[]; weight?: number }, subscriptionOptions?: { isSubscription: boolean; interval: "weekly" | "biweekly" | "monthly"; discountPercent: number }, bundleOptions?: { isBundle: boolean; bundleComponents: Array<{ productId: string; name: string; quantity: number; image: string }>; maxStock: number }) => void;
  removeItem: (productId: string, variantId?: string, subscriptionInterval?: string) => void;
  updateQuantity: (productId: string, quantity: number, variantId?: string, subscriptionInterval?: string) => void;
  clearCart: () => void;
  getItemQuantity: (productId: string, variantId?: string) => number;
  isInCart: (productId: string, variantId?: string) => boolean;
  totalWeight: number;
  taxEnabled: boolean;
  taxRatePercent: number;
  /** The automatic sale's discount on this cart (one-time lines it does not exclude); 0 outside the sale. */
  saleDiscount: number;
  /** The sale's label (e.g. "Black Friday 10%") while it discounts this cart, else null. */
  saleLabel: string | null;
  /** Puts the server's current prices on the cart (a refused order's `currentPrices`). */
  refreshPrices: (prices: Record<string, number>) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "lifeline_cart";

// With a sale discount, tax is on the discounted subtotal, rounded as the order route rounds it.
function calculateTotals(items: CartItem[], taxRate: number = 0.0825, saleDiscount: number = 0): Pick<CartState, "subtotal" | "tax" | "total" | "itemCount" | "totalWeight"> {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const taxable = saleDiscount > 0 ? Math.round((subtotal - saleDiscount) * 100) / 100 : subtotal;
  const tax = Math.round(taxable * taxRate * 100) / 100;
  const total = Math.round((taxable + tax) * 100) / 100;
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalWeight = items.reduce((sum, item) => sum + (item.weight || 0) * item.quantity, 0);

  return { subtotal, tax, total, itemCount, totalWeight };
}

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "ADD_ITEM": {
      const payloadKey = getCartItemKey(action.payload);
      const existingIndex = state.items.findIndex((item) => getCartItemKey(item) === payloadKey);

      let newItems: CartItem[];
      if (existingIndex >= 0) {
        newItems = state.items.map((item, index) => {
          if (index === existingIndex) {
            const newQuantity = Math.min(item.quantity + action.payload.quantity, item.maxStock);
            return { ...item, quantity: newQuantity };
          }
          return item;
        });
      } else {
        newItems = [...state.items, action.payload];
      }

      return { ...state, items: newItems, ...calculateTotals(newItems) };
    }

    case "REMOVE_ITEM": {
      const newItems = state.items.filter((item) => getCartItemKey(item) !== action.payload);
      return { ...state, items: newItems, ...calculateTotals(newItems) };
    }

    case "UPDATE_QUANTITY": {
      const { key, quantity } = action.payload;

      if (quantity <= 0) {
        const newItems = state.items.filter((item) => getCartItemKey(item) !== key);
        return { ...state, items: newItems, ...calculateTotals(newItems) };
      }

      const newItems = state.items.map((item) => {
        if (getCartItemKey(item) === key) {
          const validQuantity = Math.min(quantity, item.maxStock);
          return { ...item, quantity: validQuantity };
        }
        return item;
      });

      return { ...state, items: newItems, ...calculateTotals(newItems) };
    }

    case "CLEAR_CART": {
      return { items: [], subtotal: 0, tax: 0, total: 0, itemCount: 0, totalWeight: 0 };
    }

    case "LOAD_CART": {
      return { ...state, items: action.payload, ...calculateTotals(action.payload) };
    }

    case "REFRESH_PRICES": {
      // Same line key as the order route's price check: the barcode, or the product id without one.
      // Subscription lines are never in a store order and keep their own (subscriber) price.
      let changed = false;
      const newItems = state.items.map((item) => {
        if (item.isSubscription) return item;
        const key = typeof item.barcode === "string" && item.barcode.length > 0 ? item.barcode : String(item.productId);
        const price = Object.prototype.hasOwnProperty.call(action.payload, key) ? action.payload[key] : undefined;
        if (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price === item.price) return item;
        changed = true;
        return { ...item, price };
      });
      return changed ? { ...state, items: newItems, ...calculateTotals(newItems) } : state;
    }

    default:
      return state;
  }
}

const initialState: CartState = {
  items: [],
  subtotal: 0,
  tax: 0,
  total: 0,
  itemCount: 0,
  totalWeight: 0,
};

// Lazy reducer initializer: hydrate from localStorage on the FIRST render so the
// cart is correct before any effect runs. This avoids the load/save race where
// the save effect would transiently overwrite storage with the empty initial
// state (which a fast reload/redirect could persist, wiping the cart).
function initCartState(base: CartState): CartState {
  try {
    if (typeof window !== "undefined") {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const items = JSON.parse(savedCart) as CartItem[];
        if (Array.isArray(items) && items.length > 0) {
          return { ...base, items, ...calculateTotals(items) };
        }
      }
    }
  } catch (error) {
    console.error("Error loading cart from storage:", error);
  }
  return base;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, initialState, initCartState);
  const { taxRate, taxEnabled, taxRatePercent } = useStoreSettings();

  // Save cart to localStorage on changes. (Initial hydration happens in
  // initCartState, so the first run here just re-persists the same data.)
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.items));
    } catch (error) {
      console.error("Error saving cart to storage:", error);
    }
  }, [state.items]);

  const addItem = (
    product: Product,
    quantity: number = 1,
    variantId?: string,
    variantDetails?: { size?: string; color?: string; options?: Record<string, string>; price?: number; stockQuantity?: number; barcode?: string; images?: string[]; weight?: number },
    subscriptionOptions?: { isSubscription: boolean; interval: "weekly" | "biweekly" | "monthly"; discountPercent: number },
    bundleOptions?: { isBundle: boolean; bundleComponents: Array<{ productId: string; name: string; quantity: number; image: string }>; maxStock: number }
  ) => {
    const stock = bundleOptions?.isBundle ? bundleOptions.maxStock : (variantDetails?.stockQuantity ?? product.stockQuantity);
    if (stock < 1) {
      console.warn("Cannot add out of stock item to cart");
      return;
    }

    let itemPrice = variantDetails?.price ?? product.price;
    if (subscriptionOptions?.isSubscription && subscriptionOptions.discountPercent > 0) {
      itemPrice = Math.round(itemPrice * (1 - subscriptionOptions.discountPercent / 100) * 100) / 100;
    }

    const cartItem: CartItem = {
      productId: product.id,
      variantId,
      name: product.name,
      price: itemPrice,
      quantity: Math.min(quantity, stock),
      image: variantDetails?.images?.[0] || product.images?.[0] || "",
      barcode: variantDetails?.barcode || product.barcode,
      maxStock: stock,
      size: variantDetails?.size,
      color: variantDetails?.color,
      options: variantDetails?.options,
      weight: variantDetails?.weight ?? product.weight,
      isSubscription: subscriptionOptions?.isSubscription,
      subscriptionInterval: subscriptionOptions?.isSubscription ? subscriptionOptions.interval : undefined,
      subscriptionDiscount: subscriptionOptions?.isSubscription ? subscriptionOptions.discountPercent : undefined,
      isBundle: bundleOptions?.isBundle,
      bundleComponents: bundleOptions?.isBundle ? bundleOptions.bundleComponents : undefined,
    };

    dispatch({ type: "ADD_ITEM", payload: cartItem });

    // Journey tracking: cart_added
    if (getConsentState()) {
      bufferEvent('cart_added', {
        metadata: {
          productId: product.id,
          productName: product.name,
          quantity,
          price: itemPrice,
        },
      });
    }
  };

  const removeItem = (productId: string, variantId?: string, subscriptionInterval?: string) => {
    const key = getCartItemKey({ productId, variantId, isSubscription: !!subscriptionInterval, subscriptionInterval });

    // Journey tracking: cart_removed — capture name before removing
    if (getConsentState()) {
      const item = state.items.find((i) => getCartItemKey(i) === key);
      if (item) {
        bufferEvent('cart_removed', {
          metadata: {
            productId: item.productId,
            productName: item.name,
          },
        });
      }
    }

    dispatch({ type: "REMOVE_ITEM", payload: key });
  };

  const updateQuantity = (productId: string, quantity: number, variantId?: string, subscriptionInterval?: string) => {
    const key = getCartItemKey({ productId, variantId, isSubscription: !!subscriptionInterval, subscriptionInterval });
    dispatch({ type: "UPDATE_QUANTITY", payload: { key, quantity } });
  };

  const clearCart = () => {
    dispatch({ type: "CLEAR_CART" });
  };

  const getItemQuantity = (productId: string, variantId?: string): number => {
    const key = variantId ? `${productId}:${variantId}` : productId;
    const item = state.items.find((i) => getCartItemKey(i) === key);
    return item?.quantity || 0;
  };

  const isInCart = (productId: string, variantId?: string): boolean => {
    const key = variantId ? `${productId}:${variantId}` : productId;
    return state.items.some((item) => getCartItemKey(item) === key);
  };

  const refreshPrices = (prices: Record<string, number>) => {
    dispatch({ type: "REFRESH_PRICES", payload: prices });
  };

  // The automatic sale (utils/autoSale.ts), as the order route applies it: one-time lines it does
  // not exclude, never on the India store. Subscription lines are left out by saleDiscountFor.
  const autoSale = useAutoSale();
  const saleRate = getActiveRegion() === "india" ? 0 : autoSale.rateFor("store");
  const saleDiscount = saleRate > 0 ? saleDiscountFor(state.items, autoSale.cfg, saleRate) : 0;
  const saleLabel = saleDiscount > 0 && autoSale.phase ? autoSale.phase.label : null;

  // Recalculate totals with the dynamic tax rate from settings
  const dynamicTotals = calculateTotals(state.items, taxRate, saleDiscount);

  const value: CartContextType = {
    ...state,
    ...dynamicTotals,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    getItemQuantity,
    isInCart,
    totalWeight: dynamicTotals.totalWeight,
    taxEnabled,
    taxRatePercent,
    saleDiscount,
    saleLabel,
    refreshPrices,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

export function getCartItemVariantLabel(item: CartItem): string {
  if (item.options && Object.keys(item.options).length > 0) {
    return Object.values(item.options).join(" / ");
  }
  return [item.size, item.color].filter(Boolean).join(" / ");
}

export default CartContext;
