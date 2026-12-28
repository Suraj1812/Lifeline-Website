/**
 * Firestore Facility Content Service
 *
 * CRUD operations for facility gallery items and services.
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
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  FacilityGalleryItem,
  FacilityService,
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
// FACILITY GALLERY API
// ============================================================================

const GALLERY_COLLECTION = PAGE_CONTENT_COLLECTIONS.facility_gallery;

export const facilityGalleryApi = {
  /**
   * List all gallery items
   */
  list: async (options?: {
    isActive?: boolean;
    category?: string;
  }): Promise<{ items: FacilityGalleryItem[]; total: number }> => {
    try {
      const collRef = getCollectionRef(GALLERY_COLLECTION);
      if (!collRef) return { items: [], total: 0 };

      const q = query(collRef, orderBy('order', 'asc'));
      const snapshot = await getDocs(q);
      let items = snapshot.docs.map((doc) =>
        docToContent<FacilityGalleryItem>(doc)
      );

      // Apply filters
      if (options?.isActive !== undefined) {
        items = items.filter((item) => item.isActive === options.isActive);
      }
      if (options?.category) {
        items = items.filter((item) => item.category === options.category);
      }

      return { items, total: items.length };
    } catch (error) {
      console.error('Error fetching facility gallery:', error);
      return { items: [], total: 0 };
    }
  },

  /**
   * Get single gallery item by ID
   */
  get: async (id: string): Promise<FacilityGalleryItem | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, GALLERY_COLLECTION, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToContent<FacilityGalleryItem>(snapshot);
    } catch (error) {
      console.error('Error fetching gallery item:', error);
      return null;
    }
  },

  /**
   * Create new gallery item
   */
  create: async (
    data: Omit<FacilityGalleryItem, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<FacilityGalleryItem> => {
    const collRef = getCollectionRef(GALLERY_COLLECTION);
    if (!collRef) {
      throw new Error('Firestore not initialized');
    }

    // Get next order number
    const { items } = await facilityGalleryApi.list();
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
    } as FacilityGalleryItem;
  },

  /**
   * Update gallery item
   */
  update: async (
    id: string,
    updates: Partial<FacilityGalleryItem>
  ): Promise<FacilityGalleryItem | null> => {
    if (!db) throw new Error('Firestore not initialized');

    const docRef = doc(db, GALLERY_COLLECTION, id);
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
    return docToContent<FacilityGalleryItem>(updated);
  },

  /**
   * Delete gallery item
   */
  delete: async (id: string): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    const docRef = doc(db, GALLERY_COLLECTION, id);
    await deleteDoc(docRef);
  },

  /**
   * Reorder gallery items
   */
  reorder: async (items: ReorderItem[]): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');

    const batch = writeBatch(db);
    const now = Timestamp.now();

    for (const item of items) {
      const docRef = doc(db, GALLERY_COLLECTION, item.id);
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
  ): Promise<FacilityGalleryItem | null> => {
    return facilityGalleryApi.update(id, { isActive });
  },
};

// ============================================================================
// FACILITY SERVICES API
// ============================================================================

const SERVICES_COLLECTION = PAGE_CONTENT_COLLECTIONS.facility_service;

export const facilityServicesApi = {
  /**
   * List all services
   */
  list: async (options?: {
    isActive?: boolean;
  }): Promise<{ items: FacilityService[]; total: number }> => {
    try {
      const collRef = getCollectionRef(SERVICES_COLLECTION);
      if (!collRef) return { items: [], total: 0 };

      const q = query(collRef, orderBy('order', 'asc'));
      const snapshot = await getDocs(q);
      let items = snapshot.docs.map((doc) => docToContent<FacilityService>(doc));

      // Apply filters
      if (options?.isActive !== undefined) {
        items = items.filter((item) => item.isActive === options.isActive);
      }

      return { items, total: items.length };
    } catch (error) {
      console.error('Error fetching facility services:', error);
      return { items: [], total: 0 };
    }
  },

  /**
   * Get single service by ID
   */
  get: async (id: string): Promise<FacilityService | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, SERVICES_COLLECTION, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToContent<FacilityService>(snapshot);
    } catch (error) {
      console.error('Error fetching facility service:', error);
      return null;
    }
  },

  /**
   * Create new service
   */
  create: async (
    data: Omit<FacilityService, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<FacilityService> => {
    const collRef = getCollectionRef(SERVICES_COLLECTION);
    if (!collRef) {
      throw new Error('Firestore not initialized');
    }

    // Get next order number
    const { items } = await facilityServicesApi.list();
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
    } as FacilityService;
  },

  /**
   * Update service
   */
  update: async (
    id: string,
    updates: Partial<FacilityService>
  ): Promise<FacilityService | null> => {
    if (!db) throw new Error('Firestore not initialized');

    const docRef = doc(db, SERVICES_COLLECTION, id);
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
    return docToContent<FacilityService>(updated);
  },

  /**
   * Delete service
   */
  delete: async (id: string): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    const docRef = doc(db, SERVICES_COLLECTION, id);
    await deleteDoc(docRef);
  },

  /**
   * Reorder services
   */
  reorder: async (items: ReorderItem[]): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');

    const batch = writeBatch(db);
    const now = Timestamp.now();

    for (const item of items) {
      const docRef = doc(db, SERVICES_COLLECTION, item.id);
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
  ): Promise<FacilityService | null> => {
    return facilityServicesApi.update(id, { isActive });
  },
};
