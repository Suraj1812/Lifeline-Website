/**
 * Types for the super-admin Customer-360 data-fix console.
 * Mirrors the server contracts in functions/src/api/dataFix.ts.
 */

export type DataFixRegion = "global" | "india";

export interface C360Lead {
  id: string;
  region: DataFixRegion;
  matchedBy: string;
  name: string;
  email: string;
  phone: string;
  stage: string;
  pipeline: string;
  source: string;
  revenue: number;
  revenueCurrency: string;
  enrollmentId: string | null;
  tags: string[];
  status: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface C360Enrollment {
  id: string;
  region: DataFixRegion;
  matchedBy: string;
  programSlug: string;
  programName: string;
  amountPaid: number; // cents/paise
  currency: string;
  status: string;
  paymentGateway: string;
  isOnlinePaid: boolean;
  scheduleId: string | null;
  userId: string | null;
  userEmail: string;
  assignedToAtEnrollment: string | null;
  enrolledAt: unknown;
  enrollmentGroup: string | null;
}

export interface C360Booking {
  id: string;
  eventTypeId: string;
  eventTypeName: string;
  startTime: string;
  status: string;
  paymentStatus: string;
  associateDocId: string | null;
  associateName: string | null;
  inviteeName: string;
  inviteeEmail: string;
  finalPriceInCents: number | null;
}

export interface C360AppUser {
  uid: string;
  email: string | null;
  name: string | null;
  assignedAp: string | null;
  assignedApName: string | null;
  referralTreeCpId: string | null;
  referralNodeDepth: number | null;
  programConfig: Record<string, unknown> | null;
  hasPaidUserDoc: boolean;
  paidUserAssignedAp: string | null;
  referralNodeRootCp: string | null;
}

export interface CpDirectoryEntry {
  id: string;
  name: string;
  status: string;
}

export interface Customer360Response {
  query: string;
  identifiers: { emails: string[]; phones: string[] };
  appUser: C360AppUser | null;
  leads: C360Lead[];
  enrollments: C360Enrollment[];
  bookings: C360Booking[];
  conversion: { hasKyhBooking: boolean; paidPrograms: string[]; converted: boolean };
  cpDirectory: CpDirectoryEntry[];
  defaultCpNote: string;
}

// --- Fix operations ---------------------------------------------------------

export interface ReassignCpPayload {
  userId: string;
  associateDocId: string | null;
  expectedCurrentAssignedAp: string | null;
  moveBookingIds: string[];
  personEmails: string[];
  leadRefs: Array<{ leadId: string; region: DataFixRegion }>;
  reason: string;
}

export interface EditEnrollmentPayload {
  enrollmentId: string;
  region: DataFixRegion;
  changes: {
    programSlug?: string;
    amountPaid?: number;
    currency?: string;
    status?: "active" | "cancelled" | "pending" | "refunded";
    scheduleId?: string | null;
  };
  reason: string;
}

export interface CancelBookingPayload {
  bookingId: string;
  reason: string;
}

export interface DeleteLeadPayload {
  leadId: string;
  region: DataFixRegion;
  confirmText?: string;
}

export type DataFixOp =
  | { op: "reassign-cp"; idempotencyKey: string; payload: ReassignCpPayload }
  | { op: "edit-enrollment"; idempotencyKey: string; payload: EditEnrollmentPayload }
  | { op: "cancel-booking"; idempotencyKey: string; payload: CancelBookingPayload }
  | { op: "delete-lead"; idempotencyKey: string; payload: DeleteLeadPayload };

export interface DeleteLeadBlastRadius {
  enrollments: Array<{ id: string; region: DataFixRegion; online: boolean; amountPaid: number; programSlug: string }>;
  bookingCount: number;
  leadRevenue: number;
  hasOnlineRevenue: boolean;
}

export interface DataFixResult {
  success?: boolean;
  error?: string;
  requiresConfirmText?: boolean;
  blastRadius?: DeleteLeadBlastRadius;
  currentAssignedAp?: string | null;
  movedBookings?: string[];
  skippedBookings?: string[];
  snapshotsUpdated?: number;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  activitiesDeleted?: number;
  listsDecremented?: string[];
}
