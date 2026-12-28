import React, { createContext, useCallback, useContext, useReducer, ReactNode, useEffect } from "react";
import { Product } from "../services/api";
import { useStoreSettings } from "../services/storeSettings";
import { useAutoSale } from "../hooks/useAutoSale";
import { saleDiscountFor } from "../utils/autoSale";

const POS_STORAGE_KEY = "pos_cart";

export interface POSItem {
  productId: string;
  variantId?: string;
  name: string;
  price: number;
  quantity: number;
  barcode: string;
  maxStock: number;
  size?: string;
  color?: string;
  options?: Record<string, string>;
}

function getPOSItemKey(item: { productId: string; variantId?: string }): string {
  return item.variantId ? `${item.productId}:${item.variantId}` : item.productId;
}

interface POSState {
  items: POSItem[];
  subtotal: number;
  tax: number;
  total: number;
  itemCount: number;
  mode: "sale" | "internal_use";
  internalUseReason: string | null;
}

type POSAction =
  | { type: "ADD_ITEM"; payload: POSItem }
  | { type: "REMOVE_ITEM"; payload: string } // key = productId or productId:variantId
  | { type: "UPDATE_QUANTITY"; payload: { key: string; quantity: number } }
  | { type: "CLEAR_CART" }
  | { type: "SET_MODE"; payload: "sale" | "internal_use" }
  | { type: "SET_INTERNAL_USE_REASON"; payload: string }
  | { type: "RESTORE_CART"; payload: { items: POSItem[]; mode: "sale" | "internal_use" } };

interface POSContextType extends POSState {
  addItemByBarcode: (product: Product, variantId?: string, variantDetails?: { size?: string; color?: string; options?: Record<string, string>; price?: number; stockQuantity?: number; barcode?: string }) => void;
  addItem: (product: Product, quantity?: number, variantId?: string, variantDetails?: { size?: string; color?: string; options?: Record<string, string>; price?: number; stockQuantity?: number; barcode?: string }) => void;
  removeItem: (productId: string, variantId?: string) => void;
  updateQuantity: (productId: string, quantity: number, variantId?: string) => void;
  clearCart: () => void;
  setMode: (mode: "sale" | "internal_use") => void;
  setInternalUseReason: (reason: string) => void;
  getItemQuantity: (productId: string, variantId?: string) => number;
  taxEnabled: boolean;
  taxRatePercent: number;
  /** Automatic sale at the till: dollars off, its label, and its rate. 0 / null outside a phase. */
  saleDiscount: number;
  saleLabel: string | null;
  saleRate: number;
}

const POSContext = createContext<POSContextType | undefined>(undefined);

function calculateTotals(items: POSItem[], mode: string, taxRate: number = 0.0825, saleDiscount: number = 0): Pick<POSState, "subtotal" | "tax" | "total" | "itemCount"> {
  // Internal use has no cost
  if (mode === "internal_use") {
    return {
      subtotal: 0,
      tax: 0,
      total: 0,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    };
  }

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  // Tax is on the discounted subtotal (same arithmetic as the server's POST /orders).
  const discountedSubtotal = saleDiscount > 0 ? Math.round((subtotal - saleDiscount) * 100) / 100 : subtotal;
  const tax = Math.round(discountedSubtotal * taxRate * 100) / 100;
  const total = Math.round((discountedSubtotal + tax) * 100) / 100;
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return { subtotal, tax, total, itemCount };
}

function posReducer(state: POSState, action: POSAction): POSState {
  switch (action.type) {
    case "ADD_ITEM": {
      const payloadKey = getPOSItemKey(action.payload);
      const existingIndex = state.items.findIndex((item) => getPOSItemKey(item) === payloadKey);

      let newItems: POSItem[];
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

      return { ...state, items: newItems, ...calculateTotals(newItems, state.mode) };
    }

    case "REMOVE_ITEM": {
      const newItems = state.items.filter((item) => getPOSItemKey(item) !== action.payload);
      return { ...state, items: newItems, ...calculateTotals(newItems, state.mode) };
    }

    case "UPDATE_QUANTITY": {
      const { key, quantity } = action.payload;

      if (quantity <= 0) {
        const newItems = state.items.filter((item) => getPOSItemKey(item) !== key);
        return { ...state, items: newItems, ...calculateTotals(newItems, state.mode) };
      }

      const newItems = state.items.map((item) => {
        if (getPOSItemKey(item) === key) {
          const validQuantity = Math.min(quantity, item.maxStock);
          return { ...item, quantity: validQuantity };
        }
        return item;
      });

      return { ...state, items: newItems, ...calculateTotals(newItems, state.mode) };
    }

    case "CLEAR_CART": {
      return {
        ...state,
        items: [],
        subtotal: 0,
        tax: 0,
        total: 0,
        itemCount: 0,
        internalUseReason: null,
      };
    }

    case "SET_MODE": {
      const newMode = action.payload;
      return {
        ...state,
        mode: newMode,
        ...calculateTotals(state.items, newMode),
        internalUseReason: newMode === "sale" ? null : state.internalUseReason,
      };
    }

    case "SET_INTERNAL_USE_REASON": {
      return { ...state, internalUseReason: action.payload };
    }

    case "RESTORE_CART": {
      const { items, mode } = action.payload;
      return {
        ...state,
        items,
        mode,
        ...calculateTotals(items, mode),
      };
    }

    default:
      return state;
  }
}

const initialState: POSState = {
  items: [],
  subtotal: 0,
  tax: 0,
  total: 0,
  itemCount: 0,
  mode: "sale",
  internalUseReason: null,
};

export function POSProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(posReducer, initialState);
  const { taxRate, taxEnabled, taxRatePercent } = useStoreSettings();

  // Restore cart from localStorage on mount
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(POS_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (parsed.items && parsed.items.length > 0) {
          dispatch({
            type: "RESTORE_CART",
            payload: { items: parsed.items, mode: parsed.mode || "sale" },
          });
        }
      }
    } catch (error) {
      console.warn("Failed to restore cart from localStorage:", error);
      localStorage.removeItem(POS_STORAGE_KEY);
    }
  }, []);

  // Save cart to localStorage whenever items or mode change
  useEffect(() => {
    try {
      if (state.items.length > 0) {
        localStorage.setItem(
          POS_STORAGE_KEY,
          JSON.stringify({ items: state.items, mode: state.mode })
        );
      } else {
        localStorage.removeItem(POS_STORAGE_KEY);
      }
    } catch (error) {
      console.warn("Failed to save cart to localStorage:", error);
    }
  }, [state.items, state.mode]);

  const addItemByBarcode = (
    product: Product,
    variantId?: string,
    variantDetails?: { size?: string; color?: string; options?: Record<string, string>; price?: number; stockQuantity?: number; barcode?: string }
  ) => {
    addItem(product, 1, variantId, variantDetails);
  };

  const addItem = (
    product: Product,
    quantity: number = 1,
    variantId?: string,
    variantDetails?: { size?: string; color?: string; options?: Record<string, string>; price?: number; stockQuantity?: number; barcode?: string }
  ) => {
    const stock = variantDetails?.stockQuantity ?? product.stockQuantity;
    if (stock < 1) {
      console.warn("Cannot add out of stock item");
      return;
    }

    const posItem: POSItem = {
      productId: product.id,
      variantId,
      name: product.name,
      price: variantDetails?.price ?? product.price,
      quantity: Math.min(quantity, stock),
      barcode: variantDetails?.barcode || product.barcode,
      maxStock: stock,
      size: variantDetails?.size,
      color: variantDetails?.color,
      options: variantDetails?.options,
    };

    dispatch({ type: "ADD_ITEM", payload: posItem });
  };

  const removeItem = (productId: string, variantId?: string) => {
    const key = variantId ? `${productId}:${variantId}` : productId;
    dispatch({ type: "REMOVE_ITEM", payload: key });
  };

  const updateQuantity = (productId: string, quantity: number, variantId?: string) => {
    const key = variantId ? `${productId}:${variantId}` : productId;
    dispatch({ type: "UPDATE_QUANTITY", payload: { key, quantity } });
  };

  const clearCart = () => {
    dispatch({ type: "CLEAR_CART" });
  };

  // The same function on every draw: the scan page sets the mode in an effect that depends on it.
  const setMode = useCallback((mode: "sale" | "internal_use") => {
    dispatch({ type: "SET_MODE", payload: mode });
  }, []);

  const setInternalUseReason = (reason: string) => {
    dispatch({ type: "SET_INTERNAL_USE_REASON", payload: reason });
  };

  const getItemQuantity = (productId: string, variantId?: string): number => {
    const key = variantId ? `${productId}:${variantId}` : productId;
    const item = state.items.find((i) => getPOSItemKey(i) === key);
    return item?.quantity || 0;
  };

  // Recalculate totals with the dynamic tax rate from settings
  // Automatic sale: staff entry uses America/Chicago. Internal use is never discounted.
  const { phase, cfg } = useAutoSale({ staffEntry: true });
  const saleRate = state.mode === "sale" && phase ? phase.rates.store ?? 0 : 0;
  const saleDiscount = saleRate > 0 ? saleDiscountFor(state.items, cfg, saleRate) : 0;
  const saleLabel = saleDiscount > 0 && phase ? phase.label : null;
  const dynamicTotals = calculateTotals(state.items, state.mode, taxRate, saleDiscount);

  const value: POSContextType = {
    ...state,
    ...dynamicTotals,
    addItemByBarcode,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    setMode,
    setInternalUseReason,
    getItemQuantity,
    taxEnabled,
    taxRatePercent,
    saleDiscount,
    saleLabel,
    saleRate: saleLabel ? saleRate : 0,
  };

  return <POSContext.Provider value={value}>{children}</POSContext.Provider>;
}

export function usePOS() {
  const context = useContext(POSContext);
  if (context === undefined) {
    throw new Error("usePOS must be used within a POSProvider");
  }
  return context;
}

export default POSContext;
