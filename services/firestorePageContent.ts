/**
 * Firestore Page Content Service
 *
 * CRUD operations for page sections, homepage section headers,
 * and other page-level editable content.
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
  PageSection,
  HomepageSectionHeader,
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
// PAGE SECTIONS API
// ============================================================================

const PAGE_SECTIONS_COLLECTION = PAGE_CONTENT_COLLECTIONS.page_section;

export const pageSectionsApi = {
  /**
   * List all page sections
   */
  list: async (): Promise<{ items: PageSection[]; total: number }> => {
    try {
      const collRef = getCollectionRef(PAGE_SECTIONS_COLLECTION);
      if (!collRef) return { items: [], total: 0 };

      const q = query(collRef, orderBy('order', 'asc'));
      const snapshot = await getDocs(q);
      const items = snapshot.docs.map((doc) => docToContent<PageSection>(doc));

      return { items, total: items.length };
    } catch (error) {
      console.error('Error fetching page sections:', error);
      return { items: [], total: 0 };
    }
  },

  /**
   * List sections for a specific page
   */
  listByPage: async (pageId: string): Promise<PageSection[]> => {
    try {
      const collRef = getCollectionRef(PAGE_SECTIONS_COLLECTION);
      if (!collRef) return [];

      const q = query(
        collRef,
        where('pageId', '==', pageId),
        orderBy('order', 'asc')
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map((doc) => docToContent<PageSection>(doc));
    } catch (error) {
      console.error(`Error fetching sections for page ${pageId}:`, error);
      return [];
    }
  },

  /**
   * Get a specific section by page and section ID
   */
  getByPageAndSection: async (
    pageId: string,
    sectionId: string
  ): Promise<PageSection | null> => {
    try {
      const collRef = getCollectionRef(PAGE_SECTIONS_COLLECTION);
      if (!collRef) return null;

      const q = query(
        collRef,
        where('pageId', '==', pageId),
        where('sectionId', '==', sectionId)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) return null;
      return docToContent<PageSection>(snapshot.docs[0]);
    } catch (error) {
      console.error(
        `Error fetching section ${sectionId} for page ${pageId}:`,
        error
      );
      return null;
    }
  },

  /**
   * Get single section by ID
   */
  get: async (id: string): Promise<PageSection | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, PAGE_SECTIONS_COLLECTION, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToContent<PageSection>(snapshot);
    } catch (error) {
      console.error('Error fetching page section:', error);
      return null;
    }
  },

  /**
   * Create new section
   */
  create: async (
    data: Omit<PageSection, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<PageSection> => {
    const collRef = getCollectionRef(PAGE_SECTIONS_COLLECTION);
    if (!collRef) {
      throw new Error('Firestore not initialized');
    }

    const now = Timestamp.now();
    const cleanedData = removeUndefined({
      ...data,
      order: data.order ?? 0,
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
    } as PageSection;
  },

  /**
   * Update section
   */
  update: async (
    id: string,
    updates: Partial<PageSection>
  ): Promise<PageSection | null> => {
    if (!db) throw new Error('Firestore not initialized');

    const docRef = doc(db, PAGE_SECTIONS_COLLECTION, id);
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
    return docToContent<PageSection>(updated);
  },

  /**
   * Delete section
   */
  delete: async (id: string): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    const docRef = doc(db, PAGE_SECTIONS_COLLECTION, id);
    await deleteDoc(docRef);
  },

  /**
   * Reorder sections
   */
  reorder: async (items: ReorderItem[]): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');

    const batch = writeBatch(db);
    const now = Timestamp.now();

    for (const item of items) {
      const docRef = doc(db, PAGE_SECTIONS_COLLECTION, item.id);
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
  ): Promise<PageSection | null> => {
    return pageSectionsApi.update(id, { isActive });
  },
};

// ============================================================================
// HOMEPAGE SECTION HEADERS API
// ============================================================================

const HOMEPAGE_SECTIONS_COLLECTION = PAGE_CONTENT_COLLECTIONS.homepage_section_header;

export const homepageSectionHeadersApi = {
  /**
   * List all homepage section headers
   */
  list: async (): Promise<{ items: HomepageSectionHeader[]; total: number }> => {
    try {
      const collRef = getCollectionRef(HOMEPAGE_SECTIONS_COLLECTION);
      if (!collRef) return { items: [], total: 0 };

      const q = query(collRef, orderBy('order', 'asc'));
      const snapshot = await getDocs(q);
      const items = snapshot.docs.map((doc) =>
        docToContent<HomepageSectionHeader>(doc)
      );

      return { items, total: items.length };
    } catch (error) {
      console.error('Error fetching homepage section headers:', error);
      return { items: [], total: 0 };
    }
  },

  /**
   * Get a section header by section ID
   */
  getBySectionId: async (
    sectionId: string
  ): Promise<HomepageSectionHeader | null> => {
    try {
      const collRef = getCollectionRef(HOMEPAGE_SECTIONS_COLLECTION);
      if (!collRef) return null;

      const q = query(collRef, where('sectionId', '==', sectionId));
      const snapshot = await getDocs(q);

      if (snapshot.empty) return null;
      return docToContent<HomepageSectionHeader>(snapshot.docs[0]);
    } catch (error) {
      console.error(`Error fetching section header ${sectionId}:`, error);
      return null;
    }
  },

  /**
   * Get single header by ID
   */
  get: async (id: string): Promise<HomepageSectionHeader | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, HOMEPAGE_SECTIONS_COLLECTION, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToContent<HomepageSectionHeader>(snapshot);
    } catch (error) {
      console.error('Error fetching homepage section header:', error);
      return null;
    }
  },

  /**
   * Create new section header
   */
  create: async (
    data: Omit<HomepageSectionHeader, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<HomepageSectionHeader> => {
    const collRef = getCollectionRef(HOMEPAGE_SECTIONS_COLLECTION);
    if (!collRef) {
      throw new Error('Firestore not initialized');
    }

    const now = Timestamp.now();
    const cleanedData = removeUndefined({
      ...data,
      order: data.order ?? 0,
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
    } as HomepageSectionHeader;
  },

  /**
   * Update section header
   */
  update: async (
    id: string,
    updates: Partial<HomepageSectionHeader>
  ): Promise<HomepageSectionHeader | null> => {
    if (!db) throw new Error('Firestore not initialized');

    const docRef = doc(db, HOMEPAGE_SECTIONS_COLLECTION, id);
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
    return docToContent<HomepageSectionHeader>(updated);
  },

  /**
   * Delete section header
   */
  delete: async (id: string): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    const docRef = doc(db, HOMEPAGE_SECTIONS_COLLECTION, id);
    await deleteDoc(docRef);
  },
};
