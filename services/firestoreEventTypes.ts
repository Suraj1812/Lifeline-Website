/**
 * Firestore service for Event Types
 * CRUD operations for the lifeline_event_types collection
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
} from "firebase/firestore";
import { db } from "./firebase";
import type { EventType } from "../types/scheduling";

const COLLECTION = "lifeline_event_types";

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

const getRef = () => {
  if (!db) return null;
  return collection(db, COLLECTION);
};

const docToEventType = (docSnap: any): EventType => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    profileId: data.profileId || "",
    userId: data.userId || "",
    name: data.name || "",
    slug: data.slug || "",
    description: data.description,
    duration: data.duration || 30,
    color: data.color || "#3B82F6",
    type: data.type || "one-on-one",
    groupSettings: data.groupSettings,
    roundRobinSettings: data.roundRobinSettings,
    locationType: data.locationType || "google-meet",
    locationDetails: data.locationDetails,
    availability: data.availability || {
      monday: [], tuesday: [], wednesday: [], thursday: [],
      friday: [], saturday: [], sunday: [],
    },
    dateOverrides: data.dateOverrides || [],
    bufferBefore: data.bufferBefore || 0,
    bufferAfter: data.bufferAfter || 0,
    minNotice: data.minNotice ?? 60,
    maxAdvance: data.maxAdvance ?? 60,
    slotIncrement: data.slotIncrement || 30,
    requiresPayment: data.requiresPayment || false,
    price: data.price,
    currency: data.currency,
    stripePriceId: data.stripePriceId,
    intakeFormId: data.intakeFormId,
    customQuestions: data.customQuestions || [],
    confirmationMessage: data.confirmationMessage,
    redirectUrl: data.redirectUrl,
    isActive: data.isActive ?? true,
    isHidden: data.isHidden ?? false,
    autoCreateLead: data.autoCreateLead ?? false,
    leadTags: data.leadTags,
    leadStage: data.leadStage,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
  };
};

export async function getEventTypesByProfile(profileId: string): Promise<EventType[]> {
  const ref = getRef();
  if (!ref) return [];
  const q = query(ref, where("profileId", "==", profileId), orderBy("createdAt", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map(docToEventType);
}

export async function getEventTypesByUser(userId: string): Promise<EventType[]> {
  const ref = getRef();
  if (!ref) return [];
  const q = query(ref, where("userId", "==", userId), orderBy("createdAt", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map(docToEventType);
}

export async function getActiveEventTypesByProfile(profileId: string): Promise<EventType[]> {
  const ref = getRef();
  if (!ref) return [];
  const q = query(
    ref,
    where("profileId", "==", profileId),
    where("isActive", "==", true)
  );
  const snap = await getDocs(q);
  return snap.docs.map(docToEventType).filter(e => !e.isHidden);
}

export async function getEventTypeById(id: string): Promise<EventType | null> {
  if (!db) return null;
  const docRef = doc(db, COLLECTION, id);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return docToEventType(snap);
}

export async function getEventTypeBySlug(profileId: string, slug: string): Promise<EventType | null> {
  const ref = getRef();
  if (!ref) return null;
  const q = query(ref, where("profileId", "==", profileId), where("slug", "==", slug));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return docToEventType(snap.docs[0]);
}

export async function createEventType(
  data: Omit<EventType, "id" | "createdAt" | "updatedAt">
): Promise<EventType> {
  const ref = getRef();
  if (!ref) throw new Error("Firestore not initialized");
  const now = new Date().toISOString();
  const cleaned = removeUndefined({ ...data, createdAt: now, updatedAt: now });
  const docRef = await addDoc(ref, cleaned);
  return { id: docRef.id, ...cleaned } as EventType;
}

export async function updateEventType(
  id: string,
  updates: Partial<Omit<EventType, "id" | "createdAt">>
): Promise<void> {
  if (!db) throw new Error("Firestore not initialized");
  const docRef = doc(db, COLLECTION, id);
  const cleaned = removeUndefined({ ...updates, updatedAt: new Date().toISOString() });
  await updateDoc(docRef, cleaned);
}

export async function deleteEventType(id: string): Promise<void> {
  if (!db) throw new Error("Firestore not initialized");
  const docRef = doc(db, COLLECTION, id);
  await deleteDoc(docRef);
}

export async function getActiveKyhEventTypes(): Promise<EventType[]> {
  const ref = getRef();
  if (!ref) return [];
  const q = query(ref, where("programSlug", "==", "kyh"));
  const snap = await getDocs(q);
  return snap.docs.map(docToEventType).filter(e => e.isActive && !e.isHidden);
}

export async function isSlugAvailable(profileId: string, slug: string, excludeId?: string): Promise<boolean> {
  const ref = getRef();
  if (!ref) return false;
  const q = query(ref, where("profileId", "==", profileId), where("slug", "==", slug));
  const snap = await getDocs(q);
  if (snap.empty) return true;
  if (excludeId) {
    return snap.docs.every(d => d.id === excludeId);
  }
  return false;
}
