/**
 * Direct Firestore service for Lead Tags
 * This bypasses the API and talks directly to Firestore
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
  increment,
} from "firebase/firestore";
import { db } from "./firebase";
import type { LeadTag, CreateLeadTagData, TagCategory } from "../types/lead";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

const getTagsCollection = () => getRegionCollections(getActiveRegion()).leadTags;

// Get collection reference
const getTagsRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - tags will not be available");
    return null;
  }
  return collection(db, getTagsCollection());
};

// Convert Firestore doc to LeadTag
const docToTag = (docSnap: any): LeadTag => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    color: data.color || "#6B7280",
    category: data.category || "custom",
    usageCount: data.usageCount || 0,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
  };
};

// Default tag colors by category
export const TAG_CATEGORY_COLORS: Record<TagCategory, string> = {
  source: "#3B82F6", // Blue
  program: "#10B981", // Green
  condition: "#F59E0B", // Amber
  status: "#8B5CF6", // Purple
  custom: "#6B7280", // Gray
};

// Pre-defined system tags
export const SYSTEM_TAGS: CreateLeadTagData[] = [
  // Source tags
  { name: "source:website", color: "#3B82F6", category: "source" },
  { name: "source:contact-form", color: "#3B82F6", category: "source" },
  { name: "source:checkout", color: "#3B82F6", category: "source" },
  { name: "source:app-login", color: "#3B82F6", category: "source" },
  { name: "source:booking", color: "#3B82F6", category: "source" },
  { name: "source:selfcare-assessment", color: "#EC4899", category: "source" },

  // Status tags
  { name: "hot-lead", color: "#EF4444", category: "status" },
  { name: "warm-lead", color: "#F59E0B", category: "status" },
  { name: "cold-lead", color: "#3B82F6", category: "status" },
  { name: "vip", color: "#8B5CF6", category: "status" },
  { name: "follow-up-needed", color: "#F97316", category: "status" },
  { name: "payment:dropped", color: "#EF4444", category: "status" },
  { name: "payment:completed", color: "#10B981", category: "status" },
  { name: "payment:refunded", color: "#8B5CF6", category: "status" },
  { name: "unsubscribed", color: "#6B7280", category: "status" },
  { name: "enrolled", color: "#10B981", category: "status" },

  // Assessment score tags
  { name: "assessment:score-excellent", color: "#10B981", category: "status" },
  { name: "assessment:score-good", color: "#F59E0B", category: "status" },
  { name: "assessment:score-needs-improvement", color: "#F97316", category: "status" },
  { name: "assessment:score-requires-attention", color: "#EF4444", category: "status" },

  // Automation tags
  { name: "welcome-sequence", color: "#6366F1", category: "custom" },
  { name: "checkout-recovery", color: "#EC4899", category: "custom" },
  { name: "nurture-sequence", color: "#14B8A6", category: "custom" },
  { name: "re-engagement", color: "#F97316", category: "custom" },
];

export const firestoreLeadTagsApi = {
  // Create new tag
  create: async (tagData: CreateLeadTagData): Promise<LeadTag> => {
    const tagsRef = getTagsRef();
    if (!tagsRef) {
      throw new Error("Firestore not initialized - cannot create tag");
    }

    const now = Timestamp.now();

    const newTag = {
      ...tagData,
      usageCount: 0,
      createdAt: now,
    };

    const docRef = await addDoc(tagsRef, newTag);
    const docSnap = await getDoc(docRef);
    return docToTag(docSnap);
  },

  // List all tags
  list: async (category?: TagCategory): Promise<LeadTag[]> => {
    try {
      const tagsRef = getTagsRef();
      if (!tagsRef) {
        return [];
      }

      let q = query(tagsRef, orderBy("name", "asc"));

      if (category) {
        q = query(tagsRef, where("category", "==", category), orderBy("name", "asc"));
      }

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToTag);
    } catch (error) {
      console.error("Error fetching tags:", error);
      return [];
    }
  },

  // Get tag by name
  getByName: async (name: string): Promise<LeadTag | null> => {
    const tagsRef = getTagsRef();
    if (!tagsRef) return null;

    try {
      const q = query(tagsRef, where("name", "==", name));
      const snapshot = await getDocs(q);
      if (snapshot.empty) return null;
      return docToTag(snapshot.docs[0]);
    } catch (error) {
      console.error("Error getting tag by name:", error);
      return null;
    }
  },

  // Get single tag
  get: async (id: string): Promise<LeadTag | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, getTagsCollection(), id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        return null;
      }
      return docToTag(snapshot);
    } catch (error) {
      console.error("Error getting tag:", error);
      return null;
    }
  },

  // Update tag
  update: async (id: string, data: Partial<CreateLeadTagData>): Promise<LeadTag | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, getTagsCollection(), id);
      await updateDoc(docRef, data);
      const updated = await getDoc(docRef);
      return docToTag(updated);
    } catch (error) {
      console.error("Error updating tag:", error);
      return null;
    }
  },

  // Delete tag
  delete: async (id: string): Promise<boolean> => {
    if (!db) {
      console.error("Firestore not initialized");
      return false;
    }

    try {
      await deleteDoc(doc(db, getTagsCollection(), id));
      return true;
    } catch (error) {
      console.error("Failed to delete tag:", error);
      return false;
    }
  },

  // Increment usage count
  incrementUsage: async (tagName: string): Promise<void> => {
    const tag = await firestoreLeadTagsApi.getByName(tagName);
    if (tag && db) {
      const docRef = doc(db, getTagsCollection(), tag.id);
      await updateDoc(docRef, {
        usageCount: increment(1),
      });
    }
  },

  // Decrement usage count
  decrementUsage: async (tagName: string): Promise<void> => {
    const tag = await firestoreLeadTagsApi.getByName(tagName);
    if (tag && db) {
      const docRef = doc(db, getTagsCollection(), tag.id);
      await updateDoc(docRef, {
        usageCount: increment(-1),
      });
    }
  },

  // Ensure tag exists (create if not)
  ensureExists: async (name: string, category: TagCategory = "custom"): Promise<LeadTag> => {
    const existing = await firestoreLeadTagsApi.getByName(name);
    if (existing) return existing;

    const color = TAG_CATEGORY_COLORS[category];
    return firestoreLeadTagsApi.create({ name, color, category });
  },

  // Initialize system tags
  initializeSystemTags: async (): Promise<void> => {
    for (const tag of SYSTEM_TAGS) {
      await firestoreLeadTagsApi.ensureExists(tag.name, tag.category);
    }
  },

  // Get tags grouped by category
  listGroupedByCategory: async (): Promise<Record<TagCategory, LeadTag[]>> => {
    const tags = await firestoreLeadTagsApi.list();
    const grouped: Record<TagCategory, LeadTag[]> = {
      source: [],
      program: [],
      condition: [],
      status: [],
      custom: [],
    };

    for (const tag of tags) {
      grouped[tag.category].push(tag);
    }

    return grouped;
  },

  // Merge tags (replace oldTag with newTag in all leads)
  mergeTags: async (oldTagName: string, newTagName: string): Promise<number> => {
    // This would require updating all leads with the old tag
    // For now, just delete the old tag
    const oldTag = await firestoreLeadTagsApi.getByName(oldTagName);
    if (oldTag) {
      await firestoreLeadTagsApi.delete(oldTag.id);
    }
    return 0; // Would return count of updated leads
  },

  // Search tags by name
  search: async (query: string): Promise<LeadTag[]> => {
    const tags = await firestoreLeadTagsApi.list();
    const term = query.toLowerCase();
    return tags.filter((tag) => tag.name.toLowerCase().includes(term));
  },
};

export default firestoreLeadTagsApi;
