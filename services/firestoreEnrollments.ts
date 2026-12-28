/**
 * Firestore service for Program Enrollments
 * Handles tracking of payment-based program enrollments
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { ProgramEnrollment, CreateEnrollmentData } from "../types/programEnrollment";
import { normalizePhoneForQuery } from "./phoneNormalization";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

// Get the current region-aware enrollments collection name
const getEnrollmentsCollection = () => getRegionCollections(getActiveRegion()).programEnrollments;

// Check if Firestore is available
const isFirestoreAvailable = (): boolean => {
  return db !== null;
};

// Get collection reference (region-aware)
const getEnrollmentsRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - enrollments will not be available");
    return null;
  }
  return collection(db, getEnrollmentsCollection());
};

// Convert Firestore doc to ProgramEnrollment
// Keep only the non-sensitive attach fields the success page needs.
const pickAttach = (raw: any): ProgramEnrollment["attach"] => {
  if (!raw || typeof raw !== "object") return undefined;
  const pick = (r: any) =>
    r && typeof r.state === "string"
      ? {
          state: r.state,
          uid: r.uid || undefined,
          version: typeof r.version === "number" ? r.version : undefined,
          lastErrorCode: r.lastErrorCode || undefined,
          needsReview: r.needsReview === true ? true : undefined,
        }
      : undefined;
  const out = { buyer: pick(raw.buyer), partner: pick(raw.partner) };
  return out.buyer || out.partner ? out : undefined;
};

const docToEnrollment = (doc: any): ProgramEnrollment => {
  const data = doc.data();
  return {
    id: doc.id,
    programId: data.programId || "",
    programSlug: data.programSlug || "",
    userId: data.userId || "",
    userEmail: data.userEmail || "",
    userName: data.userName || undefined,
    userPhone: data.userPhone || undefined,
    userPhoneE164: data.userPhoneE164 || undefined,
    partnerPhoneE164: data.partnerPhoneE164 || undefined,
    attach: pickAttach(data.attach),
    appPhoneChanged: data.appPhoneChanged
      ? { buyer: !!data.appPhoneChanged.buyer, partner: !!data.appPhoneChanged.partner }
      : undefined,
    partnerDetailsSavedAt: data.partnerDetailsSavedAt?.toDate?.()?.toISOString() || data.partnerDetailsSavedAt || undefined,
    userAccountCreated: data.userAccountCreated || undefined,
    shippingAddress: data.shippingAddress || undefined,
    stripePaymentIntentId: data.stripePaymentIntentId || undefined,
    stripeSessionId: data.stripeSessionId || undefined,
    stripePaymentStatus: typeof data.stripePaymentStatus === "string" ? data.stripePaymentStatus : undefined,
    amountPaid: data.amountPaid || 0,
    currency: data.currency || "usd",
    enrolledAt: data.enrolledAt?.toDate?.()?.toISOString() || data.enrolledAt,
    status: data.status || "active",
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
    // Partner enrollment fields
    isPartnerEnrollment: data.isPartnerEnrollment || undefined,
    enrollmentGroup: data.enrollmentGroup || undefined,
    partnerEnrollee: data.partnerEnrollee || undefined,
    // Two-phase enrollment fields
    detailsCompleted: data.detailsCompleted,
    hasPartnerOffer: data.hasPartnerOffer,
    requiresShipping: data.requiresShipping,
    partnerEmailSent: data.partnerEmailSent,
    // Schedule fields
    scheduleId: data.scheduleId || undefined,
    scheduleStartDate: data.scheduleStartDate || undefined,
    scheduleEndDate: data.scheduleEndDate || undefined,
    scheduleLocation: data.scheduleLocation || undefined,
    // Residential stay booking (occupancy, payment plan, total, paid, balance)
    stay: data.stay || undefined,
    // Razorpay / India enrollment fields
    paymentGateway: data.paymentGateway || undefined,
    razorpayPaymentId: data.razorpayPaymentId || undefined,
    razorpayOrderId: data.razorpayOrderId || undefined,
    isIndiaEnrollment: data.isIndiaEnrollment || undefined,
    currencyPaid: data.currencyPaid || undefined,
    amountPaidLocal: data.amountPaidLocal || undefined,
    couponCode: data.couponCode || undefined,
    // Admin counter enrollment fields
    enrolledByAdmin: data.enrolledByAdmin || undefined,
    adminId: data.adminId || undefined,
    adminEmail: data.adminEmail || undefined,
    counterPaymentMethod: data.counterPaymentMethod || undefined,
    kitHandedOver: data.kitHandedOver || undefined,
    kitHandedOverAt: data.kitHandedOverAt || undefined,
    adminNotes: data.adminNotes || undefined,
    transactionRef: data.transactionRef || undefined,
    idempotencyKey: data.idempotencyKey || undefined,
    // Refund fields
    refundedAt: data.refundedAt || undefined,
    refundedBy: data.refundedBy || undefined,
    refundedByEmail: data.refundedByEmail || undefined,
    // Self-reported attribution (captured on the success page) — needed so a reload
    // sees the answer and does not re-prompt.
    hearAboutUs: data.hearAboutUs || undefined,
    hearAboutUsDetail: data.hearAboutUsDetail || undefined,
  };
};

export const firestoreEnrollmentsApi = {
  /**
   * Create a new enrollment record
   */
  create: async (data: CreateEnrollmentData): Promise<ProgramEnrollment> => {
    const enrollmentsRef = getEnrollmentsRef();
    if (!enrollmentsRef) {
      throw new Error("Firestore not initialized - cannot create enrollment");
    }

    const now = Timestamp.now();
    const enrollmentData = {
      ...data,
      currency: data.currency || "usd",
      status: "active",
      enrolledAt: now,
      createdAt: now,
      updatedAt: now,
    };

    const docRef = await addDoc(enrollmentsRef, enrollmentData);

    return {
      id: docRef.id,
      programId: data.programId,
      programSlug: data.programSlug,
      userId: data.userId || "",
      userEmail: data.userEmail,
      userName: data.userName,
      stripeSessionId: data.stripeSessionId,
      amountPaid: data.amountPaid,
      currency: data.currency || "usd",
      status: "active",
      enrolledAt: now.toDate().toISOString(),
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };
  },

  /**
   * Get all enrollments for a user
   */
  getByUser: async (userId: string): Promise<ProgramEnrollment[]> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return [];

      const q = query(
        enrollmentsRef,
        where("userId", "==", userId),
        orderBy("enrolledAt", "desc")
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToEnrollment);
    } catch (error) {
      console.error("Error fetching user enrollments:", error);
      return [];
    }
  },

  /**
   * Get all enrollments for a user by email
   */
  getByEmail: async (email: string): Promise<ProgramEnrollment[]> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return [];

      const q = query(
        enrollmentsRef,
        where("userEmail", "==", email.toLowerCase()),
        orderBy("enrolledAt", "desc")
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToEnrollment);
    } catch (error) {
      console.error("Error fetching enrollments by email:", error);
      return [];
    }
  },

  /**
   * Get all enrollments for a user by phone number
   */
  getByPhone: async (phone: string): Promise<ProgramEnrollment[]> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return [];

      // Try exact phone match first
      try {
        const q = query(
          enrollmentsRef,
          where("userPhone", "==", phone),
          orderBy("enrolledAt", "desc")
        );
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          return snapshot.docs.map(docToEnrollment);
        }
      } catch (indexError) {
        // Index might not exist, fall back to client-side filter
        console.warn("Phone index query failed:", indexError);
      }

      // Fall back to normalized phone matching
      const normalized = normalizePhoneForQuery(phone);
      if (normalized && normalized.length >= 10) {
        const allQuery = query(enrollmentsRef, orderBy("enrolledAt", "desc"));
        const allSnapshot = await getDocs(allQuery);

        return allSnapshot.docs
          .map(docToEnrollment)
          .filter(
            (enrollment) =>
              enrollment.userPhone &&
              normalizePhoneForQuery(enrollment.userPhone) === normalized
          );
      }

      return [];
    } catch (error) {
      console.error("Error fetching enrollments by phone:", error);
      return [];
    }
  },

  /**
   * Get all enrollments for a user by userId, phone (primary), OR email (secondary)
   * This handles cases where:
   * - User enrolled with phone (OTP auth) but different email
   * - User enrolled as guest with email and later logged in with phone
   * - User enrolled while logged in with userId
   */
  getByUserOrPhoneOrEmail: async (
    userId: string | null,
    phone: string | null,
    email: string | null
  ): Promise<ProgramEnrollment[]> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return [];

      const enrollmentMap = new Map<string, ProgramEnrollment>();

      // Query by phone first (primary identifier for OTP-authenticated users)
      if (phone) {
        // Try exact phone match
        try {
          const phoneQuery = query(
            enrollmentsRef,
            where("userPhone", "==", phone),
            orderBy("enrolledAt", "desc")
          );
          const phoneSnapshot = await getDocs(phoneQuery);
          for (const doc of phoneSnapshot.docs) {
            const enrollment = docToEnrollment(doc);
            enrollmentMap.set(enrollment.id, enrollment);
          }
        } catch (indexError) {
          // Index might not exist
          console.warn("Phone query failed:", indexError);
        }

        // Also try normalized phone matching
        const normalized = normalizePhoneForQuery(phone);
        if (normalized && normalized.length >= 10) {
          const allQuery = query(enrollmentsRef, orderBy("enrolledAt", "desc"));
          const allSnapshot = await getDocs(allQuery);

          for (const doc of allSnapshot.docs) {
            const enrollment = docToEnrollment(doc);
            if (
              enrollment.userPhone &&
              normalizePhoneForQuery(enrollment.userPhone) === normalized
            ) {
              if (!enrollmentMap.has(enrollment.id)) {
                enrollmentMap.set(enrollment.id, enrollment);
              }
            }
          }
        }
      }

      // Query by email (secondary identifier)
      if (email) {
        const emailQuery = query(
          enrollmentsRef,
          where("userEmail", "==", email.toLowerCase()),
          orderBy("enrolledAt", "desc")
        );
        const emailSnapshot = await getDocs(emailQuery);
        for (const doc of emailSnapshot.docs) {
          const enrollment = docToEnrollment(doc);
          if (!enrollmentMap.has(enrollment.id)) {
            enrollmentMap.set(enrollment.id, enrollment);
          }
        }
      }

      // Query by userId (for logged-in enrollments)
      if (userId) {
        const userQuery = query(
          enrollmentsRef,
          where("userId", "==", userId),
          orderBy("enrolledAt", "desc")
        );
        const userSnapshot = await getDocs(userQuery);
        for (const doc of userSnapshot.docs) {
          const enrollment = docToEnrollment(doc);
          if (!enrollmentMap.has(enrollment.id)) {
            enrollmentMap.set(enrollment.id, enrollment);
          }
        }
      }

      // Sort by enrolledAt descending
      return Array.from(enrollmentMap.values()).sort(
        (a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime()
      );
    } catch (error) {
      console.error("Error fetching enrollments by user/phone/email:", error);
      return [];
    }
  },

  /**
   * Get all enrollments for a user by userId OR email
   * @deprecated Use getByUserOrPhoneOrEmail instead for phone-based matching
   */
  getByUserOrEmail: async (userId: string, email: string): Promise<ProgramEnrollment[]> => {
    return firestoreEnrollmentsApi.getByUserOrPhoneOrEmail(userId, null, email);
  },

  /**
   * Check if a user is enrolled in a specific program
   */
  isEnrolled: async (userId: string, programId: string): Promise<boolean> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return false;

      const q = query(
        enrollmentsRef,
        where("userId", "==", userId),
        where("programId", "==", programId),
        where("status", "==", "active")
      );

      const snapshot = await getDocs(q);
      return !snapshot.empty;
    } catch (error) {
      console.error("Error checking enrollment:", error);
      return false;
    }
  },

  /**
   * Check enrollment by email (for unauthenticated users)
   */
  isEnrolledByEmail: async (email: string, programId: string): Promise<boolean> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return false;

      const q = query(
        enrollmentsRef,
        where("userEmail", "==", email.toLowerCase()),
        where("programId", "==", programId),
        where("status", "==", "active")
      );

      const snapshot = await getDocs(q);
      return !snapshot.empty;
    } catch (error) {
      console.error("Error checking enrollment by email:", error);
      return false;
    }
  },

  /**
   * Check enrollment by phone (for phone-authenticated users)
   */
  isEnrolledByPhone: async (phone: string, programId: string): Promise<boolean> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return false;

      // Try exact phone match first
      try {
        const q = query(
          enrollmentsRef,
          where("userPhone", "==", phone),
          where("programId", "==", programId),
          where("status", "==", "active")
        );
        const snapshot = await getDocs(q);
        if (!snapshot.empty) return true;
      } catch (indexError) {
        // Index might not exist
        console.warn("Phone enrollment check index failed:", indexError);
      }

      // Fall back to normalized phone matching
      const normalized = normalizePhoneForQuery(phone);
      if (normalized && normalized.length >= 10) {
        const allQuery = query(
          enrollmentsRef,
          where("programId", "==", programId),
          where("status", "==", "active")
        );
        const allSnapshot = await getDocs(allQuery);

        for (const doc of allSnapshot.docs) {
          const enrollment = docToEnrollment(doc);
          if (
            enrollment.userPhone &&
            normalizePhoneForQuery(enrollment.userPhone) === normalized
          ) {
            return true;
          }
        }
      }

      return false;
    } catch (error) {
      console.error("Error checking enrollment by phone:", error);
      return false;
    }
  },

  /**
   * Get enrollment by Stripe session ID
   */
  getByStripeSession: async (sessionId: string): Promise<ProgramEnrollment | null> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return null;

      const q = query(
        enrollmentsRef,
        where("stripeSessionId", "==", sessionId)
      );

      const snapshot = await getDocs(q);
      if (snapshot.empty) return null;
      return docToEnrollment(snapshot.docs[0]);
    } catch (error) {
      console.error("Error fetching enrollment by session:", error);
      return null;
    }
  },

  /**
   * Get enrollment by Razorpay order ID
   */
  getByRazorpayOrder: async (razorpayOrderId: string): Promise<ProgramEnrollment | null> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return null;

      const q = query(
        enrollmentsRef,
        where("razorpayOrderId", "==", razorpayOrderId),
        limit(1)
      );

      const snapshot = await getDocs(q);
      if (snapshot.empty) return null;
      return docToEnrollment(snapshot.docs[0]);
    } catch (error) {
      console.error("Error fetching enrollment by Razorpay order:", error);
      return null;
    }
  },

  /**
   * Get single enrollment by ID
   */
  get: async (id: string): Promise<ProgramEnrollment | null> => {
    try {
      if (!db) throw new Error("Firestore not initialized");
      const docRef = doc(db, getEnrollmentsCollection(), id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) return null;
      return docToEnrollment(snapshot);
    } catch (error) {
      console.error("Error fetching enrollment:", error);
      return null;
    }
  },

  /**
   * Update enrollment status
   */
  updateStatus: async (
    id: string,
    status: ProgramEnrollment["status"]
  ): Promise<void> => {
    try {
      if (!db) throw new Error("Firestore not initialized");
      const docRef = doc(db, getEnrollmentsCollection(), id);
      await updateDoc(docRef, {
        status,
        updatedAt: Timestamp.now(),
      });
    } catch (error) {
      console.error("Error updating enrollment status:", error);
      throw error;
    }
  },

  /**
   * Update enrollment with partial data
   * Used for two-phase enrollment to add shipping/partner details post-payment
   */
  update: async (id: string, data: Partial<ProgramEnrollment>): Promise<void> => {
    try {
      if (!db) throw new Error("Firestore not initialized");
      const docRef = doc(db, getEnrollmentsCollection(), id);
      // Remove id from data if present (can't update the doc id)
      const { id: _, ...updateData } = data;
      await updateDoc(docRef, {
        ...updateData,
        updatedAt: Timestamp.now(),
      });
    } catch (error) {
      console.error("Error updating enrollment:", error);
      throw error;
    }
  },

  /**
   * Get all enrollments for a program (admin use)
   */
  getByProgram: async (programId: string): Promise<ProgramEnrollment[]> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return [];

      const q = query(
        enrollmentsRef,
        where("programId", "==", programId),
        orderBy("enrolledAt", "desc")
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToEnrollment);
    } catch (error) {
      console.error("Error fetching program enrollments:", error);
      return [];
    }
  },

  /**
   * Get enrollment stats for dashboard
   * Returns today's revenue, month's revenue, total enrollments, and today's enrollment count
   */
  getStats: async (): Promise<{
    todayRevenue: number;
    monthRevenue: number;
    totalEnrollments: number;
    todayEnrollments: number;
  }> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) {
        return { todayRevenue: 0, monthRevenue: 0, totalEnrollments: 0, todayEnrollments: 0 };
      }

      const snapshot = await getDocs(enrollmentsRef);
      const enrollments = snapshot.docs.map(docToEnrollment);

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      let todayRevenue = 0;
      let monthRevenue = 0;
      let todayEnrollments = 0;

      for (const enrollment of enrollments) {
        const enrolledAt = new Date(enrollment.enrolledAt);
        const amount = enrollment.amountPaid || 0;

        if (enrolledAt >= todayStart) {
          todayRevenue += amount;
          todayEnrollments++;
        }

        if (enrolledAt >= monthStart) {
          monthRevenue += amount;
        }
      }

      return {
        todayRevenue,
        monthRevenue,
        totalEnrollments: enrollments.length,
        todayEnrollments,
      };
    } catch (error) {
      console.error("Error getting enrollment stats:", error);
      return { todayRevenue: 0, monthRevenue: 0, totalEnrollments: 0, todayEnrollments: 0 };
    }
  },

  /**
   * Get recent enrollments for dashboard
   */
  getRecent: async (count: number = 5): Promise<ProgramEnrollment[]> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return [];

      const q = query(enrollmentsRef, orderBy("enrolledAt", "desc"), limit(count));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToEnrollment);
    } catch (error) {
      console.error("Error getting recent enrollments:", error);
      return [];
    }
  },

  getInRange: async (startDate: string, endDate: string): Promise<ProgramEnrollment[]> => {
    try {
      const enrollmentsRef = getEnrollmentsRef();
      if (!enrollmentsRef) return [];

      const start = Timestamp.fromDate(new Date(startDate));
      const end = Timestamp.fromDate(new Date(endDate + 'T23:59:59.999Z'));
      const q = query(
        enrollmentsRef,
        where("enrolledAt", ">=", start),
        where("enrolledAt", "<=", end),
        orderBy("enrolledAt", "desc"),
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToEnrollment);
    } catch (error) {
      console.error("Error getting enrollments in range:", error);
      return [];
    }
  },
};

export default firestoreEnrollmentsApi;
