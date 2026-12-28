/**
 * Firestore service for Workshops
 * Collection: 'workshops' (shared, not staging-separated)
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  orderBy,
  addDoc,
  updateDoc,
  deleteDoc,
  Timestamp,
  where,
  runTransaction,
  increment,
} from 'firebase/firestore';
import { db } from './firebase';
import { getAttributionSnapshot } from '@/services/attributionSnapshot';
import { getMetaMatchFields } from '@/services/analytics/metaMatch';
import { isStagingMode } from '@/services/collectionNames';
import type { Workshop, WorkshopInstructor, WorkshopRegistration, CreateWorkshopData, UpdateWorkshopData } from '@/types/workshop';
import { parseFirestoreDate } from '@/utils/workshopStatus';
import type { WorkshopSection } from '@/types/workshopSection';
import {
  normalizeWorkshopSections,
  withoutSignedBy,
  WORKSHOP_SECTION_LIMITS,
  WORKSHOP_SECTIONS_MAX_BYTES,
} from '@/types/workshopSection';

const WORKSHOPS_COLLECTION = 'workshops';

const getWorkshopsRef = () => {
  if (!db) {
    console.warn('Firestore not initialized - workshops will not be available');
    return null;
  }
  return collection(db, WORKSHOPS_COLLECTION);
};

/** Read a host sub-object, or undefined when there is no named host. */
const readInstructor = (raw: unknown): WorkshopInstructor | undefined => {
  const src = (raw as Record<string, unknown>) || {};
  const name = (src.name as string) || '';
  // Gate on name: legacy docs store `coInstructor: null`, and a half-filled
  // object must not render an empty host row.
  if (!name.trim()) return undefined;
  return {
    name,
    title: (src.title as string) || undefined,
    avatarUrl: (src.avatarUrl as string) || undefined,
    bio: (src.bio as string) || undefined,
  };
};

/** Strip undefined -> null; Firestore rejects undefined. Returns null when there is no host. */
const writeInstructor = (host?: WorkshopInstructor): Record<string, unknown> | null => {
  if (!host || !host.name?.trim()) return null;
  return {
    name: host.name.trim(),
    title: host.title || null,
    avatarUrl: host.avatarUrl || null,
    bio: host.bio || null,
  };
};

/**
 * Firestore rejects `undefined` at any depth. Several services keep a local copy of
 * this (services/firestorePrograms.ts:28-44 among them); copied rather than imported
 * because the programs one is module-private and program files are out of scope for
 * this change.
 */
const removeUndefined = (value: unknown): unknown => {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(removeUndefined);
  if (typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>)) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) cleaned[key] = removeUndefined(v);
    }
    return cleaned;
  }
  return value;
};

/**
 * Prepare `sections` for a write: strip undefined, and renumber `order` to the array
 * index. Renumbering on every write makes a duplicate or gapped order physically
 * impossible in the stored data, regardless of what the admin UI does.
 *
 * Throws when the array would push the document toward Firestore's 1 MB ceiling, so
 * the admin sees a clear message instead of a raw Firestore write failure. Sections
 * live inside the workshop document, and the mobile app downloads the whole
 * collection, so this ceiling protects both.
 */
const sanitizeSectionsForWrite = (
  sections: WorkshopSection[]
): Record<string, unknown>[] => {
  // Per-section cap for uploaded HTML, checked BEFORE the whole-array cap so the
  // message names the actual problem. The editor deliberately no longer truncates on
  // paste — a maxLength once silently discarded 28% of a real upload — so this is the
  // enforcement point.
  const encoder = new TextEncoder();
  sections.forEach((section, i) => {
    if (section.type !== 'custom') return;
    const bytes = encoder.encode(section.html ?? '').length;
    if (bytes > WORKSHOP_SECTION_LIMITS.customHtml) {
      throw new Error(
        `The Custom HTML in section ${i + 1} is ${Math.round(bytes / 1024)} KB, over the ` +
          `${Math.round(WORKSHOP_SECTION_LIMITS.customHtml / 1024)} KB limit. Nothing was saved. ` +
          'Shorten it — pasted images are the usual cause; use image URLs instead.'
      );
    }
  });

  // The spread keeps every field of a section, including the `signature` of a custom
  // section: the mobile app shows pasted HTML only when that signature is stored with it.
  // One thing is dropped from a signature: who signed (see withoutSignedBy).
  const prepared = sections.map(
    (section, i) => removeUndefined({ ...withoutSignedBy(section), order: i }) as Record<string, unknown>
  );
  const bytes = JSON.stringify(prepared).length;
  if (bytes > WORKSHOP_SECTIONS_MAX_BYTES) {
    throw new Error(
      `This page's content is too large to save (${Math.round(bytes / 1024)} KB of a ` +
        `${Math.round(WORKSHOP_SECTIONS_MAX_BYTES / 1024)} KB limit). ` +
        'Shorten or remove a section and try again.'
    );
  }
  return prepared;
};

/** Convert a Firestore document snapshot to a Workshop object. */
export const docToWorkshop = (docSnap: { id: string; data: () => Record<string, unknown> }): Workshop => {
  const data = docSnap.data();
  const instructor = (data.instructor as Record<string, unknown>) || {};
  const emailConfig = (data.emailConfig as Record<string, unknown>) || undefined;

  return {
    id: docSnap.id,
    title: (data.title as string) || '',
    shortDescription: (data.shortDescription as string) || '',
    description: (data.description as string) || '',
    thumbnailUrl: (data.thumbnailUrl as string) || undefined,
    scheduledDate: parseFirestoreDate(data.scheduledDate),
    durationMinutes: (data.durationMinutes as number) || 60,
    instructor: {
      name: (instructor.name as string) || '',
      title: (instructor.title as string) || undefined,
      avatarUrl: (instructor.avatarUrl as string) || undefined,
      bio: (instructor.bio as string) || undefined,
    },
    coInstructor: readInstructor(data.coInstructor),
    tags: Array.isArray(data.tags) ? data.tags : [],
    registrationUrl: (data.registrationUrl as string) || undefined,
    meetingLink: (data.meetingLink as string) || undefined,
    videoUrl: (data.videoUrl as string) || undefined,
    registeredCount: (data.registeredCount as number) || 0,
    maxCapacity: (data.maxCapacity as number) || undefined,
    statusOverride: (data.statusOverride as Workshop['statusOverride']) || undefined,
    isPublished: data.isPublished !== false,
    emailConfig: emailConfig ? {
      confirmationSubject: (emailConfig.confirmationSubject as string) || undefined,
      confirmationBody: (emailConfig.confirmationBody as string) || undefined,
      reminderEnabled: (emailConfig.reminderEnabled as boolean) || false,
      reminderSubject: (emailConfig.reminderSubject as string) || undefined,
      reminderBody: (emailConfig.reminderBody as string) || undefined,
      postWorkshopEnabled: (emailConfig.postWorkshopEnabled as boolean) || false,
      postWorkshopSubject: (emailConfig.postWorkshopSubject as string) || undefined,
      postWorkshopBody: (emailConfig.postWorkshopBody as string) || undefined,
    } : undefined,
    heroBadge: (data.heroBadge as string) || undefined,
    formatLabel: (data.formatLabel as string) || undefined,
    language: data.language === 'es' ? 'es' : (data.language === 'en' ? 'en' : undefined),
    // Defensive, not a raw cast. Programs do `data.sections as ProgramSection[]`
    // (firestorePrograms.ts:82) with no validation, so malformed data renders as
    // null with no signal. This drops unrenderable entries, repairs id/order/
    // isVisible, and preserves unknown types so an older bundle cannot delete a
    // section authored on a newer one.
    sections: normalizeWorkshopSections(data.sections),
    createdAt: parseFirestoreDate(data.createdAt),
    updatedAt: parseFirestoreDate(data.updatedAt),
  };
};

/** Convert a Firestore doc to WorkshopRegistration. */
const docToRegistration = (docSnap: { id: string; data: () => Record<string, unknown> }): WorkshopRegistration => {
  const data = docSnap.data();

  // App registrations store a single `name` field; website stores firstName + lastName.
  // Parse the combined name as fallback when firstName is missing.
  let firstName = (data.firstName as string) || '';
  let lastName = (data.lastName as string) || '';
  if (!firstName && data.name) {
    const parts = String(data.name).trim().split(/\s+/);
    firstName = parts[0] || '';
    lastName = parts.slice(1).join(' ');
  }

  return {
    id: docSnap.id,
    workshopId: (data.workshopId as string) || '',
    workshopTitle: (data.workshopTitle as string) || '',
    firstName,
    lastName,
    email: (data.email as string) || '',
    phone: (data.phone as string) || undefined,
    whatsappOptIn: (data.whatsappOptIn as boolean) || false,
    hearAboutUs: (data.hearAboutUs as string) || undefined,
    leadId: (data.leadId as string) || undefined,
    timezone: (data.timezone as string) || undefined,
    status: (data.status as WorkshopRegistration['status']) || 'registered',
    registeredAt: parseFirestoreDate(data.registeredAt),
    attribution: data.attribution,
    env: data.env,
  };
};

export const firestoreWorkshopsApi = {
  /** Fetch all published workshops ordered by scheduledDate desc. */
  list: async (): Promise<Workshop[]> => {
    try {
      const ref = getWorkshopsRef();
      if (!ref) return [];

      const q = query(ref, orderBy('scheduledDate', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs
        .map(docToWorkshop)
        .filter(w => w.isPublished);
    } catch (error: unknown) {
      console.error('Error fetching workshops:', error);
      return [];
    }
  },

  /** Fetch all workshops (including unpublished) for admin. */
  listAll: async (): Promise<Workshop[]> => {
    try {
      const ref = getWorkshopsRef();
      if (!ref) return [];

      const q = query(ref, orderBy('scheduledDate', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToWorkshop);
    } catch (error: unknown) {
      console.error('Error fetching all workshops:', error);
      return [];
    }
  },

  /** Fetch a single workshop by ID. */
  get: async (id: string): Promise<Workshop | null> => {
    try {
      if (!db) throw new Error('Firestore not initialized');
      const docRef = doc(db, WORKSHOPS_COLLECTION, id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToWorkshop(snapshot as unknown as { id: string; data: () => Record<string, unknown> });
    } catch (error: unknown) {
      console.error('Error fetching workshop:', error);
      return null;
    }
  },

  /** Create a new workshop. */
  create: async (data: CreateWorkshopData): Promise<Workshop> => {
    if (!db) throw new Error('Firestore not initialized');
    const ref = collection(db, WORKSHOPS_COLLECTION);
    const now = Timestamp.now();

    const docData = {
      title: data.title,
      shortDescription: data.shortDescription,
      description: data.description,
      thumbnailUrl: data.thumbnailUrl || null,
      scheduledDate: Timestamp.fromDate(data.scheduledDate instanceof Date ? data.scheduledDate : new Date(data.scheduledDate)),
      durationMinutes: data.durationMinutes,
      instructor: {
        name: data.instructor.name,
        title: data.instructor.title || null,
        avatarUrl: data.instructor.avatarUrl || null,
        bio: data.instructor.bio || null,
      },
      coInstructor: writeInstructor(data.coInstructor),
      tags: data.tags || [],
      registrationUrl: data.registrationUrl || null,
      meetingLink: data.meetingLink || null,
      videoUrl: data.videoUrl || null,
      registeredCount: 0,
      maxCapacity: data.maxCapacity || null,
      statusOverride: data.statusOverride || null,
      isPublished: data.isPublished,
      emailConfig: data.emailConfig ? {
        confirmationSubject: data.emailConfig.confirmationSubject || null,
        confirmationBody: data.emailConfig.confirmationBody || null,
        reminderEnabled: data.emailConfig.reminderEnabled ?? false,
        reminderSubject: data.emailConfig.reminderSubject || null,
        reminderBody: data.emailConfig.reminderBody || null,
        postWorkshopEnabled: data.emailConfig.postWorkshopEnabled ?? false,
        postWorkshopSubject: data.emailConfig.postWorkshopSubject || null,
        postWorkshopBody: data.emailConfig.postWorkshopBody || null,
      } : null,
      heroBadge: data.heroBadge || null,
      formatLabel: data.formatLabel || null,
      language: data.language || null,
      sections: data.sections ? sanitizeSectionsForWrite(data.sections) : null,
      createdAt: now,
      updatedAt: now,
    };

    const docRef = await addDoc(ref, docData);
    return { ...data, id: docRef.id, registeredCount: 0, createdAt: now.toDate(), updatedAt: now.toDate() };
  },

  /** Update an existing workshop. */
  update: async (id: string, data: UpdateWorkshopData): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    const docRef = doc(db, WORKSHOPS_COLLECTION, id);

    const updateData: Record<string, unknown> = { updatedAt: Timestamp.now() };

    // Copy defined scalar fields, converting undefined to null for Firestore
    const scalarFields = [
      'title', 'shortDescription', 'description', 'thumbnailUrl',
      'durationMinutes', 'tags', 'registrationUrl', 'meetingLink',
      'videoUrl', 'maxCapacity', 'statusOverride', 'isPublished',
      'heroBadge', 'formatLabel', 'language',
    ] as const;
    for (const key of scalarFields) {
      if (key in data) {
        updateData[key] = (data as Record<string, unknown>)[key] ?? null;
      }
    }

    // Convert Date to Timestamp if present
    if (data.scheduledDate) {
      updateData.scheduledDate = Timestamp.fromDate(
        data.scheduledDate instanceof Date ? data.scheduledDate : new Date(data.scheduledDate as unknown as string)
      );
    }

    // Sanitize instructor: convert undefined values to null
    if (data.instructor) {
      updateData.instructor = {
        name: data.instructor.name,
        title: data.instructor.title || null,
        avatarUrl: data.instructor.avatarUrl || null,
        bio: data.instructor.bio || null,
      };
    }

    // Key on `in`, not truthiness: handleSave always sends the full object, so
    // removing the second host must write null rather than skip the field.
    if ('coInstructor' in data) {
      updateData.coInstructor = writeInstructor(data.coInstructor);
    }

    // Same `in` gate as coInstructor above, for the same reason: the editor always
    // sends the full array, so deleting the last section must write [] rather than
    // skip the key. Deliberately NOT in the scalarFields loop above — that loop
    // assigns the raw value, and any nested undefined (an empty optional `intro`,
    // say) would throw `Unsupported field value: undefined (found in field
    // sections.0.intro)`.
    if ('sections' in data) {
      updateData.sections = data.sections
        ? sanitizeSectionsForWrite(data.sections)
        : null;
    }

    // Sanitize emailConfig: convert undefined values to null for Firestore
    if (data.emailConfig) {
      updateData.emailConfig = {
        confirmationSubject: data.emailConfig.confirmationSubject || null,
        confirmationBody: data.emailConfig.confirmationBody || null,
        reminderEnabled: data.emailConfig.reminderEnabled ?? false,
        reminderSubject: data.emailConfig.reminderSubject || null,
        reminderBody: data.emailConfig.reminderBody || null,
        postWorkshopEnabled: data.emailConfig.postWorkshopEnabled ?? false,
        postWorkshopSubject: data.emailConfig.postWorkshopSubject || null,
        postWorkshopBody: data.emailConfig.postWorkshopBody || null,
      };
    } else if ('emailConfig' in data) {
      // Keyed on `in`, not on the value. UpdateWorkshopData is a Partial<>, so the
      // previous `=== undefined` test meant ANY update that simply omitted
      // emailConfig nulled it — wiping every confirmation, reminder and
      // post-workshop template. Unreachable before (the sole caller sends a full
      // object, and togglePublished bypasses update()), but the section builder
      // sits right next to this. Now only an explicit clear clears it.
      updateData.emailConfig = null;
    }

    await updateDoc(docRef, updateData);
  },

  /** Delete a workshop. */
  delete: async (id: string): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    await deleteDoc(doc(db, WORKSHOPS_COLLECTION, id));
  },

  /** Toggle published status. */
  togglePublished: async (id: string, isPublished: boolean): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    await updateDoc(doc(db, WORKSHOPS_COLLECTION, id), {
      isPublished,
      updatedAt: Timestamp.now(),
    });
  },
};

// ============================================================================
// Registration Service
// ============================================================================

export const firestoreWorkshopRegistrationsApi = {
  /** Register for a workshop (atomic: capacity check + write + increment count). */
  register: async (
    workshopId: string,
    data: { firstName: string; lastName: string; email: string; phone?: string; whatsappOptIn?: boolean; hearAboutUs?: string; leadId?: string; timezone?: string; sessionId?: string }
  ): Promise<WorkshopRegistration> => {
    if (!db) throw new Error('Firestore not initialized');

    const workshopRef = doc(db, WORKSHOPS_COLLECTION, workshopId);
    const registrationsRef = collection(db, WORKSHOPS_COLLECTION, workshopId, 'registrations');

    const result = await runTransaction(db, async (transaction) => {
      const workshopSnap = await transaction.get(workshopRef);
      if (!workshopSnap.exists()) throw new Error('Workshop not found');

      const workshopData = workshopSnap.data();
      const currentCount = (workshopData.registeredCount as number) || 0;
      const maxCapacity = (workshopData.maxCapacity as number) || 0;

      if (maxCapacity > 0 && currentCount >= maxCapacity) {
        throw new Error('Workshop is full');
      }

      const now = Timestamp.now();
      const regDoc = doc(registrationsRef);

      const registration = {
        workshopId,
        workshopTitle: (workshopData.title as string) || '',
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone || null,
        whatsappOptIn: data.whatsappOptIn || false,
        hearAboutUs: data.hearAboutUs || null,
        leadId: data.leadId || null,
        timezone: data.timezone || null,
        sessionId: data.sessionId || null,
        // G1b-1: where the registrant came from (the server trigger verifies it) and which site
        // wrote it, so the trigger reads the right environment's leads and visitors.
        attribution: getAttributionSnapshot(),
        // Meta Conversions API: browser details Meta matches on (metaCapiWorkshopRegistration sends it).
        adMatch: getMetaMatchFields(),
        env: isStagingMode ? 'staging' : 'prod',
        status: 'registered' as const,
        registeredAt: now,
      };

      transaction.set(regDoc, registration);
      transaction.update(workshopRef, { registeredCount: increment(1) });

      return { ...registration, id: regDoc.id, registeredAt: now.toDate() } as WorkshopRegistration;
    });

    return result;
  },

  /** List all registrations for a workshop (admin). */
  listByWorkshop: async (workshopId: string): Promise<WorkshopRegistration[]> => {
    try {
      if (!db) return [];
      const ref = collection(db, WORKSHOPS_COLLECTION, workshopId, 'registrations');
      const q = query(ref, orderBy('registeredAt', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(d => docToRegistration(d as unknown as { id: string; data: () => Record<string, unknown> }));
    } catch (error: unknown) {
      console.error('Error fetching registrations:', error);
      return [];
    }
  },

  /** Check if an email is already registered for a workshop. */
  getByEmail: async (workshopId: string, email: string): Promise<WorkshopRegistration | null> => {
    try {
      if (!db) return null;
      const ref = collection(db, WORKSHOPS_COLLECTION, workshopId, 'registrations');
      const q = query(ref, where('email', '==', email.toLowerCase()), where('status', '==', 'registered'));
      const snapshot = await getDocs(q);
      if (snapshot.empty) return null;
      return docToRegistration(snapshot.docs[0] as unknown as { id: string; data: () => Record<string, unknown> });
    } catch (error: unknown) {
      console.error('Error checking registration:', error);
      return null;
    }
  },

  /** Update a registration document (e.g., write back leadId). */
  updateRegistration: async (workshopId: string, registrationId: string, data: Partial<WorkshopRegistration>): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    await updateDoc(doc(db, WORKSHOPS_COLLECTION, workshopId, 'registrations', registrationId), data);
  },

  /** Cancel a registration and decrement count. */
  cancel: async (workshopId: string, registrationId: string): Promise<void> => {
    if (!db) throw new Error('Firestore not initialized');
    const workshopRef = doc(db, WORKSHOPS_COLLECTION, workshopId);
    const regRef = doc(db, WORKSHOPS_COLLECTION, workshopId, 'registrations', registrationId);

    await runTransaction(db, async (transaction) => {
      const regSnap = await transaction.get(regRef);
      if (!regSnap.exists()) throw new Error('Registration not found');

      const regData = regSnap.data();
      if (regData.status === 'cancelled') return;

      transaction.update(regRef, { status: 'cancelled' });
      transaction.update(workshopRef, { registeredCount: increment(-1) });
    });
  },
};
