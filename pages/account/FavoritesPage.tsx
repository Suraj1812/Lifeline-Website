import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Heart, Package, ShoppingCart, Trash2, Loader, AlertCircle } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useCart } from "../../contexts/CartContext";
import { doc, getDoc, setDoc, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore";
import { db } from "../../services/firebase";
import { firestoreProductsApi } from "../../services/firestoreProducts";
import { Product } from "../../services/api";

export default function FavoritesPage() {
    const { user } = useAuth();
    const { addItem, isInCart } = useCart();
    const [favorites, setFavorites] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [removingId, setRemovingId] = useState<string | null>(null);

    useEffect(() => {
        loadFavorites();
    }, [user]);

    const loadFavorites = async () => {
        if (!user) return;
        try {
            setLoading(true);
            setError(null);

            // Get user's favorite product IDs
            const favDoc = await getDoc(doc(db, "user_favorites", user.uid));
            const productIds: string[] = favDoc.exists() ? favDoc.data().productIds || [] : [];

            if (productIds.length === 0) {
                setFavorites([]);
                return;
            }

            // Fetch products by IDs
            const products: Product[] = [];
            for (const id of productIds) {
                try {
                    const product = await firestoreProductsApi.get(id);
                    if (product) {
                        products.push(product);
                    }
                } catch (err) {
                    console.error(`Failed to fetch product ${id}:`, err);
                }
            }

            setFavorites(products);
        } catch (err) {
            console.error("Failed to load favorites:", err);
            setError("Unable to load favorites. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const removeFavorite = async (productId: string) => {
        if (!user) return;
        try {
            setRemovingId(productId);
            await updateDoc(doc(db, "user_favorites", user.uid), {
                productIds: arrayRemove(productId),
            });
            setFavorites(favorites.filter((p) => p.id !== productId));
        } catch (err) {
            console.error("Failed to remove favorite:", err);
        } finally {
            setRemovingId(null);
        }
    };

    const handleAddToCart = (product: Product) => {
        addItem(product);
    };

    if (loading) {
        return (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-8 shadow-sm">
                <div className="flex items-center justify-center py-12">
                    <Loader className="w-8 h-8 text-brand-primary animate-spin" />
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-red-100 dark:bg-red-900/20 rounded-xl flex items-center justify-center">
                        <Heart className="w-6 h-6 text-red-500" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">Favorites</h1>
                        <p className="text-brand-textLight dark:text-dark-textLight">
                            {favorites.length} {favorites.length === 1 ? "item" : "items"} saved
                        </p>
                    </div>
                </div>
            </div>

            {error && (
                <div className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-600 dark:text-red-400">
                    <AlertCircle className="w-5 h-5" />
                    {error}
                </div>
            )}

            {/* Favorites Grid */}
            {favorites.length === 0 ? (
                <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-12 shadow-sm text-center">
                    <Heart className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <h2 className="text-xl font-semibold text-brand-text dark:text-dark-text mb-2">
                        No favorites yet
                    </h2>
                    <p className="text-brand-textLight dark:text-dark-textLight mb-6">
                        Start adding products to your favorites while browsing the store.
                    </p>
                    <a
                        href="/store"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-xl
                                 hover:bg-opacity-90 transition-all"
                    >
                        <ShoppingCart className="w-5 h-5" />
                        Browse Store
                    </a>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {favorites.map((product, index) => (
                        <motion.div
                            key={product.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden group"
                        >
                            {/* Product Image */}
                            <div className="relative aspect-square bg-gray-100 dark:bg-dark-bg">
                                {product.images?.[0] ? (
                                    <img
                                        src={product.images[0]}
                                        alt={product.name}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                        <Package className="w-12 h-12 text-gray-300 dark:text-gray-600" />
                                    </div>
                                )}

                                {/* Remove Button */}
                                <button
                                    onClick={() => removeFavorite(product.id)}
                                    disabled={removingId === product.id}
                                    className="absolute top-3 right-3 w-10 h-10 bg-white dark:bg-dark-bgSecondary rounded-full
                                             flex items-center justify-center shadow-lg sm:opacity-0 sm:group-hover:opacity-100
                                             transition-opacity hover:bg-red-50 dark:hover:bg-red-900/20"
                                >
                                    {removingId === product.id ? (
                                        <Loader className="w-5 h-5 text-gray-400 animate-spin" />
                                    ) : (
                                        <Trash2 className="w-5 h-5 text-red-500" />
                                    )}
                                </button>

                                {/* Out of Stock Overlay */}
                                {product.stockQuantity <= 0 && (
                                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                        <span className="px-4 py-2 bg-white/90 dark:bg-dark-bg/90 rounded-full font-medium">
                                            Out of Stock
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Product Info */}
                            <div className="p-4">
                                <p className="text-xs text-brand-primary font-semibold uppercase mb-1">
                                    {product.category}
                                </p>
                                <h3 className="font-semibold text-brand-text dark:text-dark-text line-clamp-2 mb-2">
                                    {product.name}
                                </h3>
                                <div className="flex items-center justify-between">
                                    <span className="text-lg font-bold text-brand-primary">
                                        ${product.price.toFixed(2)}
                                    </span>
                                    <button
                                        onClick={() => handleAddToCart(product)}
                                        disabled={product.stockQuantity <= 0}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                                            isInCart(product.id)
                                                ? "bg-brand-primary/10 text-brand-primary"
                                                : "bg-brand-primary text-white hover:bg-opacity-90"
                                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                                    >
                                        <ShoppingCart className="w-4 h-4" />
                                        {isInCart(product.id) ? "In Cart" : "Add"}
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    );
}
