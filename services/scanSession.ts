/**
 * Scan Session Service
 * Manages phone-to-laptop scanner connections via Firestore
 */
import {
  collection,
  doc,
  setDoc,
  onSnapshot,
  updateDoc,
  deleteDoc,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";

const SESSIONS_COLLECTION = "scan_sessions";

export interface ScanSession {
  id: string;
  createdAt: Date;
  lastActivity: Date;
  status: "waiting" | "connected" | "expired";
  scannedBarcode?: string;
  scannedAt?: Date;
}

// Generate a short, easy-to-type session code
export const generateSessionCode = (): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Removed ambiguous chars (0, O, 1, I)
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// Create a new scan session
export const createScanSession = async (): Promise<string> => {
  if (!db) throw new Error("Firestore not initialized");

  const sessionId = generateSessionCode();
  const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);

  await setDoc(sessionRef, {
    createdAt: serverTimestamp(),
    lastActivity: serverTimestamp(),
    status: "waiting",
  });

  return sessionId;
};

// Connect to a session (from mobile)
export const connectToSession = async (sessionId: string): Promise<boolean> => {
  if (!db) throw new Error("Firestore not initialized");

  const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);

  try {
    await updateDoc(sessionRef, {
      status: "connected",
      lastActivity: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.error("Failed to connect to session:", err);
    return false;
  }
};

// Send a scanned barcode to the session
export const sendScannedBarcode = async (
  sessionId: string,
  barcode: string
): Promise<void> => {
  if (!db) throw new Error("Firestore not initialized");

  const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);

  await updateDoc(sessionRef, {
    scannedBarcode: barcode,
    scannedAt: serverTimestamp(),
    lastActivity: serverTimestamp(),
  });
};

// Clear the scanned barcode (after processing)
export const clearScannedBarcode = async (sessionId: string): Promise<void> => {
  if (!db) throw new Error("Firestore not initialized");

  const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);

  await updateDoc(sessionRef, {
    scannedBarcode: null,
    scannedAt: null,
    lastActivity: serverTimestamp(),
  });
};

// Listen to session updates
export const subscribeToSession = (
  sessionId: string,
  callback: (session: ScanSession | null) => void
): (() => void) => {
  if (!db) {
    callback(null);
    return () => {};
  }

  const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);

  return onSnapshot(
    sessionRef,
    (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        callback({
          id: doc.id,
          createdAt: data.createdAt?.toDate() || new Date(),
          lastActivity: data.lastActivity?.toDate() || new Date(),
          status: data.status || "waiting",
          scannedBarcode: data.scannedBarcode,
          scannedAt: data.scannedAt?.toDate(),
        });
      } else {
        callback(null);
      }
    },
    (error) => {
      console.error("Session subscription error:", error);
      callback(null);
    }
  );
};

// Delete a session
export const deleteScanSession = async (sessionId: string): Promise<void> => {
  if (!db) return;

  const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);
  await deleteDoc(sessionRef);
};

// Update session activity (heartbeat)
export const updateSessionActivity = async (sessionId: string): Promise<void> => {
  if (!db) return;

  const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);
  await updateDoc(sessionRef, {
    lastActivity: serverTimestamp(),
  });
};
