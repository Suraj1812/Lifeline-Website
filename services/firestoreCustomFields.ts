/**
 * Direct Firestore service for Custom Field Definitions
 * Handles CRUD operations for custom lead fields
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  Timestamp,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import type {
  CustomFieldDefinition,
  CreateCustomFieldData,
  UpdateCustomFieldData,
} from "../types/customField";
import { generateFieldKey, isKeyReserved } from "../types/customField";
import { invalidateContactSchema } from "./contacts/contactSchemaCache";

// Using a document in lifeline_crm_settings collection
const SETTINGS_COLLECTION = "lifeline_crm_settings";
const CUSTOM_FIELDS_DOC = "custom_fields";
const FIELDS_SUBCOLLECTION = "fields";

// Get collection reference for custom fields
const getFieldsRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - custom fields will not be available");
    return null;
  }
  return collection(db, SETTINGS_COLLECTION, CUSTOM_FIELDS_DOC, FIELDS_SUBCOLLECTION);
};

// Recursively remove undefined values — Firestore rejects them outright (the client is
// created without `ignoreUndefinedProperties`). Edit-mode form state carries `validation`
// and `defaultValue` as undefined for every field that never stored them, which silently
// failed the entire updateDoc call. Mirrors removeUndefined in services/firestoreForms.ts.
const stripUndefined = (obj: any): any => {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(stripUndefined);
  if (typeof obj === 'object') {
    const cleaned: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      const value = obj[key];
      if (value !== undefined) {
        cleaned[key] = stripUndefined(value);
      }
    }
    return cleaned;
  }
  return obj;
};

// Convert Firestore doc to CustomFieldDefinition
const docToField = (docSnap: any): CustomFieldDefinition => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    key: data.key || "",
    type: data.type || "text",
    required: data.required || false,
    options: data.options || undefined,
    optionColors: data.optionColors || undefined,
    placeholder: data.placeholder,
    helpText: data.helpText,
    defaultValue: data.defaultValue,
    order: data.order ?? 0,
    isActive: data.isActive !== false,
    validation: data.validation,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
  };
};

export const firestoreCustomFieldsApi = {
  /**
   * Create a new custom field definition
   */
  create: async (fieldData: CreateCustomFieldData): Promise<CustomFieldDefinition> => {
    const fieldsRef = getFieldsRef();
    if (!fieldsRef) {
      throw new Error("Firestore not initialized - cannot create custom field");
    }

    // Generate key if not provided
    const key = fieldData.key || generateFieldKey(fieldData.name);

    // Check if key is reserved
    if (isKeyReserved(key)) {
      throw new Error(`The key "${key}" is reserved and cannot be used for custom fields`);
    }

    // Check if key already exists
    const existing = await firestoreCustomFieldsApi.getByKey(key);
    if (existing) {
      throw new Error(`A custom field with the key "${key}" already exists`);
    }

    const now = Timestamp.now();
    const fieldId = doc(fieldsRef).id;

    const newField: Omit<CustomFieldDefinition, 'id'> = {
      ...fieldData,
      key,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };

    await setDoc(doc(fieldsRef, fieldId), {
      ...stripUndefined(newField),
      createdAt: now,
      updatedAt: now,
    });

    invalidateContactSchema(); // refresh the cached contact schema
    return { id: fieldId, ...newField };
  },

  /**
   * List all custom field definitions
   */
  list: async (includeInactive: boolean = false): Promise<CustomFieldDefinition[]> => {
    try {
      const fieldsRef = getFieldsRef();
      if (!fieldsRef) {
        return [];
      }

      let q = query(fieldsRef, orderBy("order", "asc"));

      const snapshot = await getDocs(q);
      let fields = snapshot.docs.map(docToField);

      // Filter inactive fields unless explicitly requested
      if (!includeInactive) {
        fields = fields.filter(f => f.isActive);
      }

      return fields;
    } catch (error) {
      console.error("Error fetching custom fields:", error);
      return [];
    }
  },

  /**
   * Get active custom fields only (for forms)
   */
  listActive: async (): Promise<CustomFieldDefinition[]> => {
    return firestoreCustomFieldsApi.list(false);
  },

  /**
   * Get a single custom field by ID
   */
  get: async (id: string): Promise<CustomFieldDefinition | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, SETTINGS_COLLECTION, CUSTOM_FIELDS_DOC, FIELDS_SUBCOLLECTION, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        return null;
      }
      return docToField(snapshot);
    } catch (error) {
      console.error("Error getting custom field:", error);
      return null;
    }
  },

  /**
   * Get a custom field by key
   */
  getByKey: async (key: string): Promise<CustomFieldDefinition | null> => {
    const fieldsRef = getFieldsRef();
    if (!fieldsRef) return null;

    try {
      const q = query(fieldsRef, where("key", "==", key));
      const snapshot = await getDocs(q);
      if (snapshot.empty) return null;
      return docToField(snapshot.docs[0]);
    } catch (error) {
      console.error("Error getting custom field by key:", error);
      return null;
    }
  },

  /**
   * Update a custom field definition
   */
  update: async (id: string, data: UpdateCustomFieldData): Promise<CustomFieldDefinition | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, SETTINGS_COLLECTION, CUSTOM_FIELDS_DOC, FIELDS_SUBCOLLECTION, id);
      const now = Timestamp.now();

      // If key is being updated, validate it
      if (data.key) {
        if (isKeyReserved(data.key)) {
          throw new Error(`The key "${data.key}" is reserved and cannot be used`);
        }
        const existing = await firestoreCustomFieldsApi.getByKey(data.key);
        if (existing && existing.id !== id) {
          throw new Error(`A custom field with the key "${data.key}" already exists`);
        }
      }

      const updateData: Record<string, any> = {
        ...stripUndefined(data),
        updatedAt: now,
      };

      await updateDoc(docRef, updateData);
      invalidateContactSchema(); // refresh the cached contact schema

      const updated = await getDoc(docRef);
      return docToField(updated);
    } catch (error) {
      console.error("Error updating custom field:", error);
      throw error;
    }
  },

  /**
   * Delete a custom field definition (soft delete - sets isActive to false)
   */
  softDelete: async (id: string): Promise<boolean> => {
    try {
      await firestoreCustomFieldsApi.update(id, { isActive: false });
      return true;
    } catch (error) {
      console.error("Failed to soft delete custom field:", error);
      return false;
    }
  },

  /**
   * Permanently delete a custom field definition
   * Warning: This does not remove data from existing leads
   */
  hardDelete: async (id: string): Promise<boolean> => {
    if (!db) {
      console.error("Firestore not initialized");
      return false;
    }

    try {
      await deleteDoc(doc(db, SETTINGS_COLLECTION, CUSTOM_FIELDS_DOC, FIELDS_SUBCOLLECTION, id));
      invalidateContactSchema(); // refresh the cached contact schema
      return true;
    } catch (error) {
      console.error("Failed to delete custom field:", error);
      return false;
    }
  },

  /**
   * Reorder custom fields
   */
  reorder: async (fieldIds: string[]): Promise<boolean> => {
    if (!db) {
      console.error("Firestore not initialized");
      return false;
    }

    try {
      const now = Timestamp.now();

      // Update each field's order
      for (let i = 0; i < fieldIds.length; i++) {
        const docRef = doc(db, SETTINGS_COLLECTION, CUSTOM_FIELDS_DOC, FIELDS_SUBCOLLECTION, fieldIds[i]);
        await updateDoc(docRef, {
          order: i,
          updatedAt: now,
        });
      }

      invalidateContactSchema(); // refresh the cached contact schema
      return true;
    } catch (error) {
      console.error("Error reordering custom fields:", error);
      return false;
    }
  },

  /**
   * Get required custom fields
   */
  getRequired: async (): Promise<CustomFieldDefinition[]> => {
    const fields = await firestoreCustomFieldsApi.listActive();
    return fields.filter(f => f.required);
  },

  /**
   * Validate that all required custom fields have values
   */
  validateRequiredFields: async (customFieldValues: Record<string, any>): Promise<{ valid: boolean; errors: string[] }> => {
    const requiredFields = await firestoreCustomFieldsApi.getRequired();
    const errors: string[] = [];

    for (const field of requiredFields) {
      const value = customFieldValues[field.key];
      if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
        errors.push(`${field.name} is required`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  },

  /**
   * Get count of leads using a specific custom field
   * This is for warning before deletion
   */
  getUsageCount: async (fieldKey: string): Promise<number> => {
    // This would require querying all leads and checking customFields
    // For now, return -1 to indicate unknown (would need to implement)
    return -1;
  },

  /**
   * Check if dropdown options are unique
   */
  validateDropdownOptions: (options: string[]): { valid: boolean; error?: string } => {
    const uniqueOptions = new Set(options.map(o => o.toLowerCase().trim()));
    if (uniqueOptions.size !== options.length) {
      return { valid: false, error: 'Dropdown options must be unique' };
    }
    if (options.some(o => o.trim() === '')) {
      return { valid: false, error: 'Dropdown options cannot be empty' };
    }
    return { valid: true };
  },
};

export default firestoreCustomFieldsApi;
