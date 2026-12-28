/**
 * Direct Firestore service for CRM Automations
 * Handles automations CRUD, execution runs, and queue management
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
  orderBy,
  where,
  limit as firestoreLimit,
  Timestamp,
  increment,
} from "firebase/firestore";
import { db } from "./firebase";
import type {
  CRMAutomation,
  CreateAutomationData,
  UpdateAutomationData,
  AutomationRun,
  AutomationStatus,
} from "../types/automation";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

const getAutomationsCollection = () => getRegionCollections(getActiveRegion()).automations;
const getRunsCollection = () => getRegionCollections(getActiveRegion()).automationRuns;
const getQueueCollection = () => getRegionCollections(getActiveRegion()).automationQueue;

// Get collection reference
const getAutomationsRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - automations will not be available");
    return null;
  }
  return collection(db, getAutomationsCollection());
};

const getRunsRef = () => {
  if (!db) return null;
  return collection(db, getRunsCollection());
};

// Convert Firestore doc to CRMAutomation
const docToAutomation = (docSnap: any): CRMAutomation => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    description: data.description,
    status: data.status || (data.isActive ? 'published' : 'draft'),
    trigger: data.trigger || { type: "lead-created", conditions: [] },
    actions: data.actions || [],
    version: data.version || 1,
    timesTriggered: data.timesTriggered || 0,
    lastTriggeredAt: data.lastTriggeredAt?.toDate?.()?.toISOString() || data.lastTriggeredAt,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
    createdBy: data.createdBy,
  };
};

// Convert Firestore doc to AutomationRun
const docToRun = (docSnap: any): AutomationRun => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    automationId: data.automationId || "",
    automationName: data.automationName || "",
    leadId: data.leadId || "",
    leadEmail: data.leadEmail || "",
    leadName: data.leadName || "",
    status: data.status || "running",
    currentActionIndex: data.currentActionIndex || 0,
    totalActions: data.totalActions || 0,
    actionResults: data.actionResults || [],
    startedAt: data.startedAt?.toDate?.()?.toISOString() || data.startedAt || "",
    completedAt: data.completedAt?.toDate?.()?.toISOString() || data.completedAt,
    error: data.error,
    triggeredBy: data.triggeredBy || "",
  };
};

export const firestoreCRMAutomationsApi = {
  // ─── Automations CRUD ───

  create: async (data: CreateAutomationData): Promise<CRMAutomation> => {
    const automationsRef = getAutomationsRef();
    if (!automationsRef) {
      throw new Error("Firestore not initialized - cannot create automation");
    }

    const now = Timestamp.now();
    const actionsWithIds = data.actions.map((action, index) => ({
      ...action,
      id: action.id || `action_${index}_${Date.now()}`,
    }));

    const newAutomation = {
      ...data,
      actions: actionsWithIds,
      timesTriggered: 0,
      createdAt: now,
      updatedAt: now,
    };

    const docRef = await addDoc(automationsRef, newAutomation);
    const docSnap = await getDoc(docRef);
    return docToAutomation(docSnap);
  },

  list: async (): Promise<CRMAutomation[]> => {
    try {
      const automationsRef = getAutomationsRef();
      if (!automationsRef) return [];

      const q = query(automationsRef, orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToAutomation);
    } catch (error) {
      console.error("Error fetching automations:", error);
      return [];
    }
  },

  listByStatus: async (status: AutomationStatus): Promise<CRMAutomation[]> => {
    try {
      const automationsRef = getAutomationsRef();
      if (!automationsRef) return [];

      const q = query(automationsRef, where("status", "==", status), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToAutomation);
    } catch (error) {
      console.error("Error fetching automations by status:", error);
      return [];
    }
  },

  get: async (id: string): Promise<CRMAutomation | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, getAutomationsCollection(), id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToAutomation(snapshot);
    } catch (error) {
      console.error("Error getting automation:", error);
      return null;
    }
  },

  update: async (id: string, data: UpdateAutomationData): Promise<CRMAutomation | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, getAutomationsCollection(), id);
      await updateDoc(docRef, {
        ...data,
        updatedAt: Timestamp.now(),
      });
      const updated = await getDoc(docRef);
      return docToAutomation(updated);
    } catch (error) {
      console.error("Error updating automation:", error);
      return null;
    }
  },

  publish: async (id: string): Promise<CRMAutomation | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, getAutomationsCollection(), id);
      const current = await getDoc(docRef);
      const currentVersion = current.data()?.version || 1;

      await updateDoc(docRef, {
        status: 'published',
        version: currentVersion + 1,
        updatedAt: Timestamp.now(),
      });
      const updated = await getDoc(docRef);
      return docToAutomation(updated);
    } catch (error) {
      console.error("Error publishing automation:", error);
      return null;
    }
  },

  pause: async (id: string): Promise<CRMAutomation | null> => {
    return firestoreCRMAutomationsApi.update(id, { status: 'paused' });
  },

  unpause: async (id: string): Promise<CRMAutomation | null> => {
    return firestoreCRMAutomationsApi.update(id, { status: 'published' });
  },

  delete: async (id: string): Promise<boolean> => {
    if (!db) return false;
    try {
      await deleteDoc(doc(db, getAutomationsCollection(), id));
      return true;
    } catch (error) {
      console.error("Failed to delete automation:", error);
      return false;
    }
  },

  // ─── Runs ───

  listRuns: async (automationId?: string, limitCount = 50): Promise<AutomationRun[]> => {
    const runsRef = getRunsRef();
    if (!runsRef) return [];

    try {
      let q;
      if (automationId) {
        q = query(runsRef, where("automationId", "==", automationId), orderBy("startedAt", "desc"), firestoreLimit(limitCount));
      } else {
        q = query(runsRef, orderBy("startedAt", "desc"), firestoreLimit(limitCount));
      }
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToRun);
    } catch (error) {
      console.error("Error fetching runs:", error);
      return [];
    }
  },

  getRun: async (runId: string): Promise<AutomationRun | null> => {
    if (!db) return null;
    try {
      const docRef = doc(db, getRunsCollection(), runId);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToRun(snapshot);
    } catch (error) {
      console.error("Error getting run:", error);
      return null;
    }
  },

  cancelRun: async (runId: string): Promise<boolean> => {
    if (!db) return false;
    try {
      const docRef = doc(db, getRunsCollection(), runId);
      await updateDoc(docRef, {
        status: 'cancelled',
        completedAt: new Date().toISOString(),
      });
      return true;
    } catch (error) {
      console.error("Error cancelling run:", error);
      return false;
    }
  },

  // ─── Stats ───

  getStats: async (): Promise<{
    total: number;
    published: number;
    draft: number;
    paused: number;
    totalRuns: number;
    runsThisWeek: number;
    activeRuns: number;
  }> => {
    try {
      const automations = await firestoreCRMAutomationsApi.list();
      const runsRef = getRunsRef();

      let runsThisWeek = 0;
      let activeRuns = 0;

      if (runsRef) {
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        try {
          const recentRunsQ = query(runsRef, orderBy("startedAt", "desc"), firestoreLimit(200));
          const snapshot = await getDocs(recentRunsQ);
          const runs = snapshot.docs.map(docToRun);
          runsThisWeek = runs.filter(r => new Date(r.startedAt) >= weekAgo).length;
          activeRuns = runs.filter(r => r.status === 'running' || r.status === 'waiting').length;
        } catch (e) {
          // Collection may not exist yet
        }
      }

      return {
        total: automations.length,
        published: automations.filter(a => a.status === 'published').length,
        draft: automations.filter(a => a.status === 'draft').length,
        paused: automations.filter(a => a.status === 'paused').length,
        totalRuns: automations.reduce((sum, a) => sum + a.timesTriggered, 0),
        runsThisWeek,
        activeRuns,
      };
    } catch (error) {
      console.error("Error getting automation stats:", error);
      return { total: 0, published: 0, draft: 0, paused: 0, totalRuns: 0, runsThisWeek: 0, activeRuns: 0 };
    }
  },
};

export default firestoreCRMAutomationsApi;
