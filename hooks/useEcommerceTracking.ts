import { useCallback } from 'react';
import {
  trackViewItem,
  trackViewItemList,
  trackAddToCart,
  trackRemoveFromCart,
  trackViewCart,
  trackBeginCheckout,
  trackAddShippingInfo,
  trackAddPaymentInfo,
  trackPurchase,
  trackSearch,
  trackFavoriteToggle,
  isAnalyticsEnabled,
} from '@/services/analytics';
import type { Product } from '@/services/api';
import type { CartItem } from '@/contexts/CartContext';

/**
 * Hook providing e-commerce tracking functions
 */
export function useEcommerceTracking() {
  // View product detail page
  const trackProductView = useCallback((
    product: Product,
    variant?: { id?: string; size?: string; color?: string; price?: number }
  ) => {
    if (!isAnalyticsEnabled()) return;
    trackViewItem(product, variant);
  }, []);

  // View list of products (store page, category)
  const trackProductListView = useCallback((
    products: Product[],
    listId?: string,
    listName?: string
  ) => {
    if (!isAnalyticsEnabled()) return;
    trackViewItemList(products, listId, listName);
  }, []);

  // Add item to cart
  const trackCartAdd = useCallback((
    product: Product,
    quantity: number,
    variant?: { id?: string; size?: string; color?: string; price?: number }
  ) => {
    if (!isAnalyticsEnabled()) return;
    trackAddToCart(product, quantity, variant);
  }, []);

  // Remove item from cart
  const trackCartRemove = useCallback((cartItem: CartItem) => {
    if (!isAnalyticsEnabled()) return;
    trackRemoveFromCart(cartItem);
  }, []);

  // View cart (cart drawer opened)
  const trackCartView = useCallback((items: CartItem[], total: number) => {
    if (!isAnalyticsEnabled()) return;
    trackViewCart(items, total);
  }, []);

  // Begin checkout
  const trackCheckoutStart = useCallback((
    items: CartItem[],
    total: number,
    coupon?: string
  ) => {
    if (!isAnalyticsEnabled()) return;
    trackBeginCheckout(items, total, coupon);
  }, []);

  // Add shipping info
  const trackShippingInfo = useCallback((
    items: CartItem[],
    total: number,
    shippingTier?: string,
    coupon?: string
  ) => {
    if (!isAnalyticsEnabled()) return;
    trackAddShippingInfo(items, total, shippingTier, coupon);
  }, []);

  // Add payment info
  const trackPaymentInfo = useCallback((
    items: CartItem[],
    total: number,
    paymentType?: string,
    coupon?: string
  ) => {
    if (!isAnalyticsEnabled()) return;
    trackAddPaymentInfo(items, total, paymentType, coupon);
  }, []);

  // Complete purchase
  const trackPurchaseComplete = useCallback((
    transactionId: string,
    items: CartItem[],
    total: number,
    tax?: number,
    shipping?: number,
    coupon?: string
  ) => {
    if (!isAnalyticsEnabled()) return;
    trackPurchase(transactionId, items, total, tax, shipping, coupon);
  }, []);

  // Search products
  const trackProductSearch = useCallback((
    searchTerm: string,
    category?: string,
    resultsCount?: number
  ) => {
    if (!isAnalyticsEnabled()) return;
    trackSearch(searchTerm, category, resultsCount);
  }, []);

  // Toggle favorite
  const trackFavorite = useCallback((
    itemId: string,
    itemName: string,
    action: 'add' | 'remove',
    category?: string
  ) => {
    if (!isAnalyticsEnabled()) return;
    trackFavoriteToggle(itemId, itemName, action, category);
  }, []);

  return {
    trackProductView,
    trackProductListView,
    trackCartAdd,
    trackCartRemove,
    trackCartView,
    trackCheckoutStart,
    trackShippingInfo,
    trackPaymentInfo,
    trackPurchaseComplete,
    trackProductSearch,
    trackFavorite,
  };
}

export default useEcommerceTracking;
