/**
 * Firestore Users Service
 * Direct Firestore access for user management
 */

import { db } from './firebase';
import {
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    query,
    where,
    orderBy,
    serverTimestamp,
    Timestamp
} from 'firebase/firestore';
import { User } from './api';

const USERS_COLLECTION = 'users';

/**
 * Get users collection reference with null check
 */
const getUsersRef = () => {
    if (!db) {
        console.warn("Firestore not initialized - users will not be available");
        return null;
    }
    return collection(db, USERS_COLLECTION);
};

/**
 * Firestore Users API
 */
export const firestoreUsersApi = {
    /**
     * Create or update a user
     */
    createOrUpdate: async (uid: string, data: { email?: string; name?: string; phone?: string }): Promise<User | null> => {
        if (!db) {
            console.warn("Firestore not available - cannot create/update user");
            return null;
        }

        try {
            const userRef = doc(db, USERS_COLLECTION, uid);
            const existingUser = await getDoc(userRef);

            // Filter out undefined values - Firestore doesn't accept undefined
            const cleanData: Record<string, any> = {};
            if (data.email !== undefined) cleanData.email = data.email;
            if (data.name !== undefined) cleanData.name = data.name;
            if (data.phone !== undefined) cleanData.phone = data.phone;

            if (existingUser.exists()) {
                // Update existing user (only if there's data to update)
                if (Object.keys(cleanData).length > 0) {
                    await updateDoc(userRef, {
                        ...cleanData,
                        updatedAt: serverTimestamp()
                    });
                }
            } else {
                // Create new user with default role + EYH program config +
                // accountCreationDate.
                //
                // Aditya's product calls (2026-05-04, Astrid Acero Lopez incident):
                //   1. Every `users` doc must have a non-null `programConfig`
                //      with `registeredProgramUuid` and `pathName`. Without
                //      these defaults, the user fails the admin
                //      "All Lifeline Users" filter (programConfig != null).
                //   2. Every `users` doc must have `accountCreationDate`. The
                //      admin stream does `.orderBy('accountCreationDate')`,
                //      which silently excludes any doc missing the field —
                //      making the user invisible to admins.
                //
                // The Backend's `enforceUsersProgramConfig` trigger and
                // `dailyUsersInvariantCheck` heal these invariants if missed,
                // but setting them here closes the race window.
                await setDoc(userRef, {
                    userId: uid,
                    email: cleanData.email || '',
                    name: cleanData.name || '',
                    phone: cleanData.phone || '',
                    role: 'customer',
                    programConfig: {
                        registeredProgramUuid: 'eyh',
                        pathName: 'eyh',
                    },
                    accountCreationDate: serverTimestamp(),
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
            }

            const updatedDoc = await getDoc(userRef);
            return { id: uid, ...updatedDoc.data() } as User;
        } catch (error) {
            console.error("Failed to create/update user:", error);
            throw error;
        }
    },

    /**
     * Get a user by ID
     */
    get: async (id: string): Promise<User | null> => {
        if (!db) return null;

        try {
            const userRef = doc(db, USERS_COLLECTION, id);
            const userDoc = await getDoc(userRef);

            if (!userDoc.exists()) return null;

            return { id: userDoc.id, ...userDoc.data() } as User;
        } catch (error) {
            console.error("Failed to get user:", error);
            return null;
        }
    },

    /**
     * Update a user
     */
    update: async (id: string, updates: Partial<User>): Promise<User | null> => {
        if (!db) return null;

        try {
            const userRef = doc(db, USERS_COLLECTION, id);
            await updateDoc(userRef, {
                ...updates,
                updatedAt: serverTimestamp()
            });

            const updatedDoc = await getDoc(userRef);
            return { id, ...updatedDoc.data() } as User;
        } catch (error) {
            console.error("Failed to update user:", error);
            throw error;
        }
    },

    /**
     * Update user role
     */
    updateRole: async (id: string, role: string, _adminId: string): Promise<{ message: string }> => {
        if (!db) {
            throw new Error("Firestore not available - cannot update role");
        }

        try {
            const userRef = doc(db, USERS_COLLECTION, id);
            await updateDoc(userRef, {
                role,
                updatedAt: serverTimestamp()
            });

            return { message: `User role updated to ${role}` };
        } catch (error) {
            console.error("Failed to update user role:", error);
            throw error;
        }
    },

    /**
     * List all users with optional filters
     */
    list: async (params?: { role?: string; search?: string }): Promise<{ users: User[]; total: number }> => {
        const usersRef = getUsersRef();

        if (!usersRef) {
            console.warn("Firestore not available - returning empty users list");
            return { users: [], total: 0 };
        }

        try {
            let q = query(usersRef, orderBy("createdAt", "desc"));

            // Apply role filter if specified
            if (params?.role) {
                q = query(usersRef, where("role", "==", params.role), orderBy("createdAt", "desc"));
            }

            const snapshot = await getDocs(q);

            let users = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    email: data.email || '',
                    name: data.name || '',
                    role: data.role || 'customer',
                    phone: data.phone || '',
                    createdAt: data.createdAt instanceof Timestamp
                        ? data.createdAt.toDate().toISOString()
                        : data.createdAt,
                    updatedAt: data.updatedAt instanceof Timestamp
                        ? data.updatedAt.toDate().toISOString()
                        : data.updatedAt,
                } as User;
            });

            // Apply search filter client-side
            if (params?.search) {
                const searchLower = params.search.toLowerCase();
                users = users.filter(user =>
                    user.name?.toLowerCase().includes(searchLower) ||
                    user.email?.toLowerCase().includes(searchLower) ||
                    user.phone?.includes(params.search!)
                );
            }

            return { users, total: users.length };
        } catch (error) {
            console.error("Failed to list users:", error);
            return { users: [], total: 0 };
        }
    },

    /**
     * Get user orders (placeholder - returns empty for now)
     */
    getOrders: async (_userId: string): Promise<{ orders: any[]; totalOrders: number; totalSpent: number }> => {
        // TODO: Implement when orders are stored in Firestore
        return { orders: [], totalOrders: 0, totalSpent: 0 };
    }
};

export default firestoreUsersApi;
