/**
 * Direct Firestore service for WhatsApp Templates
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
  orderBy,
  Timestamp,
  increment,
} from "firebase/firestore";
import { db } from "./firebase";
import type {
  WhatsAppTemplate,
  CreateWhatsAppTemplateData,
  UpdateWhatsAppTemplateData,
} from "@/types/whatsappTemplate";
import { extractVariables, isSendableTemplateCategory } from "@/types/whatsappTemplate";

// Shared collection — not staging-separated
const COLLECTION_NAME = "lifeline_whatsapp_templates";

// Get collection reference
const getTemplatesRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - WhatsApp templates will not be available");
    return null;
  }
  return collection(db, COLLECTION_NAME);
};

// Convert Firestore doc to WhatsAppTemplate
const docToTemplate = (docSnap: any): WhatsAppTemplate => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    displayName: data.displayName || "",
    category: data.category || "UTILITY",
    language: data.language || "en_US",
    bodyText: data.bodyText || "",
    headerText: data.headerText || undefined,
    headerFormat: data.headerFormat || undefined,
    headerMediaUrl: data.headerMediaUrl || undefined,
    footerText: data.footerText || undefined,
    buttons: Array.isArray(data.buttons) ? data.buttons : undefined,
    status: data.status || "local_draft",
    metaTemplateId: data.metaTemplateId || undefined,
    metaCategory: data.metaCategory || undefined,
    categoryMismatch: data.categoryMismatch === true,
    rejectionReason: data.rejectionReason || undefined,
    positionalMapping: data.positionalMapping || undefined,
    variables: data.variables || [],
    isActive: data.isActive !== false,
    usageCount: data.usageCount || 0,
    lastUsedAt: data.lastUsedAt?.toDate?.()?.toISOString() || data.lastUsedAt || undefined,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
    createdBy: data.createdBy || "",
    createdByName: data.createdByName || "",
  };
};

export const firestoreWhatsAppTemplatesApi = {
  // List all templates
  list: async (): Promise<WhatsAppTemplate[]> => {
    try {
      const templatesRef = getTemplatesRef();
      if (!templatesRef) {
        return [];
      }

      const q = query(templatesRef, orderBy("updatedAt", "desc"));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToTemplate);
    } catch (error) {
      console.error("Error fetching WhatsApp templates:", error);
      return [];
    }
  },

  // List only active templates
  listActive: async (): Promise<WhatsAppTemplate[]> => {
    try {
      const templatesRef = getTemplatesRef();
      if (!templatesRef) {
        return [];
      }

      // Single-field orderBy is auto-indexed; filter isActive client-side so we don't need a
      // composite (isActive + displayName) index — a missing one silently returned [] before.
      const q = query(templatesRef, orderBy("displayName", "asc"));
      const snapshot = await getDocs(q);
      // MARKETING templates are excluded from every send surface — Meta doesn't deliver
      // them to US (+1) numbers (paused since Apr 2025). Manage/recreate them as UTILITY
      // from the template studio (which uses list(), not listActive()).
      return snapshot.docs
        .map(docToTemplate)
        .filter((t) => t.isActive && isSendableTemplateCategory(t.category));
    } catch (error) {
      console.error("Error fetching active WhatsApp templates:", error);
      return [];
    }
  },

  // Get template by ID
  get: async (id: string): Promise<WhatsAppTemplate | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, COLLECTION_NAME, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        return null;
      }
      return docToTemplate(snapshot);
    } catch (error) {
      console.error("Error getting WhatsApp template:", error);
      return null;
    }
  },

  // Create new template
  create: async (data: CreateWhatsAppTemplateData): Promise<WhatsAppTemplate> => {
    const templatesRef = getTemplatesRef();
    if (!templatesRef) {
      throw new Error("Firestore not initialized - cannot create WhatsApp template");
    }

    const now = Timestamp.now();

    // Auto-extract variables from bodyText
    const variables = extractVariables(
      `${data.bodyText} ${data.headerText || ""} ${data.footerText || ""}`
    );

    const newTemplate: Record<string, unknown> = {
      name: data.name,
      displayName: data.displayName,
      category: data.category,
      language: data.language,
      bodyText: data.bodyText,
      status: data.status || "local_draft",
      variables,
      isActive: data.isActive !== false,
      usageCount: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: data.createdBy,
      createdByName: data.createdByName,
    };

    if (data.headerText) {
      newTemplate.headerText = data.headerText;
    }
    if (data.headerFormat) {
      newTemplate.headerFormat = data.headerFormat;
    }
    if (data.headerMediaUrl) {
      newTemplate.headerMediaUrl = data.headerMediaUrl;
    }
    if (data.footerText) {
      newTemplate.footerText = data.footerText;
    }
    if (Array.isArray(data.buttons) && data.buttons.length > 0) {
      newTemplate.buttons = data.buttons;
    }
    if (data.positionalMapping) {
      newTemplate.positionalMapping = data.positionalMapping;
    }

    const docRef = await addDoc(templatesRef, newTemplate);
    const docSnap = await getDoc(docRef);
    return docToTemplate(docSnap);
  },

  // Update template
  update: async (id: string, data: UpdateWhatsAppTemplateData): Promise<WhatsAppTemplate> => {
    if (!db) {
      throw new Error("Firestore not initialized");
    }

    try {
      const docRef = doc(db, COLLECTION_NAME, id);

      // Re-extract variables if body content changed
      let variables: string[] | undefined;
      if (data.bodyText !== undefined || data.headerText !== undefined || data.footerText !== undefined) {
        const existing = await firestoreWhatsAppTemplatesApi.get(id);
        if (existing) {
          const bodyText = data.bodyText ?? existing.bodyText;
          const headerText = data.headerText ?? existing.headerText ?? "";
          const footerText = data.footerText ?? existing.footerText ?? "";
          variables = extractVariables(`${bodyText} ${headerText} ${footerText}`);
        }
      }

      const updateData: Record<string, unknown> = {
        ...data,
        updatedAt: Timestamp.now(),
      };

      if (variables) {
        updateData.variables = variables;
      }

      await updateDoc(docRef, updateData);
      const updated = await getDoc(docRef);
      return docToTemplate(updated);
    } catch (error) {
      console.error("Error updating WhatsApp template:", error);
      throw error;
    }
  },

  // Delete template (only if status is local_draft)
  delete: async (id: string): Promise<void> => {
    if (!db) {
      throw new Error("Firestore not initialized");
    }

    try {
      const existing = await firestoreWhatsAppTemplatesApi.get(id);
      if (!existing) {
        throw new Error("Template not found");
      }
      if (existing.status !== "local_draft") {
        throw new Error("Only local draft templates can be deleted");
      }

      await deleteDoc(doc(db, COLLECTION_NAME, id));
    } catch (error) {
      console.error("Error deleting WhatsApp template:", error);
      throw error;
    }
  },

  // Increment usage count
  incrementUsage: async (id: string): Promise<void> => {
    if (!db) return;

    try {
      const docRef = doc(db, COLLECTION_NAME, id);
      await updateDoc(docRef, {
        usageCount: increment(1),
        lastUsedAt: Timestamp.now(),
      });
    } catch (error) {
      console.error("Error incrementing WhatsApp template usage:", error);
    }
  },
};

export default firestoreWhatsAppTemplatesApi;
