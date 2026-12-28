import { useCart } from '@/contexts/CartContext';
import { Product, computeBundleStock } from '@/services/firestoreProducts';
import { trackAddToCart, trackCartQuantityChange, trackRemoveFromCart } from '@/services/analytics';

/**
 * "Add", plus and minus on a product card: the same on the home page and in the store.
 * `products` is the list the cards come from. A bundle's stock is worked out from its parts in that list.
 */
export function useCardCart(products: Product[]) {
    const { items: cartItems, addItem, removeItem, updateQuantity, getItemQuantity } = useCart();

    const stockOf = (product: Product): number =>
        product.isBundle && product.bundleItems ? computeBundleStock(product.bundleItems, products) : product.stockQuantity;

    const addOne = (product: Product) => {
        if (product.isBundle && product.bundleItems) {
            trackAddToCart(product, 1);
            addItem(product, 1, undefined, undefined, undefined, {
                isBundle: true,
                bundleComponents: product.bundleItems.map(bi => ({
                    productId: bi.productId,
                    name: bi.name,
                    quantity: bi.quantity,
                    image: bi.image,
                })),
                maxStock: stockOf(product),
            });
        } else if (product.hasVariants && product.variants?.length) {
            const firstVariant = product.variants.find((v) => v.stockQuantity > 0) || product.variants[0];

            // Track add_to_cart with variant
            trackAddToCart(product, 1, {
                id: firstVariant.id,
                size: firstVariant.size,
                color: firstVariant.color,
                price: firstVariant.price,
            });

            addItem(product, 1, firstVariant.id, {
                size: firstVariant.size,
                color: firstVariant.color,
                price: firstVariant.price,
                stockQuantity: firstVariant.stockQuantity,
                barcode: firstVariant.barcode,
                images: firstVariant.images,
                weight: firstVariant.weight,
            });
        } else {
            // Track add_to_cart without variant
            trackAddToCart(product, 1);
            addItem(product);
        }
    };

    // The last one leaves the cart.
    const takeOne = (product: Product) => {
        const line = cartItems.find((item) => item.productId === product.id && !item.variantId && !item.isSubscription);
        if (!line) return;
        if (line.quantity <= 1) {
            trackRemoveFromCart(line);
            removeItem(product.id);
            return;
        }
        trackCartQuantityChange(line.productId, line.name, line.quantity, line.quantity - 1);
        updateQuantity(product.id, line.quantity - 1);
    };

    return { addOne, takeOne, stockOf, countOf: (product: Product) => getItemQuantity(product.id) };
}
