import React, { useState, useEffect } from 'react';
import { ShoppingCart, ArrowRight, Package, Loader } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AnimatedText, premiumEase } from './AnimatedText';
import SwipeDots from '@/components/common/SwipeDots';
import MotionInView from './MotionInView';
import { firestoreProductsApi, Product } from '../services/firestoreProducts';
import { useCart } from '../contexts/CartContext';
import { useHoldPage } from '@/hooks/usePageLoading';
import { lightPhoto } from '@/utils/lightPhoto';

const TopSellingItems: React.FC = () => {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    useHoldPage(loading);
    const { addItem } = useCart();

    useEffect(() => {
        fetchFeaturedProducts();
    }, []);

    const fetchFeaturedProducts = async () => {
        try {
            setLoading(true);
            // Fetch featured products (marked as isFeatured in admin)
            const data = await firestoreProductsApi.list({ featured: true, inStock: true });
            // Take top 4 featured products (exclude inactive — they must not appear on the store)
            setProducts((data?.products || []).filter((p) => p.isActive).slice(0, 4));
        } catch (error) {
            console.error('Failed to fetch featured products:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddToCart = (product: Product) => {
        addItem(product);
    };

    // Show nothing if no featured products
    if (!loading && products.length === 0) {
        return null;
    }

    return (
        <section className="shelf">
            <div className="shelf-head">
                <div>
                    <p className="kicker">From Our Store</p>
                    <h2 className="display"><AnimatedText text="Top Selling Items" /></h2>
                </div>
                <Link to="/store" className="more">Visit Store <ArrowRight size={18} aria-hidden="true" /></Link>
            </div>

            {loading ? (
                <div className="section-wait"><Loader className="animate-spin" aria-hidden="true" /></div>
            ) : (
                <>
                <div className="shelf-row">
                    {products.map((product, idx) => (
                        <MotionInView
                            key={product.id}
                            initial={{ opacity: 0, y: 46 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.09, duration: 1, ease: premiumEase }}
                            className="good"
                        >
                            <div className="good-photo">
                                {product.images?.[0] ? (
                                    <img src={lightPhoto(product.images[0])} alt={product.name} loading="lazy" />
                                ) : (
                                    <Package aria-hidden="true" />
                                )}
                            </div>
                            <div className="good-text">
                                <span className="good-flag">Top Seller</span>
                                <h3>{product.name}</h3>
                                <p className="good-kind">{product.category}</p>
                                {/* Stock indicator */}
                                {product.stockQuantity <= 5 && product.stockQuantity > 0 && (
                                    <p className="good-left">Only {product.stockQuantity} left!</p>
                                )}
                                <div className="good-buy">
                                    <p className="good-price">${product.price.toFixed(2)}</p>
                                    <button type="button" onClick={() => handleAddToCart(product)} aria-label={`Add ${product.name} to cart`}>
                                        <ShoppingCart size={20} aria-hidden="true" />
                                    </button>
                                </div>
                            </div>
                        </MotionInView>
                    ))}
                </div>
                <SwipeDots />
                </>
            )}
        </section>
    );
};

export default TopSellingItems;
