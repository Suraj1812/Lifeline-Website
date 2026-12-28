/**
 * Firestore service for Scheduling Profiles
 * CRUD operations for the lifeline_scheduling_profiles collection
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  query,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import type { SchedulingProfile } from "../types/scheduling";

const COLLECTION = "lifeline_scheduling_profiles";

const getRef = () => {
  if (!db) return null;
  return collection(db, COLLECTION);
};

const docToProfile = (docSnap: any): SchedulingProfile => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    userId: data.userId || "",
    username: data.username || "",
    displayName: data.displayName || "",
    email: data.email || "",
    bio: data.bio,
    avatarUrl: data.avatarUrl,
    timezone: data.timezone || "America/Chicago",
    googleCalendar: data.googleCalendar,
    branding: data.branding,
    bookingPageEnabled: data.bookingPageEnabled ?? true,
    welcomeMessage: data.welcomeMessage,
    associateDocId: data.associateDocId,
    associateAuthUid: data.associateAuthUid,
    profileType: data.profileType,
    specializations: data.specializations,
    country: data.country,
    blockedDays: Array.isArray(data.blockedDays) ? data.blockedDays : undefined,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
  };
};

export async function getProfileByUserId(userId: string): Promise<SchedulingProfile | null> {
  const ref = getRef();
  if (!ref) return null;
  const q = query(ref, where("userId", "==", userId));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return docToProfile(snap.docs[0]);
}

export async function getProfileByUsername(username: string): Promise<SchedulingProfile | null> {
  const ref = getRef();
  if (!ref) return null;
  const q = query(ref, where("username", "==", username));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return docToProfile(snap.docs[0]);
}

export async function createOrUpdateProfile(
  userId: string,
  data: Partial<Omit<SchedulingProfile, "id" | "createdAt" | "updatedAt">>
): Promise<SchedulingProfile> {
  const ref = getRef();
  if (!ref) throw new Error("Firestore not initialized");

  const existing = await getProfileByUserId(userId);
  const now = new Date().toISOString();

  if (existing) {
    const docRef = doc(db!, COLLECTION, existing.id);
    const updates = { ...data, updatedAt: now };
    await updateDoc(docRef, updates);
    return { ...existing, ...updates } as SchedulingProfile;
  }

  const docRef = doc(ref);
  const newProfile: any = {
    userId,
    ...data,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(docRef, newProfile);
  return { id: docRef.id, ...newProfile } as SchedulingProfile;
}

/** Replaces a profile's blocked-day ranges (Care Partner unavailable days). */
export async function updateProfileBlockedDays(
  profileId: string,
  blockedDays: Array<{ from: string; to: string; note?: string }>
): Promise<void> {
  if (!db) throw new Error("Firestore not initialized");
  await updateDoc(doc(db, COLLECTION, profileId), { blockedDays, updatedAt: new Date().toISOString() });
}

export async function isUsernameAvailable(username: string, excludeUserId?: string): Promise<boolean> {
  const ref = getRef();
  if (!ref) return false;
  const q = query(ref, where("username", "==", username));
  const snap = await getDocs(q);
  if (snap.empty) return true;
  if (excludeUserId) {
    return snap.docs.every(d => d.data().userId === excludeUserId);
  }
  return false;
}

export async function getCarePartnerProfiles(): Promise<SchedulingProfile[]> {
  const ref = getRef();
  if (!ref) {
    console.warn("[getCarePartnerProfiles] Firestore ref is null — db not initialized");
    return [];
  }
  try {
    // Try filtered query first
    const q = query(ref, where("profileType", "==", "care_partner"));
    const snap = await getDocs(q);
    console.log(`[getCarePartnerProfiles] Found ${snap.docs.length} care partner profiles`);
    if (snap.docs.length > 0) {
      return snap.docs.map(docToProfile);
    }
    // Fallback: get ALL profiles and filter client-side
    // (handles case where profileType index isn't available)
    console.log("[getCarePartnerProfiles] Trying fallback — fetching all profiles");
    const allSnap = await getDocs(ref);
    const all = allSnap.docs.map(docToProfile);
    const filtered = all.filter(p => p.profileType === "care_partner");
    console.log(`[getCarePartnerProfiles] Fallback found ${filtered.length} care partner profiles out of ${all.length} total`);
    return filtered;
  } catch (err) {
    console.error("[getCarePartnerProfiles] Query error:", err);
    return [];
  }
}

export async function getProfileById(profileId: string): Promise<SchedulingProfile | null> {
  if (!db) return null;
  const docRef = doc(db, COLLECTION, profileId);
  const snap = await getDoc(docRef);
  return snap.exists() ? docToProfile(snap) : null;
}

/**
 * The username whose booking page really holds this camp, when it is not the profile the visitor opened.
 * A care partner can have two booking profiles (the dashboard's setup form once made a second one), and a camp
 * can sit under either, so a link already sent to guests must still reach the camp. Returns null when the
 * opened profile is the right one or the camp is nowhere else.
 */
export async function findCarePartnerEventUsername(
  profile: Pick<SchedulingProfile, "id" | "username" | "associateAuthUid" | "mergedIntoUsername">,
  eventSlug: string
): Promise<string | null> {
  if (profile.mergedIntoUsername && profile.mergedIntoUsername !== profile.username) {
    return profile.mergedIntoUsername;
  }
  if (!db || !profile.associateAuthUid) return null;
  const eventsSnap = await getDocs(
    query(
      collection(db, "lifeline_event_types"),
      where("associateAuthUid", "==", profile.associateAuthUid),
      where("slug", "==", eventSlug),
      where("isActive", "==", true),
      where("isHidden", "==", false)
    )
  );
  const homeProfileId = eventsSnap.docs
    .map((d) => d.data().profileId)
    .find((id): id is string => typeof id === "string" && id !== "" && id !== profile.id);
  if (!homeProfileId) return null;
  const homeSnap = await getDoc(doc(db, COLLECTION, homeProfileId));
  const home = homeSnap.data();
  if (!home || home.profileType !== "care_partner" || typeof home.username !== "string" || !home.username) {
    return null;
  }
  return home.username !== profile.username ? home.username : null;
}

export async function createCarePartnerProfile(
  data: Omit<SchedulingProfile, "id" | "createdAt" | "updatedAt">
): Promise<SchedulingProfile> {
  const ref = getRef();
  if (!ref) throw new Error("Firestore not initialized");
  const now = new Date().toISOString();
  const docRef = doc(ref);
  const newProfile: any = {
    ...data,
    profileType: "care_partner",
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(docRef, newProfile);
  return { id: docRef.id, ...newProfile } as SchedulingProfile;
}
