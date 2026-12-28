// E-commerce analytics helpers

import { ga4 } from './ga4';
import { clarity } from './clarity';
import { cartItemsToGA4Items, productToGA4Item, formatCurrencyValue } from './utils';
import type { CartItem } from '@/contexts/CartContext';
import type { Product } from '@/services/api';
import type { GA4Item } from '@/types/analytics';

/**
 * Track when user views a product detail page
 */
export function trackViewItem(product: Product, variant?: { id?: string; size?: string; color?: string; price?: number }): void {
  const item = productToGA4Item(product, 1, 0, variant);
  const value = formatCurrencyValue(item.price);

  ga4.viewItem({
    currency: 'USD',
    value,
    items: [item],
  });

  clarity.setTag('viewed_product', product.name);
}

/**
 * Track when user views a list of products (store page, category page)
 */
export function trackViewItemList(
  products: Product[],
  listId?: string,
  listName?: string
): void {
  const items = products.map((product, index) => productToGA4Item(product, 1, index));

  ga4.viewItemList({
    item_list_id: listId,
    item_list_name: listName,
    items,
  });
}

/**
 * Track when user adds item to cart
 */
export function trackAddToCart(
  product: Product,
  quantity: number,
  variant?: { id?: string; size?: string; color?: string; price?: number }
): void {
  const item = productToGA4Item(product, quantity, undefined, variant);
  const value = formatCurrencyValue(item.price * quantity);

  ga4.addToCart({
    currency: 'USD',
    value,
    items: [item],
  });

  clarity.event('add_to_cart');
}

/**
 * Track when user removes item from cart
 */
export function trackRemoveFromCart(cartItem: CartItem): void {
  const item: GA4Item = {
    item_id: cartItem.productId,
    item_name: cartItem.name,
    item_brand: 'Lifeline Wellness',
    item_variant: cartItem.variantId,
    price: cartItem.price,
    quantity: cartItem.quantity,
    currency: 'USD',
  };
  const value = formatCurrencyValue(cartItem.price * cartItem.quantity);

  ga4.removeFromCart({
    currency: 'USD',
    value,
    items: [item],
  });

  clarity.event('remove_from_cart');
}

/**
 * Track when user views cart (cart drawer opened)
 */
export function trackViewCart(items: CartItem[], total: number): void {
  const ga4Items = cartItemsToGA4Items(items);

  ga4.viewCart({
    currency: 'USD',
    value: formatCurrencyValue(total),
    items: ga4Items,
  });

  clarity.setCartValue(total);
}

/**
 * Track when user begins checkout
 */
export function trackBeginCheckout(items: CartItem[], total: number, coupon?: string): void {
  const ga4Items = cartItemsToGA4Items(items);

  ga4.beginCheckout({
    currency: 'USD',
    value: formatCurrencyValue(total),
    coupon,
    items: ga4Items,
  });

  clarity.startCheckoutFlow();
}

/**
 * Track when user adds shipping info
 */
export function trackAddShippingInfo(
  items: CartItem[],
  total: number,
  shippingTier?: string,
  coupon?: string
): void {
  const ga4Items = cartItemsToGA4Items(items);

  ga4.addShippingInfo({
    currency: 'USD',
    value: formatCurrencyValue(total),
    shipping_tier: shippingTier,
    coupon,
    items: ga4Items,
  });

  clarity.event('shipping_info_added');
}

/**
 * Track when user adds payment info
 */
export function trackAddPaymentInfo(
  items: CartItem[],
  total: number,
  paymentType?: string,
  coupon?: string
): void {
  const ga4Items = cartItemsToGA4Items(items);

  ga4.addPaymentInfo({
    currency: 'USD',
    value: formatCurrencyValue(total),
    payment_type: paymentType,
    coupon,
    items: ga4Items,
  });

  clarity.event('payment_info_added');
}

/**
 * Track coupon applied during checkout (the moment a valid code is accepted).
 * Distinct from beginCheckout's coupon param which records the coupon at
 * checkout entry — this records the act of applying.
 */
export function trackCheckoutCouponApplied(coupon: string, discountValue: number): void {
  ga4.checkoutCouponApplied({
    coupon,
    discount_value: formatCurrencyValue(discountValue),
  });
  clarity.event('checkout_coupon_applied');
}

/**
 * Track checkout shipping method change (standard / pickup / etc).
 * Fires on the change event, before the user proceeds. Lets us measure
 * shipping-option engagement and toggle rates.
 */
export function trackCheckoutShippingMethodSelected(shippingTier: string): void {
  ga4.checkoutShippingMethodSelected({ shipping_tier: shippingTier });
}

/**
 * Track checkout error shown to user. Truncates error message to 50 chars and
 * relies on the sanitizer in sendEvent to strip email/phone patterns.
 */
export function trackCheckoutErrorShown(
  errorMessage: string,
  step: 'info' | 'payment' | 'confirmation',
  errorCode?: string,
): void {
  const truncated = (errorMessage || '').slice(0, 50);
  ga4.checkoutErrorShown({
    error_code: errorCode,
    error_message: truncated,
    step,
  });
  clarity.event('checkout_error_shown');
}

/**
 * Track successful purchase
 */
export function trackPurchase(
  transactionId: string,
  items: CartItem[],
  total: number,
  tax?: number,
  shipping?: number,
  coupon?: string
): void {
  const ga4Items = cartItemsToGA4Items(items);

  ga4.purchase({
    transaction_id: transactionId,
    currency: 'USD',
    value: formatCurrencyValue(total),
    tax: tax ? formatCurrencyValue(tax) : undefined,
    shipping: shipping ? formatCurrencyValue(shipping) : undefined,
    coupon,
    items: ga4Items,
  });

  clarity.event('purchase_completed');
  clarity.setTag('purchase_value', `$${Math.round(total)}`);
}

/**
 * Track search event
 */
export function trackSearch(searchTerm: string, category?: string, resultsCount?: number): void {
  ga4.search({
    search_term: searchTerm,
    search_category: category,
    results_count: resultsCount,
  });

  clarity.event('search');
  clarity.setTag('search_term', searchTerm);
}

/**
 * Track favorite/wishlist toggle
 */
export function trackFavoriteToggle(
  itemId: string,
  itemName: string,
  action: 'add' | 'remove',
  category?: string
): void {
  ga4.favoriteToggle({
    item_id: itemId,
    item_name: itemName,
    item_category: category,
    action,
  });

  clarity.event(action === 'add' ? 'favorite_added' : 'favorite_removed');
}
