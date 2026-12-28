/**
 * Firestore service for Forms
 * CRUD operations for the lifeline_forms and lifeline_form_submissions collections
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
  limit as firestoreLimit,
  Timestamp,
  increment,
} from "firebase/firestore";
import { db } from "./firebase";
import type { Form, FormSubmission } from "../types/form";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";
import { getAttributionSnapshot } from "@/services/attributionSnapshot";

const FORMS_COLLECTION = "lifeline_forms"; // Forms themselves are shared across environments
const getSubmissionsCollection = () => getRegionCollections(getActiveRegion()).formSubmissions;

// Helper to recursively remove undefined values
const removeUndefined = (obj: any): any => {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(removeUndefined);
  if (typeof obj === 'object') {
    const cleaned: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      const value = obj[key];
      if (value !== undefined) {
        cleaned[key] = removeUndefined(value);
      }
    }
    return cleaned;
  }
  return obj;
};

const getFormsRef = () => {
  if (!db) return null;
  return collection(db, FORMS_COLLECTION);
};

const getSubmissionsRef = () => {
  if (!db) return null;
  return collection(db, getSubmissionsCollection());
};

// Convert Firestore doc to Form
const docToForm = (docSnap: any): Form => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    slug: data.slug || "",
    name: data.name || "",
    description: data.description || undefined,
    status: data.status || "draft",
    fields: data.fields || [],
    settings: data.settings || {
      submitButtonText: "Submit",
      successMessage: "Thank you!",
      allowMultipleSubmissions: false,
      enablePartialSave: false,
      enableCaptcha: true,
      notificationEmails: [],
      autoCreateLead: false,
    },
    logic: data.logic || [],
    theme: data.theme || { layout: "single-column", labelPosition: "top" },
    stats: data.stats || { totalSubmissions: 0, views: 0 },
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
    createdBy: data.createdBy || undefined,
  };
};

// Convert Firestore doc to FormSubmission
const docToSubmission = (docSnap: any): FormSubmission => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    formId: data.formId || "",
    formName: data.formName || "",
    data: data.data || {},
    files: data.files || [],
    status: data.status || "complete",
    submittedAt: data.submittedAt?.toDate?.()?.toISOString() || data.submittedAt || new Date().toISOString(),
    submitterEmail: data.submitterEmail || undefined,
    submitterIp: data.submitterIp || undefined,
    leadId: data.leadId || undefined,
    utmSource: data.utmSource || undefined,
    utmMedium: data.utmMedium || undefined,
    utmCampaign: data.utmCampaign || undefined,
  };
};

export const firestoreFormsApi = {
  // ─── Forms CRUD ───

  list: async (params?: {
    status?: string;
    search?: string;
  }): Promise<{ forms: Form[]; total: number }> => {
    try {
      const formsRef = getFormsRef();
      if (!formsRef) return { forms: [], total: 0 };

      const q = query(formsRef, orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      let forms = snapshot.docs.map(docToForm);

      if (params?.status) {
        forms = forms.filter(f => f.status === params.status);
      }
      if (params?.search) {
        const search = params.search.toLowerCase();
        forms = forms.filter(f =>
          f.name.toLowerCase().includes(search) ||
          f.slug.toLowerCase().includes(search) ||
          (f.description && f.description.toLowerCase().includes(search))
        );
      }

      return { forms, total: forms.length };
    } catch (error) {
      console.error("Error fetching forms:", error);
      return { forms: [], total: 0 };
    }
  },

  get: async (id: string): Promise<Form> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, FORMS_COLLECTION, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) throw new Error("Form not found");
    return docToForm(snapshot);
  },

  getBySlug: async (slug: string): Promise<Form | null> => {
    const formsRef = getFormsRef();
    if (!formsRef) return null;
    const q = query(formsRef, where("slug", "==", slug));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    return docToForm(snapshot.docs[0]);
  },

  create: async (form: Omit<Form, "id" | "createdAt" | "updatedAt">): Promise<Form> => {
    const formsRef = getFormsRef();
    if (!formsRef) throw new Error("Firestore not initialized");

    // Check for duplicate slug
    if (form.slug) {
      const existing = await firestoreFormsApi.getBySlug(form.slug);
      if (existing) throw new Error(`A form with slug "${form.slug}" already exists`);
    }

    const now = Timestamp.now();
    const cleanedForm = removeUndefined(form);
    const docRef = await addDoc(formsRef, {
      ...cleanedForm,
      createdAt: now,
      updatedAt: now,
    });

    return {
      ...form,
      id: docRef.id,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };
  },

  update: async (id: string, updates: Partial<Form>): Promise<Form> => {
    if (!db) throw new Error("Firestore not initialized");

    if (updates.slug) {
      const existing = await firestoreFormsApi.getBySlug(updates.slug);
      if (existing && existing.id !== id) {
        throw new Error(`A form with slug "${updates.slug}" already exists`);
      }
    }

    const docRef = doc(db, FORMS_COLLECTION, id);
    const now = Timestamp.now();
    const { id: _, createdAt, ...updateData } = updates;
    const cleanedData = removeUndefined(updateData);

    await updateDoc(docRef, { ...cleanedData, updatedAt: now });
    const updated = await getDoc(docRef);
    return docToForm(updated);
  },

  delete: async (id: string): Promise<{ message: string }> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, FORMS_COLLECTION, id);
    await deleteDoc(docRef);
    return { message: "Form deleted successfully" };
  },

  duplicate: async (id: string): Promise<Form> => {
    const original = await firestoreFormsApi.get(id);
    const { id: _, createdAt, updatedAt, stats, ...formData } = original;

    let newSlug = `${original.slug}-copy`;
    let counter = 1;
    while (await firestoreFormsApi.getBySlug(newSlug)) {
      newSlug = `${original.slug}-copy-${counter}`;
      counter++;
    }

    return firestoreFormsApi.create({
      ...formData,
      slug: newSlug,
      name: `${original.name} (Copy)`,
      status: 'draft',
      stats: { totalSubmissions: 0, views: 0 },
    });
  },

  incrementViews: async (id: string): Promise<void> => {
    if (!db) return;
    const docRef = doc(db, FORMS_COLLECTION, id);
    await updateDoc(docRef, { "stats.views": increment(1) });
  },

  // ─── Submissions ───

  listSubmissions: async (params: {
    formId: string;
    status?: string;
    limit?: number;
  }): Promise<{ submissions: FormSubmission[]; total: number }> => {
    try {
      const subsRef = getSubmissionsRef();
      if (!subsRef) return { submissions: [], total: 0 };

      let q = query(
        subsRef,
        where("formId", "==", params.formId),
        orderBy("submittedAt", "desc")
      );
      if (params.limit) {
        q = query(q, firestoreLimit(params.limit));
      }

      const snapshot = await getDocs(q);
      let submissions = snapshot.docs.map(docToSubmission);

      if (params.status) {
        submissions = submissions.filter(s => s.status === params.status);
      }

      return { submissions, total: submissions.length };
    } catch (error) {
      console.error("Error fetching submissions:", error);
      return { submissions: [], total: 0 };
    }
  },

  getSubmission: async (id: string): Promise<FormSubmission> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, getSubmissionsCollection(), id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) throw new Error("Submission not found");
    return docToSubmission(snapshot);
  },

  createSubmission: async (submission: Omit<FormSubmission, "id">): Promise<FormSubmission> => {
    const subsRef = getSubmissionsRef();
    if (!subsRef) throw new Error("Firestore not initialized");

    const now = Timestamp.now();
    const cleanedSubmission = removeUndefined({
      ...submission,
      // G1b-1: where the submitter came from (verified by the form journey trigger)
      attribution: getAttributionSnapshot(),
      submittedAt: now,
    });
    const docRef = await addDoc(subsRef, cleanedSubmission);

    // Increment form submission count
    if (db) {
      const formRef = doc(db, FORMS_COLLECTION, submission.formId);
      await updateDoc(formRef, {
        "stats.totalSubmissions": increment(1),
        "stats.lastSubmissionAt": now.toDate().toISOString(),
      });
    }

    return {
      ...submission,
      id: docRef.id,
      submittedAt: now.toDate().toISOString(),
    };
  },

  deleteSubmission: async (id: string): Promise<{ message: string }> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, getSubmissionsCollection(), id);
    await deleteDoc(docRef);
    return { message: "Submission deleted successfully" };
  },
};

export default firestoreFormsApi;
