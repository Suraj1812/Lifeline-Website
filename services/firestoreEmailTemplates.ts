/**
 * Direct Firestore service for Email Templates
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
import type {
  EmailTemplate,
  CreateEmailTemplateData,
  UpdateEmailTemplateData,
  TemplateCategory,
} from "../types/emailTemplate";
import { SYSTEM_EMAIL_TEMPLATES, extractVariables } from "../types/emailTemplate";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

const getTemplatesCollection = () => getRegionCollections(getActiveRegion()).emailTemplates;

// Get collection reference
const getTemplatesRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - email templates will not be available");
    return null;
  }
  return collection(db, getTemplatesCollection());
};

// Convert Firestore doc to EmailTemplate
const docToTemplate = (docSnap: any): EmailTemplate => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    description: data.description || "",
    subject: data.subject || "",
    body: data.body || "",
    htmlBody: data.htmlBody || "",
    isHtml: data.isHtml || false,
    category: data.category || "custom",
    isActive: data.isActive !== false, // default true
    isSystem: data.isSystem || false,
    variables: data.variables || [],
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
    createdBy: data.createdBy || "",
    createdByName: data.createdByName || "",
    usageCount: data.usageCount || 0,
    lastUsedAt: data.lastUsedAt?.toDate?.()?.toISOString() || data.lastUsedAt,
  };
};

export const firestoreEmailTemplatesApi = {
  // Create new template
  create: async (templateData: CreateEmailTemplateData): Promise<EmailTemplate> => {
    const templatesRef = getTemplatesRef();
    if (!templatesRef) {
      throw new Error("Firestore not initialized - cannot create template");
    }

    const now = Timestamp.now();

    // Extract variables from subject and body
    const variables = extractVariables(
      `${templateData.subject} ${templateData.body} ${templateData.htmlBody || ""}`
    );

    const newTemplate = {
      name: templateData.name,
      description: templateData.description || "",
      subject: templateData.subject,
      body: templateData.body,
      htmlBody: templateData.htmlBody || "",
      isHtml: templateData.isHtml,
      category: templateData.category,
      isActive: templateData.isActive !== false,
      isSystem: templateData.isSystem || false,
      variables,
      createdAt: now,
      updatedAt: now,
      createdBy: templateData.createdBy,
      createdByName: templateData.createdByName,
      usageCount: 0,
    };

    const docRef = await addDoc(templatesRef, newTemplate);
    const docSnap = await getDoc(docRef);
    return docToTemplate(docSnap);
  },

  // List all templates
  list: async (category?: TemplateCategory): Promise<EmailTemplate[]> => {
    try {
      const templatesRef = getTemplatesRef();
      if (!templatesRef) {
        return [];
      }

      let q = query(templatesRef, orderBy("name", "asc"));

      if (category) {
        q = query(templatesRef, where("category", "==", category), orderBy("name", "asc"));
      }

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToTemplate);
    } catch (error) {
      console.error("Error fetching templates:", error);
      return [];
    }
  },

  // List only active templates
  listActive: async (): Promise<EmailTemplate[]> => {
    try {
      const templatesRef = getTemplatesRef();
      if (!templatesRef) {
        return [];
      }

      const q = query(
        templatesRef,
        where("isActive", "==", true),
        orderBy("name", "asc")
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToTemplate);
    } catch (error) {
      console.error("Error fetching active templates:", error);
      return [];
    }
  },

  // Get template by ID
  get: async (id: string): Promise<EmailTemplate | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, getTemplatesCollection(), id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        return null;
      }
      return docToTemplate(snapshot);
    } catch (error) {
      console.error("Error getting template:", error);
      return null;
    }
  },

  // Get templates by category
  getByCategory: async (category: TemplateCategory): Promise<EmailTemplate[]> => {
    try {
      const templatesRef = getTemplatesRef();
      if (!templatesRef) {
        return [];
      }

      const q = query(
        templatesRef,
        where("category", "==", category),
        where("isActive", "==", true),
        orderBy("name", "asc")
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToTemplate);
    } catch (error) {
      console.error("Error fetching templates by category:", error);
      return [];
    }
  },

  // Update template
  update: async (id: string, data: UpdateEmailTemplateData): Promise<EmailTemplate | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, getTemplatesCollection(), id);

      // Re-extract variables if content changed
      let variables: string[] | undefined;
      if (data.subject !== undefined || data.body !== undefined || data.htmlBody !== undefined) {
        const existing = await firestoreEmailTemplatesApi.get(id);
        if (existing) {
          const subject = data.subject ?? existing.subject;
          const body = data.body ?? existing.body;
          const htmlBody = data.htmlBody ?? existing.htmlBody;
          variables = extractVariables(`${subject} ${body} ${htmlBody || ""}`);
        }
      }

      const updateData: any = {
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
      console.error("Error updating template:", error);
      return null;
    }
  },

  // Delete template
  delete: async (id: string): Promise<boolean> => {
    if (!db) {
      console.error("Firestore not initialized");
      return false;
    }

    try {
      await deleteDoc(doc(db, getTemplatesCollection(), id));
      return true;
    } catch (error) {
      console.error("Failed to delete template:", error);
      return false;
    }
  },

  // Increment usage count
  incrementUsage: async (id: string): Promise<void> => {
    if (!db) return;

    try {
      const docRef = doc(db, getTemplatesCollection(), id);
      await updateDoc(docRef, {
        usageCount: increment(1),
        lastUsedAt: Timestamp.now(),
      });
    } catch (error) {
      console.error("Error incrementing template usage:", error);
    }
  },

  // Duplicate template
  duplicate: async (
    id: string,
    userId: string,
    userName: string
  ): Promise<EmailTemplate | null> => {
    try {
      const original = await firestoreEmailTemplatesApi.get(id);
      if (!original) {
        throw new Error("Template not found");
      }

      const newTemplate: CreateEmailTemplateData = {
        name: `${original.name} (Copy)`,
        description: original.description,
        subject: original.subject,
        body: original.body,
        htmlBody: original.htmlBody,
        isHtml: original.isHtml,
        category: original.category,
        isActive: true,
        isSystem: false, // Duplicates are never system templates
        createdBy: userId,
        createdByName: userName,
      };

      return await firestoreEmailTemplatesApi.create(newTemplate);
    } catch (error) {
      console.error("Error duplicating template:", error);
      return null;
    }
  },

  // Search templates by name
  search: async (searchQuery: string): Promise<EmailTemplate[]> => {
    const templates = await firestoreEmailTemplatesApi.list();
    const term = searchQuery.toLowerCase();
    return templates.filter(
      (template) =>
        template.name.toLowerCase().includes(term) ||
        template.description?.toLowerCase().includes(term) ||
        template.subject.toLowerCase().includes(term)
    );
  },

  // Get templates grouped by category
  listGroupedByCategory: async (): Promise<Record<TemplateCategory, EmailTemplate[]>> => {
    const templates = await firestoreEmailTemplatesApi.list();
    const grouped: Record<TemplateCategory, EmailTemplate[]> = {
      onboarding: [],
      "follow-up": [],
      transactional: [],
      marketing: [],
      custom: [],
    };

    for (const template of templates) {
      grouped[template.category].push(template);
    }

    return grouped;
  },

  // Initialize system templates (run on first load)
  initializeSystemTemplates: async (): Promise<void> => {
    try {
      const templatesRef = getTemplatesRef();
      if (!templatesRef) return;

      // Check if system templates already exist
      const q = query(templatesRef, where("isSystem", "==", true));
      const snapshot = await getDocs(q);

      if (snapshot.docs.length > 0) {
        console.log("System templates already initialized");
        return;
      }

      console.log("Initializing system email templates...");

      const now = Timestamp.now();
      for (const template of SYSTEM_EMAIL_TEMPLATES) {
        await addDoc(templatesRef, {
          ...template,
          createdAt: now,
          updatedAt: now,
          usageCount: 0,
        });
      }

      console.log("System templates initialized successfully");
    } catch (error) {
      console.error("Error initializing system templates:", error);
    }
  },

  // Check if system templates exist
  hasSystemTemplates: async (): Promise<boolean> => {
    try {
      const templatesRef = getTemplatesRef();
      if (!templatesRef) return false;

      const q = query(templatesRef, where("isSystem", "==", true));
      const snapshot = await getDocs(q);
      return snapshot.docs.length > 0;
    } catch (error) {
      console.error("Error checking system templates:", error);
      return false;
    }
  },
};

export default firestoreEmailTemplatesApi;
