import React, { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ShoppingBag, Plus, Minus, Trash2, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { CartItem, useCart, getCartItemVariantLabel } from "@/contexts/CartContext";
import { trackViewCart, trackRemoveFromCart, trackCartQuantityChange, trackCartClear } from "@/services/analytics";
import PromoCodeChip from "@/components/promos/PromoCodeChip";
import { usePromoSale } from "@/hooks/usePromoTicker";
import { useAutoSale, salePriceOf } from "@/hooks/useAutoSale";
import { couponDiscountFor, eligibleSubtotal } from "@/utils/couponMath";
import { isSaleExcluded } from "@/utils/autoSale";
import { lightPhoto } from "@/utils/lightPhoto";
import RollingNumber from "@/components/cart/RollingNumber";

const intervalLabels: Record<string, string> = {
  weekly: "Weekly",
  biweekly: "Every 2 weeks",
  monthly: "Monthly",
};

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const { items, subtotal, tax, total, itemCount, updateQuantity, removeItem, clearCart, taxEnabled, taxRatePercent, saleDiscount, saleLabel } = useCart();
  const prevIsOpenRef = useRef(isOpen);
  // The automatic sale (Black Friday). While it runs, the code reminder below is not shown.
  const autoSale = useAutoSale();
  const lineSaleRate = saleLabel ? autoSale.rateFor("store") : 0;
  // Store sale reminder: what the code would save on this cart's eligible one-time items.
  const sale = usePromoSale();
  const saleSavings = sale.inWindow && !autoSale.phase
    ? couponDiscountFor("percentage", sale.percentOff, eligibleSubtotal(items.filter((i) => !i.isSubscription), sale.excludedProductIds)) ?? 0
    : 0;

  // Track view_cart event when drawer opens
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current && items.length > 0) {
      trackViewCart(items, total);
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, items, total]);

  // Wrapper for removeItem that also tracks the event
  const handleRemoveItem = (productId: string, variantId?: string, subscriptionInterval?: string) => {
    const item = items.find((i) =>
      i.productId === productId &&
      i.variantId === variantId &&
      (subscriptionInterval ? i.subscriptionInterval === subscriptionInterval : !i.isSubscription)
    );
    if (item) {
      trackRemoveFromCart(item);
    }
    removeItem(productId, variantId, subscriptionInterval);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const changeQuantity = (item: CartItem, quantity: number) => {
    if (quantity < 1) {
      handleRemoveItem(item.productId, item.variantId, item.subscriptionInterval);
      return;
    }
    trackCartQuantityChange(item.productId, item.name, item.quantity, quantity);
    updateQuantity(item.productId, quantity, item.variantId, item.subscriptionInterval);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <React.Fragment key="cart">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="cart-shade"
            onClick={onClose}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="cart"
          >
            <div className="cart-head">
              <h2 id="cart-title">
                <ShoppingBag size={22} aria-hidden="true" />
                Your Cart ({itemCount})
              </h2>
              <button type="button" className="cart-icon" aria-label="Close" onClick={onClose}>
                <X size={22} aria-hidden="true" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="cart-empty">
                <ShoppingBag size={52} aria-hidden="true" />
                <p>Your cart is empty</p>
                <Link to="/store" onClick={onClose} className="btn">Start Shopping</Link>
              </div>
            ) : (
              <>
                <ul className="cart-items">
                  <AnimatePresence initial={false}>
                  {items.map((item) => {
                    const itemKey = item.isSubscription && item.subscriptionInterval
                      ? `${item.productId}:${item.variantId || ""}:sub:${item.subscriptionInterval}`
                      : `${item.productId}:${item.variantId || ""}`;
                    return (
                      <motion.li
                        key={itemKey}
                        exit={{ height: 0, paddingTop: 0, paddingBottom: 0, opacity: 0 }}
                        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <div className="cart-photo">
                          {item.image ? <img src={lightPhoto(item.image)} alt={item.name} /> : <ShoppingBag aria-hidden="true" />}
                        </div>
                        <div>
                          <h3>{item.name}</h3>
                          {(item.options || item.size || item.color) && <p>{getCartItemVariantLabel(item)}</p>}
                          {item.isSubscription && item.subscriptionInterval && (
                            <p className="cart-again">
                              <RefreshCw size={14} aria-hidden="true" />
                              {intervalLabels[item.subscriptionInterval] || item.subscriptionInterval}
                              {item.subscriptionDiscount ? ` (${item.subscriptionDiscount}% off)` : ""}
                            </p>
                          )}
                          {lineSaleRate > 0 && !isSaleExcluded(item, autoSale.cfg) ? (
                            <p className="cart-price">
                              <s>${item.price.toFixed(2)}</s>
                              ${salePriceOf(item.price, lineSaleRate).toFixed(2)}
                            </p>
                          ) : (
                            <p className="cart-price">${item.price.toFixed(2)}</p>
                          )}
                          <div className="stepper" role="group" aria-label={`Quantity: ${item.name}`}>
                            <button type="button" aria-label="One less" onClick={() => changeQuantity(item, item.quantity - 1)}>
                              <Minus size={16} aria-hidden="true" />
                            </button>
                            <output><RollingNumber value={item.quantity} /></output>
                            <button
                              type="button"
                              aria-label="One more"
                              onClick={() => changeQuantity(item, item.quantity + 1)}
                              disabled={item.quantity >= item.maxStock}
                            >
                              <Plus size={16} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="cart-icon"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => handleRemoveItem(item.productId, item.variantId, item.subscriptionInterval)}
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      </motion.li>
                    );
                  })}
                  </AnimatePresence>
                </ul>

                <div className="cart-foot">
                  <dl>
                    <div><dt>Subtotal</dt><dd>${subtotal.toFixed(2)}</dd></div>
                    {saleLabel && saleDiscount > 0 && <div data-kind="sale"><dt>{saleLabel}</dt><dd>-${saleDiscount.toFixed(2)}</dd></div>}
                    {taxEnabled && <div><dt>Tax ({taxRatePercent}%)</dt><dd>${tax.toFixed(2)}</dd></div>}
                    <div data-kind="total"><dt>Total</dt><dd>${total.toFixed(2)}</dd></div>
                  </dl>
                  {saleSavings > 0 && (
                    <p className="cart-code">
                      Enter <PromoCodeChip code={sale.code} className="text-xs" /> at checkout to save{" "}
                      <strong>${saleSavings.toFixed(2)}</strong>
                    </p>
                  )}
                  <Link to="/checkout" onClick={onClose} className="btn">Proceed to Checkout</Link>
                  <button
                    type="button"
                    className="cart-clear"
                    onClick={() => {
                      trackCartClear(itemCount, total);
                      clearCart();
                    }}
                  >
                    Clear Cart
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </React.Fragment>
      )}
    </AnimatePresence>
  );
}
