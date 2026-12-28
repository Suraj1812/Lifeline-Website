/**
 * Firestore service for the callback-availability settings (admin side).
 * Reads/writes the single shared doc `lifeline_ops/callback_settings`.
 *
 * The landing page does NOT use this — it fetches the same config via the public
 * GET /api/landing/callback-config endpoint. This service is for the admin editor.
 */
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import {
  type CallbackSettings,
  CALLBACK_SETTINGS_COLLECTION,
  CALLBACK_SETTINGS_DOC_ID,
  normalizeCallbackSettings,
} from "../types/callbackSettings";

/** Load the settings, merged onto defaults (never returns null). */
export async function getCallbackSettings(): Promise<CallbackSettings> {
  if (!db) return normalizeCallbackSettings(null);
  const ref = doc(db, CALLBACK_SETTINGS_COLLECTION, CALLBACK_SETTINGS_DOC_ID);
  const snap = await getDoc(ref);
  return normalizeCallbackSettings(snap.exists() ? (snap.data() as Partial<CallbackSettings>) : null);
}

/** Persist the full settings object (admin save). Merges so unrelated fields survive. */
export async function saveCallbackSettings(settings: CallbackSettings): Promise<void> {
  if (!db) throw new Error("Firestore not initialized");
  const ref = doc(db, CALLBACK_SETTINGS_COLLECTION, CALLBACK_SETTINGS_DOC_ID);
  await setDoc(
    ref,
    { ...settings, updatedAt: new Date().toISOString() },
    { merge: true },
  );
}
