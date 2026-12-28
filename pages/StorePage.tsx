import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, ArrowRight, Package, Loader, MapPin, Lock, BadgeCheck } from 'lucide-react';
import DyhGuideStrip from '../components/promos/DyhGuideStrip';
import ProductCard, { CardSale } from '@/components/store/ProductCard';
import StoreCategories, { StoreCategory } from '@/components/store/StoreCategories';
import { Product, firestoreProductsApi, computeBundleStock } from '../services/firestoreProducts';
import { firestoreFavoritesApi } from '../services/firestoreFavorites';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { trackViewItemList, trackAddToCart, trackRemoveFromCart, trackCartQuantityChange, trackSearch, trackFavoriteToggle } from '@/services/analytics';
import {
  trackStoreSearch,
  trackStoreFilterApplied,
  trackProductCardClicked,
  trackProductFavoriteToggled,
} from '@/services/analytics/engagement';
import SEOHead from '@/components/seo/SEOHead';
import { usePromoSale } from '@/hooks/usePromoTicker';
import { useAutoSale, phaseName, saleTag } from '@/hooks/useAutoSale';
import { isSaleExcluded } from '@/utils/autoSale';
import { formatDateKey } from '@/utils/localDateWindow';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { useHoldPage } from '@/hooks/usePageLoading';

// Use Firestore directly (no backend needed)
const productService = firestoreProductsApi;
const isStagingMode = import.meta.env.VITE_STAGING_MODE === 'true';

const PROMISES = [
    { icon: MapPin, title: 'Free Store Pickup', description: 'Available at our Knoxville location' },
    { icon: Lock, title: 'Secure Checkout', description: 'Safe and encrypted payments' },
    { icon: BadgeCheck, title: 'Quality Guaranteed', description: 'Curated wellness products' },
];

const StorePage: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    // The category is part of the address (/store?category=kits), so links to one work and "back" returns to it.
    const [searchParams, setSearchParams] = useSearchParams();
    // /store?search=… opens with that search: the address search engines are given for the store's search.
    const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') ?? '');
    const selectedCategory = searchParams.get('category')?.toLowerCase() || 'all';
    const [likedProducts, setLikedProducts] = useState<string[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<StoreCategory[]>([{ id: 'all', label: 'All Products' }]);
    const [loading, setLoading] = useState(true);
    useHoldPage(loading);
    const [error, setError] = useState<string | null>(null);
    const [categoryOrder, setCategoryOrder] = useState<string[]>([]);

    const { items: cartItems, addItem, removeItem, updateQuantity, getItemQuantity } = useCart();
    // Store sale: a line on top names the sale and its code while it is on (shopper's local dates).
    const sale = usePromoSale();
    const saleEnds = formatDateKey(sale.endsOn, 'long');

    // The automatic sale (Black Friday): the same line names it, and cards show the sale price.
    const autoSale = useAutoSale();
    const storeSaleRate = autoSale.rateFor('store');
    const storeSalePhase = storeSaleRate > 0 ? autoSale.phase : null;
    // The store sale's last day: the latest phase that discounts the store.
    const storeSaleEnds = formatDateKey(
        autoSale.cfg.phases.filter((p) => (p.rates.store ?? 0) > 0).reduce((last, p) => (p.to > last ? p.to : last), ''),
        'long',
    );
    const cardSaleOf = (product: Product): CardSale | null => {
        if (!storeSalePhase) return null;
        const parts = product.bundleItems?.map((bi) => ({ productId: bi.productId, name: bi.name }));
        if (isSaleExcluded({ productId: product.id, name: product.name, bundleComponents: parts }, autoSale.cfg)) return null;
        return { rate: storeSaleRate, tag: saleTag(storeSalePhase, storeSaleRate) };
    };

    // Fetch products on mount
    useEffect(() => {
        fetchProducts();
        fetchCategories();
    }, []);

    // Load user's favorites when logged in
    useEffect(() => {
        if (user?.uid) {
            loadFavorites();
        } else {
            setLikedProducts([]);
        }
    }, [user?.uid]);

    const loadFavorites = async () => {
        if (!user?.uid) return;
        try {
            const favorites = await firestoreFavoritesApi.getFavorites(user.uid);
            setLikedProducts(favorites);
        } catch (err) {
            console.error('Failed to load favorites:', err);
        }
    };

    const fetchProducts = async () => {
        try {
            setLoading(true);
            setError(null);
            const [allProductsData, featuredData] = await Promise.all([
                productService.list({ inStock: true }),
                productService.list({ featured: true, inStock: true }),
            ]);
            const allProducts = allProductsData?.products || [];
            // Hide inactive products from the featured strip (keep `products` state full
            // so computeBundleStock still sees every component — see getBundleProps).
            const featured = (featuredData?.products || []).filter((p) => p.isActive);
            setProducts(allProducts);
            setFeaturedProducts(featured);

            // Track view_item_list event
            if (allProducts.length > 0) {
                trackViewItemList(allProducts, 'store', 'Store Page');
            }
        } catch (err: any) {
            console.error('Failed to fetch products:', err);
            setError('Unable to load products. Please try again later.');
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const [data, settingsSnap] = await Promise.all([
                productService.getCategories(),
                getDoc(doc(db, isStagingMode ? "staging_settings" : "settings", "store")),
            ]);
            if (data?.categories) {
                let cats = data.categories;
                const catOrder: string[] = settingsSnap.exists() ? settingsSnap.data()?.categoryOrder || [] : [];
                setCategoryOrder(catOrder);
                if (catOrder.length > 0) {
                    cats.sort((a: string, b: string) => {
                        const idxA = catOrder.indexOf(a);
                        const idxB = catOrder.indexOf(b);
                        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                        if (idxA !== -1) return -1;
                        if (idxB !== -1) return 1;
                        return a.localeCompare(b);
                    });
                }
                setCategories([
                    { id: 'all', label: 'All Products' },
                    ...cats.map((cat: string) => ({ id: cat.toLowerCase(), label: cat }))
                ]);
            }
        } catch (err) {
            console.error('Failed to fetch categories:', err);
        }
    };

    const filteredProducts = products.filter((product) => {
        // Inactive products are hidden from the storefront (grid, grouped view, search,
        // category). `products` state stays unfiltered so bundle stock math is unaffected.
        if (!product.isActive) return false;
        const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            product.description.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCategory = selectedCategory === 'all' ||
            product.category.toLowerCase() === selectedCategory.toLowerCase();
        return matchesSearch && matchesCategory;
    });

    // Whether to show grouped by category: "All Products" and no search
    const showGroupedStore = selectedCategory === 'all' && !searchQuery;

    // Group products by category for the "All Products" grouped view
    const groupedStoreProducts = useMemo(() => {
        if (!showGroupedStore) return [];
        const groups = new Map<string, Product[]>();
        for (const p of filteredProducts) {
            const cat = p.category || "Uncategorized";
            if (!groups.has(cat)) groups.set(cat, []);
            groups.get(cat)!.push(p);
        }
        // Sort products within each group by sortOrder
        for (const group of groups.values()) {
            group.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        }
        // Sort categories by categoryOrder, then alphabetically
        const sortedCats = Array.from(groups.keys());
        sortedCats.sort((a, b) => {
            const idxA = categoryOrder.indexOf(a);
            const idxB = categoryOrder.indexOf(b);
            if (idxA !== -1 && idxB !== -1) return idxA - idxB;
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
            return a.localeCompare(b);
        });
        return sortedCats.map((cat) => ({ category: cat, products: groups.get(cat)! }));
    }, [filteredProducts, categoryOrder, showGroupedStore]);

    // Track search when user searches (debounced). Fires both the generic
    // GA4 `search` event (via trackSearch) and the Batch 6c custom
    // `store_search` event (taxonomy §5).
    useEffect(() => {
        if (searchQuery.length >= 2) {
            const timeout = setTimeout(() => {
                trackSearch(searchQuery, selectedCategory === 'all' ? undefined : selectedCategory, filteredProducts.length);
                trackStoreSearch(searchQuery, filteredProducts.length);
            }, 500);
            return () => clearTimeout(timeout);
        }
    }, [searchQuery, selectedCategory, filteredProducts.length]);

    // How many products each category shows, for the list of categories.
    const categoryCounts = useMemo(() => {
        const counts = new Map<string, number>();
        for (const product of products) {
            if (!product.isActive) continue;
            counts.set('all', (counts.get('all') ?? 0) + 1);
            const id = product.category?.toLowerCase();
            if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
        }
        return counts;
    }, [products]);

    // A new list starts at its first product, also for a visitor who was far down the old one.
    const toFirstProduct = () => window.scrollTo({ top: 0, behavior: 'instant' });

    // Batch 6c: store_filter_applied, whenever the category changes.
    const handleCategoryChange = (categoryId: string) => {
        if (categoryId === selectedCategory) return;
        trackStoreFilterApplied('category', categoryId);
        setSearchParams(categoryId === 'all' ? {} : { category: categoryId }, { replace: true });
        toFirstProduct();
    };

    // Batch 6c: product_card_clicked — fires before navigating to product
    // detail. The downstream view_item fires from ProductDetailPage; this
    // event captures the source list + card position.
    const handleProductCardClick = (product: Product, position: number) => {
        trackProductCardClicked(product.id, product.name, product.category, position);
        navigate(`/store/product/${product.id}`);
    };

    const toggleLike = async (id: string) => {
        if (!user?.uid) {
            // Redirect to login if not logged in
            navigate('/login');
            return;
        }

        const product = products.find((p) => p.id === id);

        // Optimistic update
        const wasLiked = likedProducts.includes(id);
        setLikedProducts((prev) =>
            wasLiked ? prev.filter((p) => p !== id) : [...prev, id]
        );

        // Track favorite toggle. trackFavoriteToggle fires the GA4 spec event
        // (add_to_wishlist / remove_from_wishlist); trackProductFavoriteToggled
        // adds the Batch 6c custom event with the same payload (taxonomy §5).
        if (product) {
            const action = wasLiked ? 'remove' : 'add';
            trackFavoriteToggle(id, product.name, action, product.category);
            trackProductFavoriteToggled(id, product.name, action);
        }

        try {
            await firestoreFavoritesApi.toggleFavorite(user.uid, id);
        } catch (err) {
            // Revert on error
            console.error('Failed to toggle favorite:', err);
            setLikedProducts((prev) =>
                wasLiked ? [...prev, id] : prev.filter((p) => p !== id)
            );
        }
    };

    const getBundleProps = (product: Product) => {
        if (!product.isBundle || !product.bundleItems) return {};
        const totalValue = product.bundleItems.reduce((sum, bi) => sum + bi.price * bi.quantity, 0);
        return {
            isBundle: true,
            bundleSavings: totalValue - product.price,
            bundleStock: computeBundleStock(product.bundleItems, products),
        };
    };

    const handleAddToCart = (product: Product) => {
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
                maxStock: computeBundleStock(product.bundleItems, products),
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

    // The minus on a card. The last one leaves the cart.
    const handleTakeOne = (product: Product) => {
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

    // Only while a sale is on: its name, how much it takes off and until when.
    const saleNews = storeSalePhase
        ? {
            name: `${phaseName(storeSalePhase)} Sale`,
            text: `${Math.round(storeSaleRate * 100)}% off the store. No code needed.${storeSaleEnds ? ` Ends ${storeSaleEnds}.` : ''}`,
        }
        : sale.inWindow
        ? { name: sale.name, text: `${sale.percentOff}% off the store with code ${sale.code}.${saleEnds ? ` Ends ${saleEnds}.` : ''}` }
        : null;

    const cardProps = (product: Product, position: number) => ({
        product,
        isLiked: likedProducts.includes(product.id),
        onToggleLike: () => { void toggleLike(product.id); },
        onAddToCart: () => handleAddToCart(product),
        onTakeOne: () => handleTakeOne(product),
        onOpen: () => handleProductCardClick(product, position),
        cartQuantity: getItemQuantity(product.id),
        sale: cardSaleOf(product),
        ...getBundleProps(product),
    });

    return (
        <div className="store-page min-h-screen">
            <SEOHead pathname="/store" />
            <h1 className="sr-only">Lifeline Store</h1>
            <div className="shop">
                {saleNews && (
                    <p className="shop-sale">
                        <strong>{saleNews.name}</strong> {saleNews.text}
                    </p>
                )}
                <div className="shop-side">
                    <label className="shop-search">
                        <Search size={19} aria-hidden="true" />
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); toFirstProduct(); }}
                            placeholder="Search products..."
                            aria-label="Search products"
                        />
                    </label>
                    <StoreCategories
                        categories={categories}
                        counts={categoryCounts}
                        selected={selectedCategory}
                        onSelect={handleCategoryChange}
                    />
                </div>

                <div className="shop-main">
                    {featuredProducts.length > 0 && showGroupedStore && (
                        <section className="shop-group" data-top>
                            <h2>Top Selling Products</h2>
                            <ul className="wares" data-top>
                                {featuredProducts.slice(0, 4).map((product, idx) => (
                                    <ProductCard key={product.id} {...cardProps(product, idx)} isFeatured />
                                ))}
                            </ul>
                        </section>
                    )}

                    {loading ? (
                        <div className="shop-note">
                            <Loader className="animate-spin" size={30} aria-hidden="true" />
                            <p>Loading products...</p>
                        </div>
                    ) : error ? (
                        <div className="shop-note">
                            <Package size={48} aria-hidden="true" />
                            <p role="alert">{error}</p>
                            <button type="button" className="btn" onClick={fetchProducts}>Try Again</button>
                        </div>
                    ) : (
                        <>
                            <p className="shop-count" role="status">
                                Showing <strong>{filteredProducts.length}</strong> products
                            </p>
                            {filteredProducts.length === 0 ? (
                                <div className="shop-note">
                                    <Package size={48} aria-hidden="true" />
                                    <p>No products found matching your search.</p>
                                </div>
                            ) : showGroupedStore ? (
                                groupedStoreProducts.map((group) => (
                                    <section key={group.category} className="shop-group">
                                        <h2>{group.category} <span>({group.products.length})</span></h2>
                                        <ul className="wares">
                                            {group.products.map((product, idx) => (
                                                <ProductCard key={product.id} {...cardProps(product, idx)} isCategoryShown={false} />
                                            ))}
                                        </ul>
                                    </section>
                                ))
                            ) : (
                                <ul className="wares">
                                    {filteredProducts.map((product, idx) => (
                                        <ProductCard key={product.id} {...cardProps(product, idx)} />
                                    ))}
                                </ul>
                            )}
                        </>
                    )}
                </div>
            </div>

            <section className="shop-promises">
                <ul>
                    {PROMISES.map(({ icon: Icon, title, description }) => (
                        <li key={title}>
                            <Icon size={24} aria-hidden="true" />
                            <div>
                                <h3>{title}</h3>
                                <p>{description}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            {/* Free Detox Guide strip (DYH cross-sell — gated by dyhStorePromo flag) */}
            <DyhGuideStrip />

            <section className="shop-help">
                <div>
                    <h2>Need Help Choosing?</h2>
                    <p>Our wellness experts can recommend products tailored to your journey.</p>
                </div>
                <Link to="/contact" className="btn btn--light">Contact Us <ArrowRight size={18} aria-hidden="true" /></Link>
            </section>
        </div>
    );
};

export default StorePage;
