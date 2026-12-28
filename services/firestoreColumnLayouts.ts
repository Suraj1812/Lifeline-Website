/**
 * Firestore service for per-user, per-group column layouts. Region + staging
 * aware. Uses a deterministic doc id so reads/writes are a single get/set.
 */
import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";
import type { ColumnDef, ColumnLayout } from "@/types/columnLayout";

function layoutId(userId: string, groupId: string): string {
  return `${userId}__${groupId}`;
}

function layoutPath(id: string): string {
  return `${getRegionCollections(getActiveRegion()).contactColumnLayouts}/${id}`;
}

export const firestoreColumnLayoutsApi = {
  get: async (userId: string, groupId: string): Promise<ColumnLayout | null> => {
    if (!db || !userId) return null;
    try {
      const snap = await getDoc(doc(db, layoutPath(layoutId(userId, groupId))));
      if (!snap.exists()) return null;
      const data = snap.data();
      return {
        id: snap.id,
        userId: data.userId || userId,
        groupId: data.groupId || groupId,
        columns: Array.isArray(data.columns) ? data.columns : [],
        updatedAt:
          data.updatedAt?.toDate?.()?.toISOString?.() || new Date(0).toISOString(),
      };
    } catch (error) {
      console.error("Error getting column layout:", error);
      return null;
    }
  },

  save: async (
    userId: string,
    groupId: string,
    columns: ColumnDef[]
  ): Promise<void> => {
    if (!db || !userId) return;
    try {
      await setDoc(
        doc(db, layoutPath(layoutId(userId, groupId))),
        { userId, groupId, columns, updatedAt: Timestamp.now() },
        { merge: true }
      );
    } catch (error) {
      console.error("Error saving column layout:", error);
      throw error;
    }
  },
};

export default firestoreColumnLayoutsApi;
