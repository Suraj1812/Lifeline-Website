/**
 * Firestore Site Content Service
 *
 * Generic CRUD service factory for all site content types.
 * Provides consistent API for managing dynamic content with
 * version history tracking and cache invalidation.
 */

import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  query,
  where,
  orderBy,
  limit as firestoreLimit,
  Timestamp,
  writeBatch,
  DocumentReference,
  Query,
  QueryConstraint,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  ContentItem,
  SiteSettings,
  FeatureFlags,
  HeroSlide,
  Testimonial,
  FAQ,
  HealthFocusArea,
  HealthCondition,
  WisdomVideo,
  NavigationItem,
  AppFeature,
  PolicyPage,
  ResidentialPackage,
  PageSEO,
  StatBadge,
  LawOfNature,
  ProcessStep,
  PageContent,
  NaturalRemedy,
  ImpactStat,
  ContentVersion,
  SiteContentType,
  CONTENT_TYPE_INFO,
  ContentFilterOptions,
  ReorderItem,
} from '../types/siteContent';

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Recursively remove undefined values from objects (Firestore doesn't accept undefined)
 */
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

/**
 * Check if Firestore is available
 */
const isFirestoreAvailable = (): boolean => {
  return db !== null;
};

/**
 * Get collection reference with null check
 */
const getCollectionRef = (collectionName: string) => {
  if (!db) {
    console.warn(`Firestore not initialized - ${collectionName} not available`);
    return null;
  }
  return collection(db, collectionName);
};

/**
 * Convert Firestore timestamp to ISO string
 */
const timestampToISO = (timestamp: unknown): string => {
  if (timestamp instanceof Timestamp) {
    return timestamp.toDate().toISOString();
  }
  if (typeof timestamp === 'string') {
    return timestamp;
  }
  return new Date().toISOString();
};

/**
 * Convert Firestore document to typed object
 */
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
// GENERIC CRUD SERVICE FACTORY
// ============================================================================

export interface ContentService<T extends ContentItem> {
  list: (options?: ContentFilterOptions) => Promise<{ items: T[]; total: number }>;
  get: (id: string) => Promise<T>;
  getBySlug?: (slug: string) => Promise<T | null>;
  create: (data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>) => Promise<T>;
  update: (id: string, updates: Partial<T>) => Promise<T>;
  delete: (id: string) => Promise<void>;
  reorder: (items: ReorderItem[]) => Promise<void>;
  toggleActive: (id: string, isActive: boolean) => Promise<T>;
}

/**
 * Create a generic content service for a collection
 */
export function createContentService<T extends ContentItem>(
  collectionName: string,
  contentType: SiteContentType,
  options: {
    orderField?: string;
    hasSlug?: boolean;
    slugField?: string;
  } = {}
): ContentService<T> {
  const { orderField = 'order', hasSlug = false, slugField = 'slug' } = options;

  return {
    /**
     * List all items with optional filtering
     */
    list: async (filterOptions?: ContentFilterOptions): Promise<{ items: T[]; total: number }> => {
      try {
        const collRef = getCollectionRef(collectionName);
        if (!collRef) {
          return { items: [], total: 0 };
        }

        const q = query(collRef, orderBy(orderField, 'asc'));
        const snapshot = await getDocs(q);
        let items = snapshot.docs.map((doc) => docToContent<T>(doc));

        // Apply filters client-side
        if (filterOptions?.isActive !== undefined) {
          items = items.filter((item) => item.isActive === filterOptions.isActive);
        }
        if (filterOptions?.search) {
          const search = filterOptions.search.toLowerCase();
          items = items.filter((item) => {
            const searchable = JSON.stringify(item).toLowerCase();
            return searchable.includes(search);
          });
        }
        if (filterOptions?.limit) {
          items = items.slice(filterOptions.offset || 0, (filterOptions.offset || 0) + filterOptions.limit);
        }

        return { items, total: items.length };
      } catch (error) {
        console.error(`Error fetching ${collectionName}:`, error);
        return { items: [], total: 0 };
      }
    },

    /**
     * Get single item by ID
     */
    get: async (id: string): Promise<T> => {
      if (!db) throw new Error('Firestore not initialized');
      const docRef = doc(db, collectionName, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        throw new Error(`${contentType} not found`);
      }
      return docToContent<T>(snapshot);
    },

    /**
     * Get item by slug (if enabled)
     */
    ...(hasSlug
      ? {
          getBySlug: async (slug: string): Promise<T | null> => {
            const collRef = getCollectionRef(collectionName);
            if (!collRef) return null;

            const q = query(collRef, where(slugField, '==', slug));
            const snapshot = await getDocs(q);

            if (snapshot.empty) return null;
            return docToContent<T>(snapshot.docs[0]);
          },
        }
      : {}),

    /**
     * Create new item
     */
    create: async (data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T> => {
      const collRef = getCollectionRef(collectionName);
      if (!collRef) {
        throw new Error(`Firestore not initialized - cannot create ${contentType}`);
      }

      // Get next order number
      const { items } = await (createContentService<T>(collectionName, contentType, options) as ContentService<T>).list();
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

      // Save version history
      await saveContentVersion(
        contentType,
        docRef.id,
        getContentName(data),
        cleanedData as Record<string, unknown>,
        'create'
      );

      return {
        ...data,
        id: docRef.id,
        order: (cleanedData as { order: number }).order,
        isActive: (cleanedData as { isActive: boolean }).isActive,
        createdAt: now.toDate().toISOString(),
        updatedAt: now.toDate().toISOString(),
      } as T;
    },

    /**
     * Update item
     */
    update: async (id: string, updates: Partial<T>): Promise<T> => {
      if (!db) throw new Error('Firestore not initialized');

      const docRef = doc(db, collectionName, id);
      const now = Timestamp.now();

      // Remove id and timestamps from updates
      const { id: _, createdAt, updatedAt, ...updateData } = updates as Record<string, unknown>;
      const cleanedData = removeUndefined(updateData);

      await updateDoc(docRef, {
        ...cleanedData,
        updatedAt: now,
      });

      const updated = await getDoc(docRef);
      const result = docToContent<T>(updated);

      // Save version history
      await saveContentVersion(
        contentType,
        id,
        getContentName(result),
        result as unknown as Record<string, unknown>,
        'update'
      );

      return result;
    },

    /**
     * Delete item
     */
    delete: async (id: string): Promise<void> => {
      if (!db) throw new Error('Firestore not initialized');

      // Get item before deleting for version history
      const docRef = doc(db, collectionName, id);
      const snapshot = await getDoc(docRef);
      if (snapshot.exists()) {
        const data = snapshot.data();
        await saveContentVersion(
          contentType,
          id,
          getContentName(data),
          data as Record<string, unknown>,
          'delete'
        );
      }

      await deleteDoc(docRef);
    },

    /**
     * Reorder items
     */
    reorder: async (items: ReorderItem[]): Promise<void> => {
      if (!db) throw new Error('Firestore not initialized');

      const batch = writeBatch(db);
      const now = Timestamp.now();

      for (const item of items) {
        const docRef = doc(db, collectionName, item.id);
        batch.update(docRef, { order: item.order, updatedAt: now });
      }

      await batch.commit();
    },

    /**
     * Toggle active status
     */
    toggleActive: async (id: string, isActive: boolean): Promise<T> => {
      return (createContentService<T>(collectionName, contentType, options) as ContentService<T>).update(id, {
        isActive,
      } as Partial<T>);
    },
  };
}

/**
 * Helper to extract display name from content
 */
function getContentName(data: unknown): string {
  if (typeof data !== 'object' || data === null) return 'Unknown';
  const obj = data as Record<string, unknown>;
  return (
    (obj.name as string) ||
    (obj.title as string) ||
    (obj.question as string) ||
    (obj.label as string) ||
    'Unknown'
  );
}

// ============================================================================
// VERSION HISTORY
// ============================================================================

const VERSION_HISTORY_COLLECTION = 'lifeline_content_versions';
const MAX_VERSIONS_PER_ITEM = 50;

/**
 * Save a version snapshot
 */
async function saveContentVersion(
  contentType: SiteContentType,
  contentId: string,
  contentName: string,
  data: Record<string, unknown>,
  changeType: 'create' | 'update' | 'delete' | 'restore'
): Promise<void> {
  try {
    const collRef = getCollectionRef(VERSION_HISTORY_COLLECTION);
    if (!collRef) return;

    // Get current version count for this content
    const existingQuery = query(
      collRef,
      where('contentType', '==', contentType),
      where('contentId', '==', contentId),
      orderBy('version', 'desc'),
      firestoreLimit(1)
    );
    const existingSnapshot = await getDocs(existingQuery);
    const lastVersion = existingSnapshot.empty ? 0 : existingSnapshot.docs[0].data().version;

    // TODO: Get actual user info from auth context
    const version: Omit<ContentVersion, 'id'> = {
      contentType,
      contentId,
      contentName,
      version: lastVersion + 1,
      data,
      changeType,
      changedBy: 'system', // Will be replaced with actual user ID
      changedByName: 'System', // Will be replaced with actual user name
      changedAt: new Date().toISOString(),
    };

    await addDoc(collRef, version);

    // Cleanup old versions (keep last MAX_VERSIONS_PER_ITEM)
    const allVersionsQuery = query(
      collRef,
      where('contentType', '==', contentType),
      where('contentId', '==', contentId),
      orderBy('version', 'desc')
    );
    const allVersions = await getDocs(allVersionsQuery);

    if (allVersions.size > MAX_VERSIONS_PER_ITEM && db) {
      const batch = writeBatch(db);
      allVersions.docs.slice(MAX_VERSIONS_PER_ITEM).forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });
      await batch.commit();
    }
  } catch (error) {
    console.error('Error saving content version:', error);
    // Don't throw - version history is non-critical
  }
}

/**
 * Get version history for a content item
 */
export async function getContentVersions(
  contentType: SiteContentType,
  contentId: string
): Promise<ContentVersion[]> {
  const collRef = getCollectionRef(VERSION_HISTORY_COLLECTION);
  if (!collRef) return [];

  const q = query(
    collRef,
    where('contentType', '==', contentType),
    where('contentId', '==', contentId),
    orderBy('version', 'desc')
  );
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as ContentVersion[];
}

/**
 * Get all recent versions across all content types
 */
export async function getRecentVersions(limit = 50): Promise<ContentVersion[]> {
  const collRef = getCollectionRef(VERSION_HISTORY_COLLECTION);
  if (!collRef) return [];

  const q = query(collRef, orderBy('changedAt', 'desc'), firestoreLimit(limit));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as ContentVersion[];
}

/**
 * Restore a previous version
 */
export async function restoreVersion(
  versionId: string,
  contentType: SiteContentType,
  collectionName: string
): Promise<void> {
  if (!db) throw new Error('Firestore not initialized');

  const versionRef = doc(db, VERSION_HISTORY_COLLECTION, versionId);
  const versionSnap = await getDoc(versionRef);

  if (!versionSnap.exists()) {
    throw new Error('Version not found');
  }

  const version = versionSnap.data() as ContentVersion;
  const contentRef = doc(db, collectionName, version.contentId);

  // Restore the data (excluding system fields)
  const { id, createdAt, ...restoreData } = version.data as Record<string, unknown>;
  const now = Timestamp.now();

  await updateDoc(contentRef, {
    ...removeUndefined(restoreData),
    updatedAt: now,
  });

  // Save restore action to version history
  await saveContentVersion(
    contentType,
    version.contentId,
    version.contentName || 'Unknown',
    version.data,
    'restore'
  );
}

// ============================================================================
// SITE SETTINGS SERVICE (Special - single document)
// ============================================================================

const SITE_SETTINGS_COLLECTION = 'lifeline_site_settings';
const SITE_SETTINGS_DOC_ID = 'global';

export const siteSettingsApi = {
  /**
   * Get site settings
   */
  get: async (): Promise<SiteSettings | null> => {
    if (!db) return null;

    try {
      const docRef = doc(db, SITE_SETTINGS_COLLECTION, SITE_SETTINGS_DOC_ID);
      const snapshot = await getDoc(docRef);

      if (!snapshot.exists()) {
        return null;
      }

      return {
        id: snapshot.id,
        ...snapshot.data(),
        updatedAt: timestampToISO(snapshot.data().updatedAt),
      } as SiteSettings;
    } catch (error) {
      console.error('Error fetching site settings:', error);
      return null;
    }
  },

  /**
   * Update site settings
   */
  update: async (updates: Partial<SiteSettings>): Promise<SiteSettings> => {
    if (!db) throw new Error('Firestore not initialized');

    const docRef = doc(db, SITE_SETTINGS_COLLECTION, SITE_SETTINGS_DOC_ID);
    const now = Timestamp.now();

    const { id, ...updateData } = updates;
    const cleanedData = removeUndefined(updateData);

    // Check if document exists
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        ...cleanedData,
        updatedAt: now,
      });
    } else {
      // Create if doesn't exist
      await setDoc(docRef, {
        ...cleanedData,
        updatedAt: now,
      });
    }

    // Save version history
    const updated = await getDoc(docRef);
    await saveContentVersion(
      'site_settings',
      SITE_SETTINGS_DOC_ID,
      'Site Settings',
      updated.data() as Record<string, unknown>,
      existing.exists() ? 'update' : 'create'
    );

    return {
      id: SITE_SETTINGS_DOC_ID,
      ...updated.data(),
      updatedAt: now.toDate().toISOString(),
    } as SiteSettings;
  },

  /**
   * Surgically toggle a single feature flag WITHOUT replacing the whole `features`
   * map. Uses a dotted field path so sibling flags (showStore, showChat, …) are
   * never wiped — unlike `update({ features: {...} })`, which overwrites the map.
   */
  setFeatureFlag: async (
    key: keyof FeatureFlags,
    value: boolean
  ): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    const docRef = doc(db, SITE_SETTINGS_COLLECTION, SITE_SETTINGS_DOC_ID);
    await updateDoc(docRef, {
      [`features.${key}`]: value,
      updatedAt: Timestamp.now(),
    });
  },

  /**
   * Initialize with default settings
   */
  initializeDefaults: async (defaults: Partial<SiteSettings>): Promise<SiteSettings> => {
    const existing = await siteSettingsApi.get();
    if (existing) return existing;
    return siteSettingsApi.update(defaults);
  },
};

// ============================================================================
// CONTENT TYPE SERVICES
// ============================================================================

// Hero Slides
export const heroSlidesApi = createContentService<HeroSlide>(
  CONTENT_TYPE_INFO.hero_slide.collection,
  'hero_slide'
);

// Testimonials
export const testimonialsApi = createContentService<Testimonial>(
  CONTENT_TYPE_INFO.testimonial.collection,
  'testimonial'
);

// FAQs
export const faqsApi = {
  ...createContentService<FAQ>(CONTENT_TYPE_INFO.faq.collection, 'faq'),

  /**
   * List FAQs by category
   */
  listByCategory: async (category: string): Promise<FAQ[]> => {
    const { items } = await faqsApi.list({ isActive: true });
    return items.filter((faq) => faq.category === category);
  },

  /**
   * List FAQs for a specific page
   */
  listForPage: async (page: string): Promise<FAQ[]> => {
    const { items } = await faqsApi.list({ isActive: true });
    return items.filter((faq) => !faq.pages || faq.pages.length === 0 || faq.pages.includes(page));
  },
};

// Health Focus Areas
export const healthFocusAreasApi = createContentService<HealthFocusArea>(
  CONTENT_TYPE_INFO.health_focus_area.collection,
  'health_focus_area',
  { hasSlug: true }
);

// Wisdom Videos
export const wisdomVideosApi = createContentService<WisdomVideo>(
  CONTENT_TYPE_INFO.wisdom_video.collection,
  'wisdom_video'
);

// Navigation
export const navigationApi = {
  ...createContentService<NavigationItem>(
    CONTENT_TYPE_INFO.navigation_item.collection,
    'navigation_item'
  ),

  /**
   * Get header navigation items
   */
  getHeaderNav: async (): Promise<NavigationItem[]> => {
    const { items } = await navigationApi.list({ isActive: true });
    return items.filter((item) => item.showInHeader).sort((a, b) => a.order - b.order);
  },

  /**
   * Get footer navigation items
   */
  getFooterNav: async (): Promise<NavigationItem[]> => {
    const { items } = await navigationApi.list({ isActive: true });
    return items.filter((item) => item.showInFooter).sort((a, b) => a.order - b.order);
  },

  /**
   * Get mobile navigation items
   */
  getMobileNav: async (): Promise<NavigationItem[]> => {
    const { items } = await navigationApi.list({ isActive: true });
    return items.filter((item) => item.showInMobile).sort((a, b) => a.order - b.order);
  },
};

// App Features
export const appFeaturesApi = createContentService<AppFeature>(
  CONTENT_TYPE_INFO.app_feature.collection,
  'app_feature'
);

// Policy Pages
export const policiesApi = {
  ...createContentService<PolicyPage>(CONTENT_TYPE_INFO.policy_page.collection, 'policy_page', {
    hasSlug: true,
    orderField: 'slug',
  }),

  /**
   * Get policy by slug
   */
  getBySlug: async (slug: string): Promise<PolicyPage | null> => {
    const collRef = getCollectionRef(CONTENT_TYPE_INFO.policy_page.collection);
    if (!collRef) return null;

    const q = query(collRef, where('slug', '==', slug));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return null;
    return docToContent<PolicyPage>(snapshot.docs[0]);
  },
};

// Residential Packages
export const residentialPackagesApi = createContentService<ResidentialPackage>(
  CONTENT_TYPE_INFO.residential_package.collection,
  'residential_package'
);

// Page SEO
export const pageSeoApi = {
  /**
   * Get SEO config for a path
   */
  getByPath: async (path: string): Promise<PageSEO | null> => {
    const collRef = getCollectionRef(CONTENT_TYPE_INFO.page_seo.collection);
    if (!collRef) return null;

    const q = query(collRef, where('path', '==', path));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return null;
    return docToContent<PageSEO>(snapshot.docs[0]);
  },

  /**
   * Update SEO for a path
   */
  updateByPath: async (path: string, seo: Partial<PageSEO>): Promise<PageSEO> => {
    const existing = await pageSeoApi.getByPath(path);

    if (existing) {
      if (!db) throw new Error('Firestore not initialized');
      const docRef = doc(db, CONTENT_TYPE_INFO.page_seo.collection, existing.id);
      const now = Timestamp.now();
      await updateDoc(docRef, { ...removeUndefined(seo), updatedAt: now });
      return { ...existing, ...seo, updatedAt: now.toDate().toISOString() };
    } else {
      const collRef = getCollectionRef(CONTENT_TYPE_INFO.page_seo.collection);
      if (!collRef) throw new Error('Firestore not initialized');
      const now = Timestamp.now();
      const docRef = await addDoc(collRef, {
        ...removeUndefined({ ...seo, path }),
        updatedAt: now,
      });
      return { ...seo, id: docRef.id, path, updatedAt: now.toDate().toISOString() } as PageSEO;
    }
  },

  /**
   * List all SEO configs
   */
  list: async (): Promise<PageSEO[]> => {
    const collRef = getCollectionRef(CONTENT_TYPE_INFO.page_seo.collection);
    if (!collRef) return [];

    const snapshot = await getDocs(collRef);
    return snapshot.docs.map((doc) => docToContent<PageSEO>(doc));
  },
};

// Stat Badges
export const statBadgesApi = createContentService<StatBadge>(
  CONTENT_TYPE_INFO.stat_badge.collection,
  'stat_badge'
);

// Laws of Nature
export const lawsOfNatureApi = createContentService<LawOfNature>(
  CONTENT_TYPE_INFO.law_of_nature.collection,
  'law_of_nature',
  { orderField: 'number' }
);

// Process Steps (How It Works)
export const processStepsApi = createContentService<ProcessStep>(
  CONTENT_TYPE_INFO.process_step.collection,
  'process_step',
  { orderField: 'step' }
);

// Natural Remedies (About Page - Eight Remedies)
export const naturalRemediesApi = createContentService<NaturalRemedy>(
  CONTENT_TYPE_INFO.natural_remedy.collection,
  'natural_remedy',
  { orderField: 'order' }
);

// Impact Stats (About Page)
export const impactStatsApi = createContentService<ImpactStat>(
  CONTENT_TYPE_INFO.impact_stat.collection,
  'impact_stat',
  { orderField: 'order' }
);

// Page Content
export const pageContentApi = {
  ...createContentService<PageContent>(CONTENT_TYPE_INFO.page_content.collection, 'page_content', {
    hasSlug: true,
    orderField: 'slug',
  }),

  /**
   * Get page by slug
   */
  getBySlug: async (slug: string): Promise<PageContent | null> => {
    const collRef = getCollectionRef(CONTENT_TYPE_INFO.page_content.collection);
    if (!collRef) return null;

    const q = query(collRef, where('slug', '==', slug));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return null;
    return docToContent<PageContent>(snapshot.docs[0]);
  },
};

// Health Conditions (Full Landing Pages)
export const healthConditionsApi = {
  ...createContentService<HealthCondition>(
    CONTENT_TYPE_INFO.health_condition.collection,
    'health_condition',
    { hasSlug: true }
  ),

  /**
   * Get health condition by slug
   */
  getBySlug: async (slug: string): Promise<HealthCondition | null> => {
    const collRef = getCollectionRef(CONTENT_TYPE_INFO.health_condition.collection);
    if (!collRef) return null;

    const q = query(collRef, where('slug', '==', slug));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return null;
    return docToContent<HealthCondition>(snapshot.docs[0]);
  },

  /**
   * List active health conditions
   */
  listActive: async (): Promise<HealthCondition[]> => {
    const { items } = await healthConditionsApi.list({ isActive: true });
    return items;
  },
};

// ============================================================================
// VERSION HISTORY
// ============================================================================

export const versionHistoryApi = {
  /**
   * List all versions with optional filtering
   */
  list: async (options?: {
    contentType?: SiteContentType;
    contentId?: string;
    limit?: number;
  }): Promise<ContentVersion[]> => {
    const collRef = getCollectionRef('lifeline_content_versions');
    if (!collRef) return [];

    let q: Query = collRef;
    const constraints: QueryConstraint[] = [];

    if (options?.contentType) {
      constraints.push(where('contentType', '==', options.contentType));
    }
    if (options?.contentId) {
      constraints.push(where('contentId', '==', options.contentId));
    }

    constraints.push(orderBy('changedAt', 'desc'));

    if (options?.limit) {
      constraints.push(firestoreLimit(options.limit));
    } else {
      constraints.push(firestoreLimit(100));
    }

    q = query(collRef, ...constraints);
    const snapshot = await getDocs(q);

    return snapshot.docs.map((doc) => docToContent<ContentVersion>(doc));
  },

  /**
   * Restore a previous version
   */
  restore: async (versionId: string): Promise<void> => {
    const collRef = getCollectionRef('lifeline_content_versions');
    if (!collRef) throw new Error('Firestore not available');

    const versionDoc = doc(collRef, versionId);
    const versionSnapshot = await getDoc(versionDoc);

    if (!versionSnapshot.exists()) {
      throw new Error('Version not found');
    }

    const version = docToContent<ContentVersion>(versionSnapshot);
    const { contentType, contentId, data } = version;

    // Get the target collection
    const typeInfo = CONTENT_TYPE_INFO[contentType as SiteContentType];
    if (!typeInfo) throw new Error('Invalid content type');

    const targetCollRef = getCollectionRef(typeInfo.collection);
    if (!targetCollRef) throw new Error('Target collection not available');

    const targetDocRef = doc(targetCollRef, contentId);

    // Update the target document with the version data
    await setDoc(targetDocRef, {
      ...data,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  },
};

// ============================================================================
// EXPORTS
// ============================================================================

export {
  isFirestoreAvailable,
  removeUndefined,
  timestampToISO,
};
