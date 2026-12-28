/**
 * Firestore service for Program Schedules
 * Handles CRUD operations for program schedules and registrations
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
  Timestamp,
  increment,
} from "firebase/firestore";
import { db } from "./firebase";
import {
  ProgramSchedule,
  ProgramRegistration,
  ProgramScheduleFormData,
  ProgramScheduleFilters,
} from "../types/programSchedule";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

const getSchedulesCollection = () => getRegionCollections(getActiveRegion()).programSchedules;
const REGISTRATIONS_COLLECTION = "lifeline_program_registrations";

// Check if Firestore is available
const isFirestoreAvailable = (): boolean => {
  return db !== null;
};

// Get collection references
const getSchedulesRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - schedules will not be available");
    return null;
  }
  return collection(db, getSchedulesCollection());
};

const getRegistrationsRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - registrations will not be available");
    return null;
  }
  return collection(db, REGISTRATIONS_COLLECTION);
};

// Today's date as YYYY-MM-DD in the viewer's LOCAL timezone.
// Do not use `new Date().toISOString()` here — that yields the UTC date, which
// rolls over to tomorrow at 7pm Central / 5pm Pacific and would hide schedules
// whose enrollment cutoff is still valid for several more hours.
const getLocalToday = (): string => {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
};

// Convert Firestore doc to ProgramSchedule
const docToSchedule = (doc: any): ProgramSchedule => {
  const data = doc.data();
  return {
    id: doc.id,
    programId: data.programId || "",
    programType: data.programType || "residential",
    programName: data.programName || "",
    startDate: data.startDate || "",
    endDate: data.endDate || "",
    lastEnrollmentDate: data.lastEnrollmentDate || undefined,
    capacity: data.capacity || 0,
    enrolledCount: data.enrolledCount || 0,
    status: data.status || "upcoming",
    location: data.location || undefined,
    isVisible: data.isVisible !== false,
    isFeatured: data.isFeatured || false,
    notes: data.notes || undefined,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
  };
};

// Convert Firestore doc to ProgramRegistration
const docToRegistration = (doc: any): ProgramRegistration => {
  const data = doc.data();
  return {
    id: doc.id,
    scheduleId: data.scheduleId || "",
    programId: data.programId || "",
    name: data.name || "",
    email: data.email || "",
    phone: data.phone || undefined,
    status: data.status || "pending",
    source: data.source || "website",
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
  };
};

export const firestoreSchedulesApi = {
  // ============== ADMIN CRUD ==============

  /**
   * List all schedules with optional filters
   */
  list: async (filters?: ProgramScheduleFilters): Promise<ProgramSchedule[]> => {
    try {
      const schedulesRef = getSchedulesRef();
      if (!schedulesRef) {
        return [];
      }

      let q = query(schedulesRef, orderBy("startDate", "asc"));
      const snapshot = await getDocs(q);
      let schedules = snapshot.docs.map(docToSchedule);

      // Apply filters client-side for flexibility
      if (filters?.programType) {
        schedules = schedules.filter((s) => s.programType === filters.programType);
      }
      if (filters?.status) {
        schedules = schedules.filter((s) => s.status === filters.status);
      }
      if (filters?.programId) {
        schedules = schedules.filter((s) => s.programId === filters.programId);
      }
      if (filters?.startDateFrom) {
        schedules = schedules.filter((s) => s.startDate >= filters.startDateFrom!);
      }
      if (filters?.startDateTo) {
        schedules = schedules.filter((s) => s.startDate <= filters.startDateTo!);
      }
      if (filters?.isVisible !== undefined) {
        schedules = schedules.filter((s) => s.isVisible === filters.isVisible);
      }
      if (filters?.isFeatured !== undefined) {
        schedules = schedules.filter((s) => s.isFeatured === filters.isFeatured);
      }

      return schedules;
    } catch (error) {
      console.error("Error fetching schedules:", error);
      return [];
    }
  },

  /**
   * Get single schedule by ID
   */
  get: async (id: string): Promise<ProgramSchedule | null> => {
    try {
      if (!db) throw new Error("Firestore not initialized");
      const docRef = doc(db, getSchedulesCollection(), id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        return null;
      }
      return docToSchedule(snapshot);
    } catch (error) {
      console.error("Error fetching schedule:", error);
      return null;
    }
  },

  /**
   * The test-site batch of a stay program (stagingOnly). It is never visible, and the server
   * lets only the test site book it, so test bookings never take a real room.
   */
  getStagingTestBatch: async (programId: string): Promise<ProgramSchedule | null> => {
    try {
      const schedulesRef = getSchedulesRef();
      if (!schedulesRef) return null;
      const snapshot = await getDocs(
        query(schedulesRef, where("programId", "==", programId), where("stagingOnly", "==", true))
      );
      return snapshot.empty ? null : docToSchedule(snapshot.docs[0]);
    } catch (error) {
      console.error("Error fetching the test batch:", error);
      return null;
    }
  },

  /**
   * Create new schedule
   */
  create: async (data: ProgramScheduleFormData): Promise<ProgramSchedule> => {
    const schedulesRef = getSchedulesRef();
    if (!schedulesRef) {
      throw new Error("Firestore not initialized - cannot create schedule");
    }
    const now = Timestamp.now();
    const docRef = await addDoc(schedulesRef, {
      ...data,
      enrolledCount: data.enrolledCount || 0,
      createdAt: now,
      updatedAt: now,
    });
    return {
      ...data,
      id: docRef.id,
      enrolledCount: data.enrolledCount || 0,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };
  },

  /**
   * Update schedule
   */
  update: async (id: string, updates: Partial<ProgramSchedule>): Promise<ProgramSchedule> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, getSchedulesCollection(), id);
    const now = Timestamp.now();
    // Remove id from updates if present
    const { id: _, createdAt, ...updateData } = updates;
    await updateDoc(docRef, {
      ...updateData,
      updatedAt: now,
    });
    const updated = await getDoc(docRef);
    return docToSchedule(updated);
  },

  /**
   * Delete schedule
   */
  delete: async (id: string): Promise<{ message: string }> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, getSchedulesCollection(), id);
    await deleteDoc(docRef);
    return { message: "Schedule deleted successfully" };
  },

  /**
   * Duplicate schedule (create copy with new dates)
   */
  duplicate: async (id: string): Promise<ProgramSchedule> => {
    const original = await firestoreSchedulesApi.get(id);
    if (!original) {
      throw new Error("Schedule not found");
    }
    const { id: _, createdAt, updatedAt, enrolledCount, ...data } = original;
    return firestoreSchedulesApi.create({
      ...data,
      enrolledCount: 0,
      status: "upcoming",
      notes: `Duplicated from schedule ${id}`,
    });
  },

  // ============== PUBLIC QUERIES ==============

  /**
   * Get upcoming schedules for a specific program
   */
  getUpcomingByProgram: async (
    programId: string,
    limitCount: number = 3
  ): Promise<ProgramSchedule[]> => {
    try {
      const schedulesRef = getSchedulesRef();
      if (!schedulesRef) return [];

      const today = getLocalToday();
      const q = query(
        schedulesRef,
        where("programId", "==", programId),
        where("isVisible", "==", true),
        where("status", "in", ["upcoming", "in-progress"]),
        orderBy("startDate", "asc"),
      );

      const snapshot = await getDocs(q);
      // Filter by enrollment cutoff (lastEnrollmentDate || startDate) >= today,
      // THEN slice to limitCount. Limiting before the cutoff filter would drop
      // valid future schedules when the earliest-startDate schedule has an
      // already-passed enrollment cutoff.
      return snapshot.docs
        .map(docToSchedule)
        .filter((s) => (s.lastEnrollmentDate || s.startDate) >= today)
        .slice(0, limitCount);
    } catch (error) {
      console.error("Error fetching upcoming schedules for program:", error);
      // Fallback to client-side filtering if compound index doesn't exist
      try {
        const all = await firestoreSchedulesApi.list({
          programId,
          isVisible: true,
        });
        const today = getLocalToday();
        return all
          .filter((s) => {
            const enrollmentCutoff = s.lastEnrollmentDate || s.startDate;
            return (
              enrollmentCutoff >= today &&
              (s.status === "upcoming" || s.status === "in-progress")
            );
          })
          .slice(0, limitCount);
      } catch (fallbackError) {
        console.error("Fallback also failed:", fallbackError);
        return [];
      }
    }
  },

  /**
   * Get featured schedules for homepage
   */
  getFeatured: async (limitCount: number = 2): Promise<ProgramSchedule[]> => {
    try {
      const schedulesRef = getSchedulesRef();
      if (!schedulesRef) return [];

      const today = getLocalToday();
      const q = query(
        schedulesRef,
        where("isFeatured", "==", true),
        where("isVisible", "==", true),
        orderBy("startDate", "asc"),
      );

      const snapshot = await getDocs(q);
      // Same trap as getUpcomingByProgram: filter before slicing to limitCount,
      // not the other way around.
      return snapshot.docs
        .map(docToSchedule)
        .filter((s) => {
          const enrollmentCutoff = s.lastEnrollmentDate || s.startDate;
          return enrollmentCutoff >= today && s.status !== "cancelled";
        })
        .slice(0, limitCount);
    } catch (error) {
      console.error("Error fetching featured schedules:", error);
      // Fallback to client-side filtering
      try {
        const all = await firestoreSchedulesApi.list({
          isFeatured: true,
          isVisible: true,
        });
        const today = getLocalToday();
        return all
          .filter((s) => {
            const enrollmentCutoff = s.lastEnrollmentDate || s.startDate;
            return enrollmentCutoff >= today && s.status !== "cancelled";
          })
          .slice(0, limitCount);
      } catch (fallbackError) {
        console.error("Fallback also failed:", fallbackError);
        return [];
      }
    }
  },

  /**
   * Get all visible upcoming schedules
   */
  getUpcoming: async (limitCount?: number): Promise<ProgramSchedule[]> => {
    try {
      const all = await firestoreSchedulesApi.list({ isVisible: true });
      const today = getLocalToday();
      const upcoming = all.filter((s) => {
        const enrollmentCutoff = s.lastEnrollmentDate || s.startDate;
        return (
          enrollmentCutoff >= today &&
          (s.status === "upcoming" || s.status === "in-progress")
        );
      });
      return limitCount ? upcoming.slice(0, limitCount) : upcoming;
    } catch (error) {
      console.error("Error fetching upcoming schedules:", error);
      return [];
    }
  },

  // ============== REGISTRATION ==============

  /**
   * Add registration for a schedule
   */
  addRegistration: async (data: {
    scheduleId: string;
    programId: string;
    name: string;
    email: string;
    phone?: string;
    source?: string;
  }): Promise<ProgramRegistration> => {
    const registrationsRef = getRegistrationsRef();
    if (!registrationsRef || !db) {
      throw new Error("Firestore not initialized");
    }

    const now = Timestamp.now();
    const docRef = await addDoc(registrationsRef, {
      ...data,
      status: "pending",
      source: data.source || "website",
      createdAt: now,
    });

    // Increment enrolled count on schedule
    const scheduleRef = doc(db, getSchedulesCollection(), data.scheduleId);
    await updateDoc(scheduleRef, {
      enrolledCount: increment(1),
      updatedAt: now,
    });

    return {
      ...data,
      id: docRef.id,
      status: "pending",
      source: data.source || "website",
      createdAt: now.toDate().toISOString(),
    };
  },

  /**
   * Get registrations for a schedule
   */
  getRegistrations: async (scheduleId: string): Promise<ProgramRegistration[]> => {
    try {
      const registrationsRef = getRegistrationsRef();
      if (!registrationsRef) return [];

      const q = query(
        registrationsRef,
        where("scheduleId", "==", scheduleId),
        orderBy("createdAt", "desc")
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToRegistration);
    } catch (error) {
      console.error("Error fetching registrations:", error);
      return [];
    }
  },

  /**
   * Update registration status
   */
  updateRegistration: async (
    id: string,
    status: ProgramRegistration["status"]
  ): Promise<ProgramRegistration | null> => {
    try {
      if (!db) throw new Error("Firestore not initialized");
      const docRef = doc(db, REGISTRATIONS_COLLECTION, id);
      await updateDoc(docRef, { status });
      const updated = await getDoc(docRef);
      return docToRegistration(updated);
    } catch (error) {
      console.error("Error updating registration:", error);
      return null;
    }
  },

  /**
   * Cancel registration and decrement count
   */
  cancelRegistration: async (id: string): Promise<boolean> => {
    try {
      if (!db) throw new Error("Firestore not initialized");

      const regRef = doc(db, REGISTRATIONS_COLLECTION, id);
      const regDoc = await getDoc(regRef);
      if (!regDoc.exists()) return false;

      const registration = docToRegistration(regDoc);
      const now = Timestamp.now();

      // Update registration status
      await updateDoc(regRef, { status: "cancelled" });

      // Decrement enrolled count
      const scheduleRef = doc(db, getSchedulesCollection(), registration.scheduleId);
      await updateDoc(scheduleRef, {
        enrolledCount: increment(-1),
        updatedAt: now,
      });

      return true;
    } catch (error) {
      console.error("Error cancelling registration:", error);
      return false;
    }
  },
};

export default firestoreSchedulesApi;
