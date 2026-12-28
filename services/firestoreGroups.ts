/**
 * Firestore service for Contact Groups (Ontraport-style dynamic saved searches)
 * and per-user group favorites. Region + staging aware via getRegionCollections.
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
  Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";
import type { Group, CreateGroupData, GroupFavorite } from "@/types/group";

function groupsRef() {
  if (!db) return null;
  return collection(db, getRegionCollections(getActiveRegion()).contactGroups);
}

function favoritesRef() {
  if (!db) return null;
  return collection(db, getRegionCollections(getActiveRegion()).contactGroupFavorites);
}

function groupDocPath(id: string): string {
  return `${getRegionCollections(getActiveRegion()).contactGroups}/${id}`;
}

function toIso(v: any): string {
  return v?.toDate?.()?.toISOString?.() || v || new Date(0).toISOString();
}

function docToGroup(docSnap: any): Group {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    permissions: data.permissions || { visibility: "private", ownerId: data.createdBy || "" },
    root: data.root || { kind: "group", logic: "AND", children: [] },
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    createdBy: data.createdBy || "",
  };
}

export const firestoreGroupsApi = {
  create: async (data: CreateGroupData): Promise<Group> => {
    const ref = groupsRef();
    if (!ref) throw new Error("Firestore not initialized - cannot create group");
    const now = Timestamp.now();
    const docRef = await addDoc(ref, { ...data, createdAt: now, updatedAt: now });
    const snap = await getDoc(docRef);
    return docToGroup(snap);
  },

  /** Groups the user can see: their own private groups + all shared groups. */
  listForUser: async (userId: string): Promise<Group[]> => {
    const ref = groupsRef();
    if (!ref) return [];
    try {
      const snapshot = await getDocs(ref);
      return snapshot.docs
        .map(docToGroup)
        .filter(
          (g) => g.permissions.visibility === "shared" || g.permissions.ownerId === userId
        )
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch (error) {
      console.error("Error fetching contact groups:", error);
      return [];
    }
  },

  get: async (id: string): Promise<Group | null> => {
    if (!db) return null;
    try {
      const snap = await getDoc(doc(db, groupDocPath(id)));
      return snap.exists() ? docToGroup(snap) : null;
    } catch (error) {
      console.error("Error getting contact group:", error);
      return null;
    }
  },

  update: async (id: string, data: Partial<CreateGroupData>): Promise<Group | null> => {
    if (!db) return null;
    try {
      const ref = doc(db, groupDocPath(id));
      await updateDoc(ref, { ...data, updatedAt: Timestamp.now() });
      const snap = await getDoc(ref);
      return docToGroup(snap);
    } catch (error) {
      console.error("Error updating contact group:", error);
      throw error;
    }
  },

  delete: async (id: string): Promise<boolean> => {
    if (!db) return false;
    try {
      await deleteDoc(doc(db, groupDocPath(id)));
      return true;
    } catch (error) {
      console.error("Failed to delete contact group:", error);
      return false;
    }
  },
};

export const firestoreGroupFavoritesApi = {
  listForUser: async (userId: string): Promise<GroupFavorite[]> => {
    const ref = favoritesRef();
    if (!ref) return [];
    try {
      const snapshot = await getDocs(query(ref, where("userId", "==", userId)));
      return snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: data.userId,
          groupId: data.groupId,
          createdAt: toIso(data.createdAt),
        };
      });
    } catch (error) {
      console.error("Error fetching group favorites:", error);
      return [];
    }
  },

  add: async (userId: string, groupId: string): Promise<void> => {
    const ref = favoritesRef();
    if (!ref) return;
    await addDoc(ref, { userId, groupId, createdAt: Timestamp.now() });
  },

  remove: async (favoriteId: string): Promise<void> => {
    if (!db) return;
    await deleteDoc(
      doc(db, `${getRegionCollections(getActiveRegion()).contactGroupFavorites}/${favoriteId}`)
    );
  },
};

export default firestoreGroupsApi;
