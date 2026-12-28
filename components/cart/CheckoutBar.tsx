import React from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ShoppingCart } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import RollingNumber from "@/components/cart/RollingNumber";
import { trackCartIconClicked } from "@/services/analytics/engagement";

interface CheckoutBarProps {
  /** Opens the cart panel (the one the cart icon in the menu opens). */
  onViewCart: () => void;
  /** True while the cart panel is open. The panel has its own button to checkout. */
  isCartOpen: boolean;
}

/** The store pages. The bar stays away from every other page. */
export const isStorePage = (pathname: string): boolean => pathname === "/store" || pathname.startsWith("/store/");

// The test site has a banner along the bottom of the screen. The bar sits above it there.
const IS_TEST_SITE = import.meta.env.VITE_STAGING_MODE === "true";

/**
 * The way from the store to checkout. After a visitor adds a product, the buttons on the page
 * still say "add", and the cart icon in the menu was the only way on. This bar stays at the
 * bottom of the store pages while the cart holds something. It reads the cart and changes
 * nothing in it.
 */
export default function CheckoutBar({ onViewCart, isCartOpen }: CheckoutBarProps) {
  const { pathname } = useLocation();
  const { itemCount, subtotal, saleDiscount } = useCart();
  const reduceMotion = useReducedMotion();

  const isShown = isStorePage(pathname) && itemCount > 0 && !isCartOpen;
  const items = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
  // Before tax and shipping; less the automatic sale while it runs.
  const total = `$${(saleDiscount > 0 ? Math.round((subtotal - saleDiscount) * 100) / 100 : subtotal).toFixed(2)}`;

  return (
    <>
      {/* Room at the end of the page, so the bar never hides the last line of the footer. */}
      {isShown && <div aria-hidden="true" className="h-24" />}

      <AnimatePresence>
        {isShown && (
          // On a phone the bar stops before the chat button in the corner. From the sm width it sits in the middle.
          <div
            key="checkout-bar"
            className={`fixed left-4 right-[5.5rem] z-40 flex pointer-events-none sm:left-0 sm:right-0 sm:justify-center sm:px-24 ${
              IS_TEST_SITE ? "bottom-16" : "bottom-4"
            }`}
          >
            <motion.div
              role="region"
              aria-label="Your cart"
              initial={reduceMotion ? false : { y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { y: 80, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="cart-bar sm:max-w-md"
            >
              <p role="status" className="sr-only">
                {items} in your cart, {total}.
              </p>
              <button
                type="button"
                onClick={() => {
                  trackCartIconClicked(itemCount, subtotal);
                  onViewCart();
                }}
                aria-label={`View cart: ${items}, ${total}`}
              >
                <ShoppingCart aria-hidden="true" size={22} className="hidden sm:block" />
                <span>
                  <strong><RollingNumber value={itemCount} /> {itemCount === 1 ? "item" : "items"}</strong>
                  <small>{total}</small>
                </span>
              </button>
              <Link to="/checkout">
                Checkout
                <ArrowRight aria-hidden="true" size={17} />
              </Link>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
