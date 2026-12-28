/**
 * Direct Firestore service for Saved Filters
 * Handles CRUD operations for saved lead filters
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  or,
} from "firebase/firestore";
import { db } from "./firebase";
import type { SavedFilter, CreateSavedFilterData } from "../types/savedFilter";

const FILTERS_COLLECTION = "lifeline_saved_filters";

// Get collection reference
const getFiltersRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - saved filters will not be available");
    return null;
  }
  return collection(db, FILTERS_COLLECTION);
};

// Convert Firestore doc to SavedFilter
const docToFilter = (docSnap: any): SavedFilter => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    userId: data.userId || "",
    isGlobal: data.isGlobal || false,
    filters: data.filters || {},
    sortBy: data.sortBy,
    sortDirection: data.sortDirection,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
  };
};

export const firestoreSavedFiltersApi = {
  /**
   * Create a new saved filter
   */
  create: async (filterData: CreateSavedFilterData): Promise<SavedFilter> => {
    const filtersRef = getFiltersRef();
    if (!filtersRef) {
      throw new Error("Firestore not initialized - cannot create saved filter");
    }

    const now = Timestamp.now();

    const newFilter = {
      ...filterData,
      createdAt: now,
      updatedAt: now,
    };

    const docRef = await addDoc(filtersRef, newFilter);
    const docSnap = await getDoc(docRef);
    return docToFilter(docSnap);
  },

  /**
   * List saved filters for a user (includes global filters)
   */
  listForUser: async (userId: string): Promise<SavedFilter[]> => {
    try {
      const filtersRef = getFiltersRef();
      if (!filtersRef) {
        return [];
      }

      // Get user's filters and global filters
      const q = query(
        filtersRef,
        or(
          where("userId", "==", userId),
          where("isGlobal", "==", true)
        ),
        orderBy("name", "asc")
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToFilter);
    } catch (error) {
      console.error("Error fetching saved filters:", error);
      // Fallback: fetch all and filter client-side if composite query fails
      try {
        const filtersRef = getFiltersRef();
        if (!filtersRef) return [];

        const snapshot = await getDocs(filtersRef);
        return snapshot.docs
          .map(docToFilter)
          .filter(f => f.userId === userId || f.isGlobal)
          .sort((a, b) => a.name.localeCompare(b.name));
      } catch (fallbackError) {
        console.error("Fallback error:", fallbackError);
        return [];
      }
    }
  },

  /**
   * Get a single saved filter
   */
  get: async (id: string): Promise<SavedFilter | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, FILTERS_COLLECTION, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        return null;
      }
      return docToFilter(snapshot);
    } catch (error) {
      console.error("Error getting saved filter:", error);
      return null;
    }
  },

  /**
   * Update a saved filter
   */
  update: async (id: string, data: Partial<CreateSavedFilterData>): Promise<SavedFilter | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, FILTERS_COLLECTION, id);
      const now = Timestamp.now();

      await updateDoc(docRef, {
        ...data,
        updatedAt: now,
      });

      const updated = await getDoc(docRef);
      return docToFilter(updated);
    } catch (error) {
      console.error("Error updating saved filter:", error);
      throw error;
    }
  },

  /**
   * Delete a saved filter
   */
  delete: async (id: string): Promise<boolean> => {
    if (!db) {
      console.error("Firestore not initialized");
      return false;
    }

    try {
      await deleteDoc(doc(db, FILTERS_COLLECTION, id));
      return true;
    } catch (error) {
      console.error("Failed to delete saved filter:", error);
      return false;
    }
  },

  /**
   * Check if user can modify a filter
   */
  canModify: async (id: string, userId: string): Promise<boolean> => {
    const filter = await firestoreSavedFiltersApi.get(id);
    if (!filter) return false;
    return filter.userId === userId;
  },

  /**
   * List global filters only
   */
  listGlobal: async (): Promise<SavedFilter[]> => {
    try {
      const filtersRef = getFiltersRef();
      if (!filtersRef) {
        return [];
      }

      const q = query(
        filtersRef,
        where("isGlobal", "==", true),
        orderBy("name", "asc")
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToFilter);
    } catch (error) {
      console.error("Error fetching global filters:", error);
      return [];
    }
  },
};

export default firestoreSavedFiltersApi;
