/**
 * Firestore service for Associates (care partners)
 * Reads from the shared mp_collection associates subcollection
 */
import { collection, doc, getDocs, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

const MP_DEFAULT_ID = "WpYiZ80n5gdUiz47dfKM";

export interface Associate {
  id: string;
  displayName: string;
  email?: string;
  country?: string;
  authUid?: string;
  schedulingProfileId?: string;
}

export async function getAssociates(): Promise<Associate[]> {
  const ref = collection(db, "mp_collection", MP_DEFAULT_ID, "associates");
  const snapshot = await getDocs(ref);
  return snapshot.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        displayName: data.displayName || data.name || d.id,
        email: data.verificationModel?.emailId || data.email || '',
        country: data.country || '',
        authUid: data.authUid || '',
        schedulingProfileId: data.schedulingProfileId || '',
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export async function searchAssociatesByName(searchTerm: string): Promise<Associate[]> {
  // Firestore doesn't support text search, so we fetch all and filter client-side
  const all = await getAssociates();
  const q = searchTerm.toLowerCase();
  return all.filter((a) => a.displayName.toLowerCase().includes(q));
}

export async function updateAssociateDoc(
  associateDocId: string,
  updates: Record<string, any>
): Promise<void> {
  if (!db) throw new Error("Firestore not initialized");
  const docRef = doc(db, "mp_collection", MP_DEFAULT_ID, "associates", associateDocId);
  await updateDoc(docRef, updates);
}
