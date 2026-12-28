import { Heart, Package, Star } from 'lucide-react';
import AddOrCount from '@/components/store/AddOrCount';
import { Product } from '@/services/firestoreProducts';
import { salePriceOf } from '@/hooks/useAutoSale';
import { lightPhoto } from '@/utils/lightPhoto';

/** The automatic sale on one card: its rate and the tag "−10% Black Friday". Null: no sale price. */
export interface CardSale {
    rate: number;
    tag: string;
}

interface CardVariant {
    size?: string;
    color?: string;
    price?: number;
}

interface Props {
    product: Product;
    isLiked: boolean;
    onToggleLike: () => void;
    onAddToCart: () => void;
    onTakeOne: () => void;
    onOpen: () => void;
    cartQuantity: number;
    isFeatured?: boolean;
    /** Off where the heading right above the cards already names the category. */
    isCategoryShown?: boolean;
    isBundle?: boolean;
    bundleSavings?: number;
    bundleStock?: number;
    sale?: CardSale | null;
}

/** "4 options · M, L · Beige, White" */
const optionsLine = (variants: CardVariant[]): string => {
    const valuesOf = (key: 'size' | 'color') => [...new Set(variants.map((v) => v[key]).filter(Boolean))].join(', ');
    return [`${variants.length} options`, valuesOf('size'), valuesOf('color')].filter(Boolean).join(' · ');
};

/** One product in the store. The photo, the name and the button of a product with options all open its page. */
export default function ProductCard({
    product, isLiked, onToggleLike, onAddToCart, onTakeOne, onOpen, cartQuantity,
    isFeatured, isCategoryShown = true, isBundle, bundleSavings, bundleStock, sale,
}: Props) {
    const variants: CardVariant[] = (product.hasVariants && product.variants) || [];
    const hasVariants = variants.length > 0;
    const stock = (isBundle ? bundleStock : product.stockQuantity) ?? 0;
    const isOutOfStock = stock <= 0;
    // Variants: "From" the lowest price; with the sale, the lowest sale price.
    const unitPrices = hasVariants ? variants.map((v) => v.price ?? product.price) : [product.price];
    const regularPrice = Math.min(...unitPrices);
    const shownPrice = sale ? Math.min(...unitPrices.map((price) => salePriceOf(price, sale.rate))) : regularPrice;
    const photo = product.images?.[0];

    return (
        <li className="ware" onClick={onOpen}>
            <div className="ware-photo">
                {photo ? <img src={lightPhoto(photo)} alt={product.name} /> : <Package aria-hidden="true" />}
                {isOutOfStock && <span className="ware-out">Out of Stock</span>}
                <button
                    type="button"
                    className="ware-like"
                    aria-pressed={isLiked}
                    aria-label={`Favorite: ${product.name}`}
                    onClick={(event) => { event.stopPropagation(); onToggleLike(); }}
                >
                    <Heart size={19} aria-hidden="true" />
                </button>
            </div>

            <div className="ware-text">
                {(isFeatured || isBundle || sale) && (
                    <p className="ware-flags">
                        {isFeatured && <span data-kind="top"><Star size={12} aria-hidden="true" /> Top Seller</span>}
                        {isBundle && <span><Package size={13} aria-hidden="true" /> Bundle</span>}
                        {sale && <span data-kind="sale">{sale.tag}</span>}
                    </p>
                )}
                {isCategoryShown && product.category && <p className="ware-kind">{product.category}</p>}
                <h3>
                    <a href={`/store/product/${product.id}`} onClick={(event) => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey) event.preventDefault(); else event.stopPropagation(); }}>
                        {product.name}
                    </a>
                </h3>
                {hasVariants && <p className="ware-options" title={optionsLine(variants)}>{optionsLine(variants)}</p>}
                {!isOutOfStock && !isBundle && product.stockQuantity <= 5 && (
                    <p className="ware-left">Only {product.stockQuantity} left in stock!</p>
                )}
                {isBundle && bundleSavings != null && bundleSavings > 0 && <p className="ware-save">Save ${bundleSavings.toFixed(2)}</p>}

                <p className="ware-price">
                    {sale && <s>${regularPrice.toFixed(2)}</s>}
                    {hasVariants ? `From $${shownPrice.toFixed(2)}` : `$${shownPrice.toFixed(2)}`}
                </p>

                <div className="ware-buy" onClick={(event) => event.stopPropagation()}>
                    {hasVariants ? (
                        <button type="button" onClick={onOpen} disabled={isOutOfStock}>View Options</button>
                    ) : (
                        <AddOrCount name={product.name} count={cartQuantity} stock={stock} onAdd={onAddToCart} onTakeOne={onTakeOne} />
                    )}
                </div>
            </div>
        </li>
    );
}
