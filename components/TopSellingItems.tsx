import React, { useState, useEffect } from 'react';
import { ArrowRight, Package, Loader } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatedText, premiumEase } from './AnimatedText';
import SwipeDots from '@/components/common/SwipeDots';
import AddOrCount from '@/components/store/AddOrCount';
import MotionInView from './MotionInView';
import { firestoreProductsApi, Product } from '../services/firestoreProducts';
import { useCardCart } from '@/hooks/useCardCart';
import { useHoldPage } from '@/hooks/usePageLoading';
import { lightPhoto } from '@/utils/lightPhoto';

const TopSellingItems: React.FC = () => {
    // Every product in stock. A bundle's stock is worked out from its parts.
    const [inStock, setInStock] = useState<Product[]>([]);
    // Featured products (marked as isFeatured in admin), without the inactive ones: they must not appear on the store.
    const products = inStock.filter((p) => p.isFeatured && p.isActive).slice(0, 4);
    const [loading, setLoading] = useState(true);
    useHoldPage(loading);
    const navigate = useNavigate();
    const { addOne, takeOne, stockOf, countOf } = useCardCart(inStock);

    useEffect(() => {
        fetchFeaturedProducts();
    }, []);

    const fetchFeaturedProducts = async () => {
        try {
            setLoading(true);
            const data = await firestoreProductsApi.list({ inStock: true });
            setInStock(data?.products || []);
        } catch (error) {
            console.error('Failed to fetch featured products:', error);
        } finally {
            setLoading(false);
        }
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
                                <p className="good-price">${product.price.toFixed(2)}</p>
                                <div className="ware-buy">
                                    {product.hasVariants && product.variants?.length ? (
                                        <button type="button" onClick={() => navigate(`/store/product/${product.id}`)}>View Options</button>
                                    ) : (
                                        <AddOrCount
                                            name={product.name}
                                            count={countOf(product)}
                                            stock={stockOf(product)}
                                            onAdd={() => addOne(product)}
                                            onTakeOne={() => takeOne(product)}
                                        />
                                    )}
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
