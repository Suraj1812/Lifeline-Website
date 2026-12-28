/**
 * Firestore service for the configurable contact detail layout (one doc).
 *
 * Stored under the shared CRM-settings collection but with a staging-separated doc
 * id, so staging QA never mutates the production layout. Safe to staging-separate
 * because the layout only references custom-field KEYS (which ARE shared config),
 * never env-specific ids.
 */
import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import { invalidateContactSchema } from "./contacts/contactSchemaCache";
import { isStagingMode } from "./collectionNames";
import type { ContactLayout } from "@/types/contactLayout";
import { DEFAULT_CONTACT_LAYOUT } from "./contacts/defaultLayout";

const SETTINGS_COLLECTION = "lifeline_crm_settings";
const LAYOUT_DOC_ID = isStagingMode ? "contact_layout_staging" : "contact_layout";

function layoutDocRef() {
  if (!db) return null;
  return doc(db, SETTINGS_COLLECTION, LAYOUT_DOC_ID);
}

export const firestoreContactLayoutApi = {
  /** Returns the saved layout, or null if none has been saved yet. */
  get: async (): Promise<ContactLayout | null> => {
    const ref = layoutDocRef();
    if (!ref) return null;
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const data = snap.data();
      const hiddenFieldKeys = Array.isArray(data.hiddenFieldKeys)
        ? (data.hiddenFieldKeys as unknown[]).filter((k): k is string => typeof k === "string")
        : undefined;
      // A doc holding only the hidden list (staging before anyone saved a layout) keeps the default sections.
      if (!Array.isArray(data.sections) && !hiddenFieldKeys) return null;
      return {
        sections: Array.isArray(data.sections) ? data.sections : DEFAULT_CONTACT_LAYOUT.sections,
        updatedAt:
          data.updatedAt?.toDate?.()?.toISOString?.() ||
          data.updatedAt ||
          new Date(0).toISOString(),
        ...(hiddenFieldKeys ? { hiddenFieldKeys } : {}),
      };
    } catch (error) {
      console.error("Error loading contact layout:", error);
      return null;
    }
  },

  save: async (layout: ContactLayout): Promise<void> => {
    const ref = layoutDocRef();
    if (!ref) return;
    try {
      await setDoc(
        ref,
        { sections: layout.sections, updatedAt: Timestamp.now() },
        { merge: true }
      );
      invalidateContactSchema(); // refresh the cached contact schema
    } catch (error) {
      console.error("Error saving contact layout:", error);
      throw error;
    }
  },
};

export default firestoreContactLayoutApi;
