import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Heart,
  Share2,
  Package,
  Truck,
  Shield,
  Minus,
  Plus,
  Check,
  Star,
} from 'lucide-react';
import { firestoreProductsApi, Product, ProductVariant, getEffectiveVariationAxes, computeBundleStock } from '../services/firestoreProducts';
import BundleContents from '../components/store/BundleContents';
import { firestoreFavoritesApi } from '../services/firestoreFavorites';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import VariantSelector from '../components/store/VariantSelector';
import SubscriptionOption, { SubscriptionInterval } from '../components/store/SubscriptionOption';
import { trackViewItem, trackAddToCart, trackFavoriteToggle } from '@/services/analytics';
import {
  trackProductVariantSelected,
  trackProductQuantityChanged,
  trackProductFavoriteToggled,
  trackProductSubscriptionToggled,
} from '@/services/analytics/engagement';
import SEOHead from '@/components/seo/SEOHead';
import ProductSchema from '@/components/seo/ProductSchema';
import PromoCodeChip from '@/components/promos/PromoCodeChip';
import { usePromoSale } from '@/hooks/usePromoTicker';
import { useAutoSale, salePriceOf, saleTag } from '@/hooks/useAutoSale';
import { isSaleExcluded } from '@/utils/autoSale';
import { useHoldPage } from '@/hooks/usePageLoading';
import { lightPhoto } from '@/utils/lightPhoto';
import RollingNumber from '@/components/cart/RollingNumber';

const PROMISES = [
  { icon: Truck, title: 'Free Pickup', description: 'At our location' },
  { icon: Shield, title: 'Quality Assured', description: 'Tested products' },
  { icon: Check, title: 'Secure Checkout', description: 'Safe payment' },
];

const ProductDetailPage: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();

  const { user } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isLiked, setIsLiked] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [subscriptionInterval, setSubscriptionInterval] = useState<SubscriptionInterval | null>(null);
  const [isSubscription, setIsSubscription] = useState(false);
  const [allProducts, setAllProducts] = useState<Product[]>([]);

  const { addItem, getItemQuantity } = useCart();
  const sale = usePromoSale();
  const autoSale = useAutoSale();

  useEffect(() => {
    if (productId) {
      fetchProduct(productId);
    }
  }, [productId]);

  // Check if product is in favorites
  useEffect(() => {
    if (user?.uid && productId) {
      checkFavoriteStatus();
    }
  }, [user?.uid, productId]);

  const checkFavoriteStatus = async () => {
    if (!user?.uid || !productId) return;
    try {
      const isFav = await firestoreFavoritesApi.isFavorite(user.uid, productId);
      setIsLiked(isFav);
    } catch (err) {
      console.error('Failed to check favorite status:', err);
    }
  };

  const toggleFavorite = async () => {
    if (!user?.uid) {
      navigate('/login');
      return;
    }
    if (!productId || !product) return;

    // Optimistic update
    const wasLiked = isLiked;
    setIsLiked(!wasLiked);

    // Track favorite toggle event
    trackFavoriteToggle(
      productId,
      product.name,
      wasLiked ? 'remove' : 'add',
      product.category
    );

    try {
      await firestoreFavoritesApi.toggleFavorite(user.uid, productId);
    } catch (err) {
      // Revert on error
      console.error('Failed to toggle favorite:', err);
      setIsLiked(wasLiked);
    }
  };

  const fetchProduct = async (id: string) => {
    try {
      setLoading(true);
      setError(null);
      const data = await firestoreProductsApi.get(id);
      // Inactive products must not be reachable via direct URL / deep links.
      if (!data.isActive) {
        setError('Product not found');
        return;
      }
      setProduct(data);
      // Track view_item event
      trackViewItem(data);
    } catch (err: any) {
      console.error('Failed to fetch product:', err);
      setError('Product not found');
    } finally {
      setLoading(false);
    }
  };

  // Fetch all products for bundle stock computation
  useEffect(() => {
    if (product?.isBundle && product.bundleItems?.length) {
      firestoreProductsApi.list({ inStock: false }).then((data) => {
        if (data?.products) setAllProducts(data.products);
      }).catch(console.error);
    }
  }, [product?.id, product?.isBundle]);

  // Auto-select the first in-stock variant when product loads
  useEffect(() => {
    if (product?.hasVariants && product.variants?.length && !selectedVariantId) {
      const firstInStock = product.variants.find((v) => v.stockQuantity > 0);
      setSelectedVariantId(firstInStock?.id || product.variants[0].id);
    }
  }, [product]);

  const selectedVariant = product?.hasVariants && product.variants
    ? product.variants.find((v) => v.id === selectedVariantId) || null
    : null;

  // Switch gallery images when variant has its own images
  const displayImages = (selectedVariant?.images?.length ?? 0) > 0
    ? selectedVariant!.images!
    : (product?.images || []);

  // Reset selected image index when variant changes
  useEffect(() => {
    setSelectedImage(0);
  }, [selectedVariantId]);

  const effectivePrice = selectedVariant?.price ?? product?.price ?? 0;
  const effectiveStock = product?.isBundle && product.bundleItems
    ? computeBundleStock(product.bundleItems, allProducts)
    : selectedVariant ? selectedVariant.stockQuantity : (product?.stockQuantity ?? 0);

  // Bundle savings computation
  const bundleTotalValue = product?.isBundle && product.bundleItems
    ? product.bundleItems.reduce((sum, bi) => sum + bi.price * bi.quantity, 0)
    : 0;
  const bundleSavings = bundleTotalValue - (product?.price ?? 0);
  const bundleSavingsPercent = bundleTotalValue > 0 ? Math.round((bundleSavings / bundleTotalValue) * 100) : 0;

  // The automatic sale (Black Friday): a one-time purchase of a product it does not exclude. A
  // subscription keeps its own price (handleAddToCart adds one only with an interval chosen).
  const storeSaleRate = autoSale.rateFor('store');
  const addsAsSubscription = !product?.isBundle && isSubscription && !!subscriptionInterval;
  const saleOnProduct = !!product && !!autoSale.phase && storeSaleRate > 0 && !addsAsSubscription &&
    !isSaleExcluded({
      productId: product.id,
      name: product.name,
      bundleComponents: product.bundleItems?.map((bi) => ({ productId: bi.productId, name: bi.name })),
    }, autoSale.cfg);
  const saleTagText = saleOnProduct && autoSale.phase ? saleTag(autoSale.phase, storeSaleRate) : null;
  // The price shown: "From" the lowest variant price before one is chosen. With the sale, the
  // crossed-out price is the regular one and the main price is the sale price.
  const regularShownPrice = product?.hasVariants && !selectedVariant
    ? Math.min(...(product.variants || []).map((v) => v.price ?? product.price))
    : effectivePrice;
  const shownPrice = !saleOnProduct
    ? regularShownPrice
    : product?.hasVariants && !selectedVariant
    ? Math.min(...(product.variants || []).map((v) => salePriceOf(v.price ?? product.price, storeSaleRate)))
    : salePriceOf(effectivePrice, storeSaleRate);

  const handleAddToCart = () => {
    if (!product) return;
    if (product.hasVariants && !selectedVariant) return;

    // Track add_to_cart event
    trackAddToCart(
      product,
      quantity,
      selectedVariant ? {
        id: selectedVariant.id,
        size: selectedVariant.size,
        color: selectedVariant.color,
        price: selectedVariant.price,
        options: selectedVariant.options,
      } : undefined
    );

    if (product.isBundle && product.bundleItems) {
      addItem(product, quantity, undefined, undefined, undefined, {
        isBundle: true,
        bundleComponents: product.bundleItems.map(bi => ({
          productId: bi.productId,
          name: bi.name,
          quantity: bi.quantity,
          image: bi.image,
        })),
        maxStock: effectiveStock,
      });
    } else {
      addItem(
        product,
        quantity,
        selectedVariant?.id,
        selectedVariant ? {
          size: selectedVariant.size,
          color: selectedVariant.color,
          price: selectedVariant.price,
          stockQuantity: selectedVariant.stockQuantity,
          barcode: selectedVariant.barcode,
          images: selectedVariant.images,
          weight: selectedVariant.weight,
          options: selectedVariant.options,
        } : undefined,
        isSubscription && subscriptionInterval ? {
          isSubscription: true,
          interval: subscriptionInterval,
          discountPercent: product.subscriptionDiscount || 10,
        } : undefined
      );
    }
  };

  const handleShare = async () => {
    if (navigator.share && product) {
      try {
        await navigator.share({
          title: product.name,
          text: product.description,
          url: window.location.href,
        });
      } catch (err) {
        // User cancelled or share failed
      }
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(window.location.href);
    }
  };

  if (loading) {
    return (
      <div className="product product-note">
        <div className="w-12 h-12 border-4 border-brand-primary border-t-transparent rounded-full animate-spin" />
        <p>Loading product...</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="product product-note">
        <Package size={56} aria-hidden="true" />
        <h1>Product Not Found</h1>
        <p>The product you're looking for doesn't exist or has been removed.</p>
        <Link to="/store" className="btn">
          <ChevronLeft size={19} aria-hidden="true" />
          Back to Store
        </Link>
      </div>
    );
  }

  const isOutOfStock = effectiveStock <= 0;
  const needsVariantSelection = product.hasVariants && !selectedVariant;
  const cartQty = getItemQuantity(product.id, selectedVariant?.id);
  const sku = selectedVariant?.sku || product.sku;
  const mainImage = displayImages[selectedImage];

  return (
    <div className="product">
      <SEOHead
        title={`${product.name} | Lifeline Wellness Store`}
        description={product.description.slice(0, 155) + (product.description.length > 155 ? '...' : '')}
        type="product"
        image={product.images?.[0]}
        canonical={`https://www.atlifeline.org/store/product/${product.id}`}
        product={{
          price: effectivePrice,
          currency: 'USD',
          availability: effectiveStock > 0 ? 'InStock' : 'OutOfStock',
          brand: 'Lifeline Wellness',
          sku: product.sku,
        }}
      />
      <ProductSchema
        id={product.id}
        name={product.name}
        description={product.description}
        image={product.images || []}
        price={effectivePrice}
        availability={effectiveStock > 0 ? 'InStock' : 'OutOfStock'}
        sku={product.sku}
      />
      <nav aria-label="Breadcrumb" className="product-path">
        <Link to="/store">Store</Link>
        <ChevronRight size={14} aria-hidden="true" />
        {product.category && (
          <>
            <Link to={`/store?category=${encodeURIComponent(product.category.toLowerCase())}`}>{product.category}</Link>
            <ChevronRight size={14} aria-hidden="true" />
          </>
        )}
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="product-body">
        <div className="product-photos">
          <div className="product-photo">
            {mainImage ? <img src={lightPhoto(mainImage)} alt={product.name} /> : <Package aria-hidden="true" />}
            {isOutOfStock && <span className="ware-out">Out of Stock</span>}
          </div>
          {displayImages.length > 1 && (
            <div className="product-thumbs">
              {displayImages.map((img, idx) => (
                <button key={img} type="button" aria-pressed={selectedImage === idx} onClick={() => setSelectedImage(idx)}>
                  <img src={lightPhoto(img)} alt={`${product.name} ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-info">
          {(product.isFeatured || product.isBundle) && (
            <p className="ware-flags">
              {product.isFeatured && <span data-kind="top"><Star size={12} aria-hidden="true" /> Top Seller</span>}
              {product.isBundle && <span><Package size={13} aria-hidden="true" /> Bundle</span>}
            </p>
          )}
          {product.category && <p className="ware-kind">{product.category}</p>}
          <h1>{product.name}</h1>

          <div className="product-price">
            <strong>
              {product.hasVariants && !selectedVariant ? `From $${shownPrice.toFixed(2)}` : `$${shownPrice.toFixed(2)}`}
            </strong>
            {product.isBundle && bundleSavings > 0 && !saleOnProduct && <s>${bundleTotalValue.toFixed(2)}</s>}
            {saleOnProduct && <s>${regularShownPrice.toFixed(2)}</s>}
            {saleTagText && <span className="product-tag" data-kind="sale">{saleTagText}</span>}
            {product.isBundle && bundleSavings > 0 && <span className="product-tag">Save {bundleSavingsPercent}%</span>}
            {!isOutOfStock && !product.isBundle && effectiveStock <= 5 && (
              <span className="ware-left">Only {effectiveStock} left!</span>
            )}
          </div>

          {/* Store sale reminder (not on products the code leaves out, e.g. KYH camp places) */}
          {sale.inWindow && !autoSale.phase && !sale.excludedProductIds.includes(product.id) && (
            <p className="product-sale">
              {sale.name}: {sale.percentOff}% off with code <PromoCodeChip code={sale.code} className="text-xs" /> at checkout.
            </p>
          )}

          {product.description && <p className="product-about">{product.description}</p>}

          {product.hasVariants && product.variants && product.variants.length > 0 && (
            <div className="product-options">
              <VariantSelector
                variants={product.variants}
                variationAxes={getEffectiveVariationAxes(product)}
                selectedVariantId={selectedVariantId}
                onSelect={(variant) => setSelectedVariantId(variant.id)}
                basePrice={product.price}
              />
            </div>
          )}

          {product.isSubscribable && product.subscriptionIntervals && product.subscriptionIntervals.length > 0 && (
            <div className="product-options">
              <SubscriptionOption
                price={effectivePrice}
                intervals={product.subscriptionIntervals}
                selectedInterval={subscriptionInterval}
                onToggle={(enabled) => {
                  setIsSubscription(enabled);
                  if (!enabled) setSubscriptionInterval(null);
                }}
                onIntervalChange={setSubscriptionInterval}
                discountPercent={product.subscriptionDiscount || 10}
              />
            </div>
          )}

          <div className="product-buy">
            {!isOutOfStock && !needsVariantSelection && (
              <div className="product-count">
                <span id="product-count">Quantity:</span>
                <div className="stepper" role="group" aria-labelledby="product-count">
                  <button type="button" aria-label="One less" disabled={quantity <= 1} onClick={() => setQuantity(Math.max(1, quantity - 1))}>
                    <Minus size={17} aria-hidden="true" />
                  </button>
                  <output><RollingNumber value={quantity} /></output>
                  <button type="button" aria-label="One more" disabled={quantity >= effectiveStock} onClick={() => setQuantity(Math.min(effectiveStock, quantity + 1))}>
                    <Plus size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
            <div className="product-acts">
              <button type="button" className="btn" onClick={handleAddToCart} disabled={isOutOfStock || needsVariantSelection}>
                <ShoppingCart size={20} aria-hidden="true" />
                {isOutOfStock ? 'Out of Stock' : needsVariantSelection ? 'Select Options' : cartQty > 0 ? `Add More (${cartQty} in cart)` : 'Add to Cart'}
              </button>
              <button type="button" className="product-tool" aria-label="Favorite" aria-pressed={isLiked} onClick={toggleFavorite}>
                <Heart size={21} aria-hidden="true" />
              </button>
              <button type="button" className="product-tool" aria-label="Share" onClick={handleShare}>
                <Share2 size={20} aria-hidden="true" />
              </button>
            </div>
          </div>

          {product.isBundle && product.bundleItems && product.bundleItems.length > 0 && (
            <BundleContents bundleItems={product.bundleItems} bundlePrice={product.price} />
          )}

          <ul className="product-promises">
            {PROMISES.map(({ icon: Icon, title, description }) => (
              <li key={title}>
                <Icon size={22} aria-hidden="true" />
                <div>
                  <h2>{title}</h2>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ul>

          {sku && <p className="product-sku">SKU: {sku}</p>}
        </div>
      </div>
    </div>
  );
};

export default ProductDetailPage;
