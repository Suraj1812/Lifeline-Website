/**
 * Firestore App Content Service
 *
 * CRUD operations for app page stats and testimonials.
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
  orderBy,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  AppStat,
  AppTestimonial,
  PAGE_CONTENT_COLLECTIONS,
} from '../types/pageContent';
import { ReorderItem } from '../types/siteContent';

// ============================================================================
// HELPERS
// ============================================================================

const removeUndefined = (obj: unknown): unknown => {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(removeUndefined);
  }
  if (typeof obj === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const key of Object.keys(obj as Record<string, unknown>)) {
      const value = (obj as Record<string, unknown>)[key];
      if (value !== undefined) {
        cleaned[key] = removeUndefined(value);
      }
    }
    return cleaned;
  }
  return obj;
};

const getCollectionRef = (collectionName: string) => {
  if (!db) {
    console.warn(`Firestore not initialized - ${collectionName} not available`);
    return null;
  }
  return collection(db, collectionName);
};

const timestampToISO = (timestamp: unknown): string => {
  if (timestamp instanceof Timestamp) {
    return timestamp.toDate().toISOString();
  }
  if (typeof timestamp === 'string') {
    return timestamp;
  }
  return new Date().toISOString();
};

const docToContent = <T extends { id: string }>(docSnap: any): T => {
  const data = docSnap.data();
  return {
    ...data,
    id: docSnap.id,
    createdAt: timestampToISO(data.createdAt),
    updatedAt: timestampToISO(data.updatedAt),
  } as T;
};

// ============================================================================
// APP STATS API
// ============================================================================

const STATS_COLLECTION = PAGE_CONTENT_COLLECTIONS.app_stat;

export const appStatsApi = {
  /**
   * List all app stats
   */
  list: async (options?: {
    isActive?: boolean;
  }): Promise<{ items: AppStat[]; total: number }> => {
    try {
      const collRef = getCollectionRef(STATS_COLLECTION);
      if (!collRef) return { items: [], total: 0 };

      const q = query(collRef, orderBy('order', 'asc'));
      const snapshot = await getDocs(q);
      let items = snapshot.docs.map((doc) => docToContent<AppStat>(doc));

      // Apply filters
      if (options?.isActive !== undefined) {
        items = items.filter((item) => item.isActive === options.isActive);
      }

      return { items, total: items.length };
    } catch (error) {
      console.error('Error fetching app stats:', error);
      return { items: [], total: 0 };
    }
  },

  /**
   * Get single stat by ID
   */
  get: async (id: string): Promise<AppStat | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, STATS_COLLECTION, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToContent<AppStat>(snapshot);
    } catch (error) {
      console.error('Error fetching app stat:', error);
      return null;
    }
  },

  /**
   * Create new stat
   */
  create: async (
    data: Omit<AppStat, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<AppStat> => {
    const collRef = getCollectionRef(STATS_COLLECTION);
    if (!collRef) {
      throw new Error('Firestore not initialized');
    }

    // Get next order number
    const { items } = await appStatsApi.list();
    const maxOrder = items.reduce((max, item) => Math.max(max, item.order || 0), 0);

    const now = Timestamp.now();
    const cleanedData = removeUndefined({
      ...data,
      order: data.order ?? maxOrder + 1,
      isActive: data.isActive ?? true,
    });

    const docRef = await addDoc(collRef, {
      ...cleanedData,
      createdAt: now,
      updatedAt: now,
    });

    return {
      ...data,
      id: docRef.id,
      order: (cleanedData as { order: number }).order,
      isActive: (cleanedData as { isActive: boolean }).isActive,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    } as AppStat;
  },

  /**
   * Update stat
   */
  update: async (
    id: string,
    updates: Partial<AppStat>
  ): Promise<AppStat | null> => {
    if (!db) throw new Error('Firestore not initialized');

    const docRef = doc(db, STATS_COLLECTION, id);
    const now = Timestamp.now();

    const { id: _, createdAt, updatedAt, ...updateData } = updates as Record<
      string,
      unknown
    >;
    const cleanedData = removeUndefined(updateData);

    await updateDoc(docRef, {
      ...cleanedData,
      updatedAt: now,
    });

    const updated = await getDoc(docRef);
    return docToContent<AppStat>(updated);
  },

  /**
   * Delete stat
   */
  delete: async (id: string): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    const docRef = doc(db, STATS_COLLECTION, id);
    await deleteDoc(docRef);
  },

  /**
   * Reorder stats
   */
  reorder: async (items: ReorderItem[]): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');

    const batch = writeBatch(db);
    const now = Timestamp.now();

    for (const item of items) {
      const docRef = doc(db, STATS_COLLECTION, item.id);
      batch.update(docRef, { order: item.order, updatedAt: now });
    }

    await batch.commit();
  },

  /**
   * Toggle active status
   */
  toggleActive: async (id: string, isActive: boolean): Promise<AppStat | null> => {
    return appStatsApi.update(id, { isActive });
  },
};

// ============================================================================
// APP TESTIMONIALS API
// ============================================================================

const TESTIMONIALS_COLLECTION = PAGE_CONTENT_COLLECTIONS.app_testimonial;

export const appTestimonialsApi = {
  /**
   * List all app testimonials
   */
  list: async (options?: {
    isActive?: boolean;
  }): Promise<{ items: AppTestimonial[]; total: number }> => {
    try {
      const collRef = getCollectionRef(TESTIMONIALS_COLLECTION);
      if (!collRef) return { items: [], total: 0 };

      const q = query(collRef, orderBy('order', 'asc'));
      const snapshot = await getDocs(q);
      let items = snapshot.docs.map((doc) => docToContent<AppTestimonial>(doc));

      // Apply filters
      if (options?.isActive !== undefined) {
        items = items.filter((item) => item.isActive === options.isActive);
      }

      return { items, total: items.length };
    } catch (error) {
      console.error('Error fetching app testimonials:', error);
      return { items: [], total: 0 };
    }
  },

  /**
   * Get single testimonial by ID
   */
  get: async (id: string): Promise<AppTestimonial | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, TESTIMONIALS_COLLECTION, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToContent<AppTestimonial>(snapshot);
    } catch (error) {
      console.error('Error fetching app testimonial:', error);
      return null;
    }
  },

  /**
   * Create new testimonial
   */
  create: async (
    data: Omit<AppTestimonial, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<AppTestimonial> => {
    const collRef = getCollectionRef(TESTIMONIALS_COLLECTION);
    if (!collRef) {
      throw new Error('Firestore not initialized');
    }

    // Get next order number
    const { items } = await appTestimonialsApi.list();
    const maxOrder = items.reduce((max, item) => Math.max(max, item.order || 0), 0);

    const now = Timestamp.now();
    const cleanedData = removeUndefined({
      ...data,
      order: data.order ?? maxOrder + 1,
      isActive: data.isActive ?? true,
    });

    const docRef = await addDoc(collRef, {
      ...cleanedData,
      createdAt: now,
      updatedAt: now,
    });

    return {
      ...data,
      id: docRef.id,
      order: (cleanedData as { order: number }).order,
      isActive: (cleanedData as { isActive: boolean }).isActive,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    } as AppTestimonial;
  },

  /**
   * Update testimonial
   */
  update: async (
    id: string,
    updates: Partial<AppTestimonial>
  ): Promise<AppTestimonial | null> => {
    if (!db) throw new Error('Firestore not initialized');

    const docRef = doc(db, TESTIMONIALS_COLLECTION, id);
    const now = Timestamp.now();

    const { id: _, createdAt, updatedAt, ...updateData } = updates as Record<
      string,
      unknown
    >;
    const cleanedData = removeUndefined(updateData);

    await updateDoc(docRef, {
      ...cleanedData,
      updatedAt: now,
    });

    const updated = await getDoc(docRef);
    return docToContent<AppTestimonial>(updated);
  },

  /**
   * Delete testimonial
   */
  delete: async (id: string): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    const docRef = doc(db, TESTIMONIALS_COLLECTION, id);
    await deleteDoc(docRef);
  },

  /**
   * Reorder testimonials
   */
  reorder: async (items: ReorderItem[]): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');

    const batch = writeBatch(db);
    const now = Timestamp.now();

    for (const item of items) {
      const docRef = doc(db, TESTIMONIALS_COLLECTION, item.id);
      batch.update(docRef, { order: item.order, updatedAt: now });
    }

    await batch.commit();
  },

  /**
   * Toggle active status
   */
  toggleActive: async (
    id: string,
    isActive: boolean
  ): Promise<AppTestimonial | null> => {
    return appTestimonialsApi.update(id, { isActive });
  },
};
