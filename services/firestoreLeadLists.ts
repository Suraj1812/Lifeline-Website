/**
 * Firestore service for Lead Lists
 * CRUD operations for lead list management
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
} from "firebase/firestore";
import { db } from "./firebase";
import type { LeadList, CreateLeadListData, UpdateLeadListData } from "../types/leadList";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

const getListsCollection = () => getRegionCollections(getActiveRegion()).leadLists;

/**
 * Canonical tag name for a lead's list membership (Lists → Tags migration, Phase 7).
 * Lead.tags stores tag NAME strings, so a list "Workshop Subscribers" becomes the
 * tag "List: Workshop Subscribers". Used by all write-paths + the backfill script
 * (the script hardcodes the same `List: ` prefix).
 */
export function listOriginTag(listName: string): string {
  return `List: ${listName}`;
}

// Get collection reference
const getListsRef = () => {
  if (!db) {
    console.warn("Firestore not initialized");
    return null;
  }
  return collection(db, getListsCollection());
};

// Convert Firestore doc to LeadList
const docToList = (docSnap: any): LeadList => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    description: data.description,
    color: data.color || "#3B82F6",
    icon: data.icon,
    leadCount: data.leadCount || 0,
    isDefault: data.isDefault || false,
    isArchived: data.isArchived || false,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
    createdBy: data.createdBy || "",
    createdByName: data.createdByName || "",
  };
};

export const firestoreLeadListsApi = {
  // List all lead lists
  list: async (includeArchived: boolean = false): Promise<LeadList[]> => {
    const listsRef = getListsRef();
    if (!listsRef) return [];

    try {
      let q = query(listsRef, orderBy("createdAt", "asc"));

      if (!includeArchived) {
        q = query(listsRef, where("isArchived", "==", false), orderBy("createdAt", "asc"));
      }

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToList);
    } catch (error) {
      console.error("Error listing lead lists:", error);
      return [];
    }
  },

  // Get single lead list
  get: async (id: string): Promise<LeadList | null> => {
    if (!db) return null;

    try {
      const docRef = doc(db, getListsCollection(), id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToList(snapshot);
    } catch (error) {
      console.error("Error getting lead list:", error);
      return null;
    }
  },

  // Get default list
  getDefault: async (): Promise<LeadList | null> => {
    const listsRef = getListsRef();
    if (!listsRef) return null;

    try {
      const q = query(listsRef, where("isDefault", "==", true));
      const snapshot = await getDocs(q);
      if (snapshot.empty) return null;
      return docToList(snapshot.docs[0]);
    } catch (error) {
      console.error("Error getting default list:", error);
      return null;
    }
  },

  // Create new lead list
  create: async (
    data: CreateLeadListData,
    userId: string,
    userName: string
  ): Promise<LeadList> => {
    const listsRef = getListsRef();
    if (!listsRef) {
      throw new Error("Firestore not initialized");
    }

    const now = Timestamp.now();

    // If this is being set as default, clear other defaults first
    if (data.isDefault) {
      await firestoreLeadListsApi.clearDefaultFlag();
    }

    const newList = {
      name: data.name.trim(),
      description: data.description?.trim() || null,
      color: data.color,
      icon: data.icon || null,
      leadCount: 0,
      isDefault: data.isDefault || false,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
      createdBy: userId,
      createdByName: userName,
    };

    const docRef = await addDoc(listsRef, newList);
    const docSnap = await getDoc(docRef);
    return docToList(docSnap);
  },

  // Update lead list
  update: async (id: string, data: UpdateLeadListData): Promise<LeadList> => {
    if (!db) {
      throw new Error("Firestore not initialized");
    }

    // If this is being set as default, clear other defaults first
    if (data.isDefault) {
      await firestoreLeadListsApi.clearDefaultFlag();
    }

    const docRef = doc(db, getListsCollection(), id);
    const updateData: any = {
      updatedAt: Timestamp.now(),
    };

    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.description !== undefined) updateData.description = data.description?.trim() || null;
    if (data.color !== undefined) updateData.color = data.color;
    if (data.icon !== undefined) updateData.icon = data.icon || null;
    if (data.isDefault !== undefined) updateData.isDefault = data.isDefault;
    if (data.isArchived !== undefined) updateData.isArchived = data.isArchived;

    await updateDoc(docRef, updateData);
    const docSnap = await getDoc(docRef);
    return docToList(docSnap);
  },

  // Delete lead list
  delete: async (id: string): Promise<boolean> => {
    if (!db) return false;

    try {
      await deleteDoc(doc(db, getListsCollection(), id));
      return true;
    } catch (error) {
      console.error("Error deleting lead list:", error);
      return false;
    }
  },

  // Clear default flag from all lists
  clearDefaultFlag: async (): Promise<void> => {
    const listsRef = getListsRef();
    if (!listsRef || !db) return;

    try {
      const q = query(listsRef, where("isDefault", "==", true));
      const snapshot = await getDocs(q);

      const batch = writeBatch(db);
      snapshot.docs.forEach((docSnap) => {
        batch.update(docSnap.ref, { isDefault: false, updatedAt: Timestamp.now() });
      });
      await batch.commit();
    } catch (error) {
      console.error("Error clearing default flag:", error);
    }
  },

  // Update lead count for a list
  updateLeadCount: async (id: string, count: number): Promise<void> => {
    if (!db) return;

    try {
      const docRef = doc(db, getListsCollection(), id);
      await updateDoc(docRef, {
        leadCount: count,
        updatedAt: Timestamp.now(),
      });
    } catch (error) {
      console.error("Error updating lead count:", error);
    }
  },

  // Increment lead count
  incrementLeadCount: async (id: string, delta: number = 1): Promise<void> => {
    if (!db) return;

    try {
      const list = await firestoreLeadListsApi.get(id);
      if (list) {
        await firestoreLeadListsApi.updateLeadCount(id, Math.max(0, list.leadCount + delta));
      }
    } catch (error) {
      console.error("Error incrementing lead count:", error);
    }
  },

  // Recalculate lead count for a list (useful for syncing)
  recalculateLeadCount: async (id: string): Promise<number> => {
    if (!db) return 0;

    try {
      const leadsRef = collection(db, getRegionCollections(getActiveRegion()).leads);
      const q = query(leadsRef, where("listId", "==", id));
      const snapshot = await getDocs(q);
      const count = snapshot.size;

      await firestoreLeadListsApi.updateLeadCount(id, count);
      return count;
    } catch (error) {
      console.error("Error recalculating lead count:", error);
      return 0;
    }
  },

  // Archive a list (soft delete)
  archive: async (id: string): Promise<LeadList> => {
    return firestoreLeadListsApi.update(id, { isArchived: true });
  },

  // Unarchive a list
  unarchive: async (id: string): Promise<LeadList> => {
    return firestoreLeadListsApi.update(id, { isArchived: false });
  },
};

export default firestoreLeadListsApi;
