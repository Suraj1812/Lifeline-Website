/**
 * Direct Firestore service for Lead Activities
 * This bypasses the API and talks directly to Firestore
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  limit,
} from "firebase/firestore";
import { db } from "./firebase";
import type { LeadActivity, CreateLeadActivityData } from "../types/lead";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

const getActivitiesCollection = () => getRegionCollections(getActiveRegion()).leadActivities;

// Get collection reference
const getActivitiesRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - activities will not be available");
    return null;
  }
  return collection(db, getActivitiesCollection());
};

// Convert Firestore doc to LeadActivity
const docToActivity = (docSnap: any): LeadActivity => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    leadId: data.leadId || "",
    type: data.type || "note",
    title: data.title || "",
    description: data.description,
    fromStage: data.fromStage,
    toStage: data.toStage,
    emailSubject: data.emailSubject,
    emailBody: data.emailBody,
    smsBody: data.smsBody,
    callDuration: data.callDuration,
    callOutcome: data.callOutcome,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    createdBy: data.createdBy || "",
    createdByName: data.createdByName || "System",
  };
};

export const firestoreLeadActivitiesApi = {
  // Create new activity
  create: async (activityData: CreateLeadActivityData): Promise<LeadActivity> => {
    const activitiesRef = getActivitiesRef();
    if (!activitiesRef) {
      throw new Error("Firestore not initialized - cannot create activity");
    }

    const now = Timestamp.now();

    const newActivity = {
      ...activityData,
      createdAt: now,
    };

    const docRef = await addDoc(activitiesRef, newActivity);
    const docSnap = await getDoc(docRef);
    return docToActivity(docSnap);
  },

  // List activities for a lead
  listForLead: async (leadId: string, limitCount?: number): Promise<LeadActivity[]> => {
    try {
      const activitiesRef = getActivitiesRef();
      if (!activitiesRef) {
        return [];
      }

      let q = query(
        activitiesRef,
        where("leadId", "==", leadId),
        orderBy("createdAt", "desc")
      );

      if (limitCount) {
        q = query(q, limit(limitCount));
      }

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToActivity);
    } catch (error) {
      console.error("Error fetching activities:", error);
      return [];
    }
  },

  // Get single activity
  get: async (id: string): Promise<LeadActivity | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, getActivitiesCollection(), id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        return null;
      }
      return docToActivity(snapshot);
    } catch (error) {
      console.error("Error getting activity:", error);
      return null;
    }
  },

  // Delete activity
  delete: async (id: string): Promise<boolean> => {
    if (!db) {
      console.error("Firestore not initialized");
      return false;
    }

    try {
      await deleteDoc(doc(db, getActivitiesCollection(), id));
      return true;
    } catch (error) {
      console.error("Failed to delete activity:", error);
      return false;
    }
  },

  // Delete all activities for a lead (when deleting lead)
  deleteForLead: async (leadId: string): Promise<number> => {
    try {
      const activities = await firestoreLeadActivitiesApi.listForLead(leadId);
      let deleted = 0;
      for (const activity of activities) {
        const success = await firestoreLeadActivitiesApi.delete(activity.id);
        if (success) deleted++;
      }
      return deleted;
    } catch (error) {
      console.error("Error deleting activities for lead:", error);
      return 0;
    }
  },

  // Add note activity
  addNote: async (
    leadId: string,
    note: string,
    userId: string,
    userName: string
  ): Promise<LeadActivity> => {
    return firestoreLeadActivitiesApi.create({
      leadId,
      type: "note",
      title: "Note added",
      description: note,
      createdBy: userId,
      createdByName: userName,
    });
  },

  // Log email sent
  logEmail: async (
    leadId: string,
    subject: string,
    body: string,
    userId: string,
    userName: string
  ): Promise<LeadActivity> => {
    return firestoreLeadActivitiesApi.create({
      leadId,
      type: "email",
      title: `Email sent: ${subject}`,
      emailSubject: subject,
      emailBody: body,
      createdBy: userId,
      createdByName: userName,
    });
  },

  // Log call
  logCall: async (
    leadId: string,
    duration: number,
    outcome: string,
    notes: string,
    userId: string,
    userName: string
  ): Promise<LeadActivity> => {
    return firestoreLeadActivitiesApi.create({
      leadId,
      type: "call",
      title: `Call logged: ${outcome}`,
      description: notes,
      callDuration: duration,
      callOutcome: outcome,
      createdBy: userId,
      createdByName: userName,
    });
  },

  // Log WhatsApp message
  logWhatsApp: async (
    leadId: string,
    message: string,
    userId: string,
    userName: string
  ): Promise<LeadActivity> => {
    return firestoreLeadActivitiesApi.create({
      leadId,
      type: "whatsapp",
      title: "WhatsApp message sent",
      description: message.substring(0, 100) + (message.length > 100 ? "..." : ""),
      createdBy: userId,
      createdByName: userName,
    });
  },

  // Log SMS sent
  logSMS: async (
    leadId: string,
    message: string,
    userId: string,
    userName: string
  ): Promise<LeadActivity> => {
    return firestoreLeadActivitiesApi.create({
      leadId,
      type: "sms",
      title: "SMS sent",
      description: message.substring(0, 100) + (message.length > 100 ? "..." : ""),
      smsBody: message,
      createdBy: userId,
      createdByName: userName,
    });
  },

  // Log system event
  logSystemEvent: async (
    leadId: string,
    title: string,
    description?: string
  ): Promise<LeadActivity> => {
    return firestoreLeadActivitiesApi.create({
      leadId,
      type: "system",
      title,
      description,
      createdBy: "system",
      createdByName: "System",
    });
  },

  // Get recent activities across all leads
  getRecent: async (count: number = 10): Promise<LeadActivity[]> => {
    try {
      const activitiesRef = getActivitiesRef();
      if (!activitiesRef) return [];

      const q = query(activitiesRef, orderBy("createdAt", "desc"), limit(count));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToActivity);
    } catch (error) {
      console.error("Error getting recent activities:", error);
      return [];
    }
  },

  // Get activity count for lead
  getCountForLead: async (leadId: string): Promise<number> => {
    try {
      const activities = await firestoreLeadActivitiesApi.listForLead(leadId);
      return activities.length;
    } catch (error) {
      console.error("Error getting activity count:", error);
      return 0;
    }
  },
};

export default firestoreLeadActivitiesApi;
