/**
 * Firestore service for Bookings
 * CRUD operations for the lifeline_bookings collection
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  limit as firestoreLimit,
} from "firebase/firestore";
import { db } from "./firebase";
import type { Booking, BookingStatus } from "../types/scheduling";

const COLLECTION = "lifeline_bookings";

const getRef = () => {
  if (!db) return null;
  return collection(db, COLLECTION);
};

const docToBooking = (docSnap: any): Booking => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    eventTypeId: data.eventTypeId || "",
    profileId: data.profileId || "",
    hostUserId: data.hostUserId || "",
    invitee: data.invitee || { name: "", email: "", timezone: "" },
    startTime: data.startTime || "",
    endTime: data.endTime || "",
    timezone: data.timezone || "",
    duration: data.duration || 0,
    status: data.status || "confirmed",
    cancelledAt: data.cancelledAt,
    cancelledBy: data.cancelledBy,
    cancellationReason: data.cancellationReason,
    rescheduledFrom: data.rescheduledFrom,
    rescheduledFromTime: data.rescheduledFromTime,
    rescheduledTo: data.rescheduledTo,
    rescheduledToBookingId: data.rescheduledToBookingId,
    rescheduledByHost: data.rescheduledByHost,
    locationType: data.locationType || "google-meet",
    meetingLink: data.meetingLink,
    locationDetails: data.locationDetails,
    googleCalendarEventId: data.googleCalendarEventId,
    paymentStatus: data.paymentStatus,
    stripePaymentIntentId: data.stripePaymentIntentId,
    stripeSessionId: data.stripeSessionId,
    amountPaid: data.amountPaid,
    leadId: data.leadId,
    rescheduleToken: data.rescheduleToken || "",
    cancelToken: data.cancelToken || "",
    remindersSent: data.remindersSent || [],
    hiddenForHost: data.hiddenForHost,
    hiddenAt: data.hiddenAt,
    source: data.source || "booking-page",
    utmSource: data.utmSource,
    utmMedium: data.utmMedium,
    utmCampaign: data.utmCampaign,
    language: data.language,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
  };
};

export async function getBookingsByHost(
  hostUserId: string,
  filters?: { status?: BookingStatus; startAfter?: string; startBefore?: string }
): Promise<Booking[]> {
  const ref = getRef();
  if (!ref) return [];

  let q = query(ref, where("hostUserId", "==", hostUserId), orderBy("startTime", "desc"));

  if (filters?.status) {
    q = query(ref, where("hostUserId", "==", hostUserId), where("status", "==", filters.status), orderBy("startTime", "desc"));
  }

  const snap = await getDocs(q);
  let bookings = snap.docs.map(docToBooking);

  if (filters?.startAfter) {
    bookings = bookings.filter(b => b.startTime >= filters.startAfter!);
  }
  if (filters?.startBefore) {
    bookings = bookings.filter(b => b.startTime <= filters.startBefore!);
  }

  return bookings;
}

export async function getBookingsByEventType(eventTypeId: string, status?: BookingStatus): Promise<Booking[]> {
  const ref = getRef();
  if (!ref) return [];

  let q;
  if (status) {
    q = query(ref, where("eventTypeId", "==", eventTypeId), where("status", "==", status), orderBy("startTime", "asc"));
  } else {
    q = query(ref, where("eventTypeId", "==", eventTypeId), orderBy("startTime", "asc"));
  }

  const snap = await getDocs(q);
  return snap.docs.map(docToBooking);
}

export async function getBookingById(id: string): Promise<Booking | null> {
  if (!db) return null;
  const docRef = doc(db, COLLECTION, id);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return docToBooking(snap);
}

export async function getBookingByToken(tokenField: 'rescheduleToken' | 'cancelToken', token: string): Promise<Booking | null> {
  const ref = getRef();
  if (!ref) return null;
  const q = query(ref, where(tokenField, "==", token), firestoreLimit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return docToBooking(snap.docs[0]);
}

export async function getUpcomingBookings(hostUserId: string, limit = 10): Promise<Booking[]> {
  const ref = getRef();
  if (!ref) return [];
  const now = new Date().toISOString();
  const q = query(
    ref,
    where("hostUserId", "==", hostUserId),
    where("status", "==", "confirmed"),
    where("startTime", ">=", now),
    orderBy("startTime", "asc"),
    firestoreLimit(limit)
  );
  const snap = await getDocs(q);
  return snap.docs.map(docToBooking);
}

export async function getBookingStats(hostUserId: string): Promise<{
  total: number;
  upcoming: number;
  completed: number;
  cancelled: number;
}> {
  const ref = getRef();
  if (!ref) return { total: 0, upcoming: 0, completed: 0, cancelled: 0 };

  const q = query(ref, where("hostUserId", "==", hostUserId));
  const snap = await getDocs(q);
  const bookings = snap.docs.map(docToBooking);
  const now = new Date().toISOString();

  return {
    total: bookings.length,
    upcoming: bookings.filter(b => b.status === 'confirmed' && b.startTime >= now).length,
    completed: bookings.filter(b => b.status === 'completed').length,
    cancelled: bookings.filter(b => b.status === 'cancelled').length,
  };
}

export async function getBookingsByProfile(profileId: string): Promise<Booking[]> {
  const ref = getRef();
  if (!ref) return [];
  try {
    const q = query(
      ref,
      where("profileId", "==", profileId),
      orderBy("startTime", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(docToBooking);
  } catch (err) {
    console.error("[getBookingsByProfile] Error:", err);
    // Fallback without orderBy (in case index is missing)
    try {
      const q2 = query(ref, where("profileId", "==", profileId));
      const snap2 = await getDocs(q2);
      return snap2.docs.map(docToBooking).sort((a, b) =>
        (b.startTime || '').localeCompare(a.startTime || '')
      );
    } catch (err2) {
      console.error("[getBookingsByProfile] Fallback also failed:", err2);
      return [];
    }
  }
}
