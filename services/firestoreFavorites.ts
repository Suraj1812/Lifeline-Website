import { doc, getDoc, setDoc, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore";
import { db } from "./firebase";

const FAVORITES_COLLECTION = "user_favorites";

export const firestoreFavoritesApi = {
    /**
     * Get all favorite product IDs for a user
     */
    getFavorites: async (userId: string): Promise<string[]> => {
        try {
            const favDoc = await getDoc(doc(db, FAVORITES_COLLECTION, userId));
            if (favDoc.exists()) {
                return favDoc.data().productIds || [];
            }
            return [];
        } catch (error) {
            console.error("Error getting favorites:", error);
            return [];
        }
    },

    /**
     * Check if a product is in user's favorites
     */
    isFavorite: async (userId: string, productId: string): Promise<boolean> => {
        try {
            const favorites = await firestoreFavoritesApi.getFavorites(userId);
            return favorites.includes(productId);
        } catch (error) {
            console.error("Error checking favorite:", error);
            return false;
        }
    },

    /**
     * Add a product to user's favorites
     */
    addFavorite: async (userId: string, productId: string): Promise<void> => {
        try {
            const favRef = doc(db, FAVORITES_COLLECTION, userId);
            const favDoc = await getDoc(favRef);

            if (favDoc.exists()) {
                await updateDoc(favRef, {
                    productIds: arrayUnion(productId),
                    updatedAt: new Date().toISOString(),
                });
            } else {
                await setDoc(favRef, {
                    productIds: [productId],
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                });
            }
        } catch (error) {
            console.error("Error adding favorite:", error);
            throw error;
        }
    },

    /**
     * Remove a product from user's favorites
     */
    removeFavorite: async (userId: string, productId: string): Promise<void> => {
        try {
            const favRef = doc(db, FAVORITES_COLLECTION, userId);
            await updateDoc(favRef, {
                productIds: arrayRemove(productId),
                updatedAt: new Date().toISOString(),
            });
        } catch (error) {
            console.error("Error removing favorite:", error);
            throw error;
        }
    },

    /**
     * Toggle a product in user's favorites (add if not present, remove if present)
     */
    toggleFavorite: async (userId: string, productId: string): Promise<boolean> => {
        try {
            const isFav = await firestoreFavoritesApi.isFavorite(userId, productId);
            if (isFav) {
                await firestoreFavoritesApi.removeFavorite(userId, productId);
                return false;
            } else {
                await firestoreFavoritesApi.addFavorite(userId, productId);
                return true;
            }
        } catch (error) {
            console.error("Error toggling favorite:", error);
            throw error;
        }
    },
};
