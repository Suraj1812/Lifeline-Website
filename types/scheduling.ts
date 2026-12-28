/**
 * Scheduling & Booking System Types
 * Interfaces and constants for the Calendly-clone scheduling platform
 */
import type { AttributionSnapshot } from '@/functions/src/shared/attributionRules';

// ============ Scheduling Profile ============

/** A range of days (both ends included) on which a Care Partner offers no times. */
export interface BlockedDayRange {
  from: string; // YYYY-MM-DD
  to: string;   // YYYY-MM-DD, same as `from` for one day
  note?: string;
}

export interface SchedulingProfile {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  email: string;
  bio?: string;
  avatarUrl?: string;
  timezone: string;
  googleCalendar?: {
    connected: boolean;
    calendarId: string;
    syncEnabled: boolean;
  };
  branding?: {
    primaryColor?: string;
    logoUrl?: string;
  };
  bookingPageEnabled: boolean;
  welcomeMessage?: string;
  associateDocId?: string;    // CP's associate doc ID in mp_collection/.../associates
  associateAuthUid?: string;  // CP's Firebase Auth UID (for Firestore rules)
  profileType?: 'admin' | 'care_partner';  // discriminator
  specializations?: string[]; // e.g. ["Vital Signs", "Physical Fitness", "Mental Wellness"]
  country?: string;           // ISO alpha-2 code from associate's country
  blockedDays?: BlockedDayRange[]; // CP unavailable days, YYYY-MM-DD in the profile's time zone
  mergedIntoUsername?: string; // set on a retired duplicate profile: its links forward to this username
  createdAt: string;
  updatedAt: string;
}

// ============ Event Types ============

export interface TimeSlot {
  start: string; // HH:mm format
  end: string;
}

export interface WeeklyAvailability {
  monday: TimeSlot[];
  tuesday: TimeSlot[];
  wednesday: TimeSlot[];
  thursday: TimeSlot[];
  friday: TimeSlot[];
  saturday: TimeSlot[];
  sunday: TimeSlot[];
}

export interface DateOverride {
  date: string; // ISO date 'YYYY-MM-DD'
  available: boolean;
  slots?: TimeSlot[];
  reason?: string;
}

export interface IntakeQuestion {
  id: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'phone' | 'email';
  required: boolean;
  options?: string[];
  order: number;
}

export type EventTypeKind = 'one-on-one' | 'group' | 'round-robin';
export type LocationType = 'google-meet' | 'in-person' | 'phone' | 'custom';

export interface RoundRobinSettings {
  memberIds: string[];
  strategy: 'round-robin' | 'availability' | 'equal-distribution';
  lastAssignedIndex: number;
}

export interface GroupSettings {
  maxAttendees: number;
}

export interface EventType {
  id: string;
  profileId: string;
  userId: string;
  name: string;
  slug: string;
  description?: string;
  duration: number; // minutes
  color: string;
  type: EventTypeKind;
  groupSettings?: GroupSettings;
  roundRobinSettings?: RoundRobinSettings;
  locationType: LocationType;
  locationDetails?: string;
  availability: WeeklyAvailability;
  dateOverrides: DateOverride[];
  bufferBefore: number; // minutes
  bufferAfter: number;
  minNotice: number; // minutes
  maxAdvance: number; // days
  slotIncrement: number; // 15, 30, 60 min
  requiresPayment: boolean;
  price?: number; // cents
  currency?: string;
  stripePriceId?: string;
  intakeFormId?: string;
  customQuestions?: IntakeQuestion[];
  confirmationMessage?: string;
  redirectUrl?: string;
  isActive: boolean;
  isHidden: boolean;
  autoCreateLead: boolean;
  leadTags?: string[];
  leadStage?: string;
  associateDocId?: string;     // CP who created this event
  associateAuthUid?: string;   // For Firestore security rules
  programSlug?: string;        // 'kyh' — triggers auto-enrollment after payment
  minPrice?: number;           // floor price in cents (admin-set, anti-abuse)
  createdAt: string;
  updatedAt: string;
}

// ============ Bookings ============

export type BookingStatus = 'confirmed' | 'cancelled' | 'rescheduled' | 'completed' | 'no-show' | 'pending_payment';
export type PaymentStatus = 'pending' | 'paid' | 'refunded' | 'not_required' | 'expired';

export interface BookingInvitee {
  name: string;
  email: string;
  phone?: string;
  timezone: string;
  notes?: string;
  answers?: Record<string, any>;
}

export interface PrepAcknowledgement {
  version: string;
  fasting: true;
  app: true;
  acceptedAt: string;
  language: string;
  translated: boolean;
  recordedAt?: string;
}

export interface Booking {
  id: string;
  eventTypeId: string;
  profileId: string;
  hostUserId: string;
  invitee: BookingInvitee;
  startTime: string; // ISO UTC
  endTime: string;
  timezone: string; // Invitee timezone
  duration: number;
  status: BookingStatus;
  cancelledAt?: string;
  cancelledBy?: 'host' | 'invitee' | 'system';
  cancellationReason?: string;
  rescheduledFrom?: string;          // OLD booking ID on the new booking
  rescheduledFromTime?: string;      // Original startTime (ISO UTC) for display
  rescheduledTo?: string;             // NEW startTime (ISO UTC) on the old booking (legacy)
  rescheduledToBookingId?: string;    // NEW booking ID on the old booking (for UI link)
  rescheduledByHost?: boolean;
  locationType: LocationType;
  meetingLink?: string;
  locationDetails?: string;
  googleCalendarEventId?: string;
  paymentStatus?: PaymentStatus;
  prepAcknowledgement?: PrepAcknowledgement;
  paidSig?: string;
  cancelReason?: 'expired' | 'released_on_return' | 'sweep_no_session' | 'sweep_stale';
  checkoutClaimAt?: string;
  reminder24hSentAt?: string;
  winbackSentAt?: string;
  env?: 'staging' | 'prod';
  stripePaymentIntentId?: string;
  stripeSessionId?: string;
  amountPaid?: number;
  leadId?: string;
  associateDocId?: string;           // Profile-owner CP (traffic credit) — distinct from cpAssociateId
  programSlug?: string;              // 'kyh' for KYH bookings
  // Coupon fields (populated when a coupon is applied at checkout)
  couponCode?: string;
  codeType?: 'cp_code' | 'user_referral' | 'marketing';
  cpAssociateId?: string;            // Coupon-owner CP (sales credit) — distinct from associateDocId
  referrerUserId?: string;
  originalPriceInCents?: number;     // eventType.price at time of booking
  discountInCents?: number;
  finalPriceInCents?: number;        // what was actually charged (or 0 for free-coupon path)
  couponRedeemed?: boolean;          // idempotency flag: true once usedCount has been incremented
  enrollmentStatus?: 'pending' | 'enrolled' | 'failed';
  enrolledUserId?: string;           // Firebase Auth UID created for the user
  enrollmentError?: string;          // error message if enrollment failed
  enrollmentAttempts?: number;       // retry counter
  paymentConfirmed?: boolean;        // crash-safe flag for webhook
  userEmailSent?: boolean;           // crash-safe flag
  cpEmailSent?: boolean;             // crash-safe flag
  leadCreated?: boolean;             // crash-safe flag
  rescheduleToken: string;
  cancelToken: string;
  remindersSent: string[];
  hiddenForHost?: boolean;
  hiddenAt?: string;
  source: 'booking-page' | 'embed' | 'api';
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  attendeeTag?: 'hot' | 'warm' | 'cold' | 'curious';
  language?: string;                 // booker's chosen UI language (raw code, e.g. 'es', 'pt'); drives email language
  // Self-reported "Where did you hear about us?" — captured on the KYH success page after the
  // booking is confirmed. Stored here for reload-survival; also mirrored to the lead.
  hearAboutUs?: string;
  hearAboutUsDetail?: string;        // free text when hearAboutUs === 'other'
  createdAt: string;
  updatedAt: string;
}

// ============ Reminders ============

export interface BookingReminder {
  id: string;
  bookingId: string;
  eventTypeId: string;
  hostUserId: string;
  type: 'email' | 'sms';
  recipient: 'host' | 'invitee';
  recipientEmail?: string;
  recipientName?: string;
  scheduledFor: string; // ISO UTC
  status: 'pending' | 'sending' | 'sent' | 'cancelled' | 'failed' | 'skipped';
  skipReason?: string;
  minutesBefore?: number;
  sentAt?: string;
  error?: string;
  createdAt: string;
}

// ============ Google OAuth Tokens (server-only) ============

export interface GoogleOAuthToken {
  id: string;
  userId: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiry: string;
  scopes: string[];
  calendarId: string;
  createdAt: string;
  updatedAt: string;
}

// ============ API Types ============

export interface AvailableSlot {
  startTime: string;
  endTime: string;
  displayTime: string;
}

export interface CreateBookingData {
  prepAcknowledgement?: Omit<PrepAcknowledgement, 'recordedAt'>;
  eventTypeId: string;
  startTime: string;
  timezone: string;
  invitee: {
    name: string;
    email: string;
    phone?: string;
    notes?: string;
    answers?: Record<string, any>;
  };
  programSlug?: string;
  associateDocId?: string;
  source?: 'booking-page' | 'embed' | 'api';
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  language?: string;   // booker's chosen UI language (raw code, e.g. 'es'); persisted on the booking, drives email language
  /** Where the buyer came from (G1b-1): added by useBookingFlow for every booking page. */
  attribution?: AttributionSnapshot;
}

export interface RescheduleData {
  newStartTime: string;
  timezone: string;
  reason?: string;
}

// ============ Constants ============

export const DEFAULT_AVAILABILITY: WeeklyAvailability = {
  monday: [{ start: '09:00', end: '17:00' }],
  tuesday: [{ start: '09:00', end: '17:00' }],
  wednesday: [{ start: '09:00', end: '17:00' }],
  thursday: [{ start: '09:00', end: '17:00' }],
  friday: [{ start: '09:00', end: '17:00' }],
  saturday: [],
  sunday: [],
};

export const DURATION_OPTIONS = [
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 45, label: '45 min' },
  { value: 60, label: '60 min' },
  { value: 75, label: '75 min' },
  { value: 90, label: '90 min' },
  { value: 120, label: '2 hours' },
];

export const SLOT_INCREMENT_OPTIONS = [
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 60, label: '60 minutes' },
];

export const EVENT_COLORS = [
  '#3B82F6', // blue
  '#10B981', // green
  '#F59E0B', // amber
  '#EF4444', // red
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#F97316', // orange
];

export const DAYS_OF_WEEK = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
] as const;

export type DayOfWeek = typeof DAYS_OF_WEEK[number];

export const DAY_LABELS: Record<DayOfWeek, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

// ============ Helpers ============

export function createDefaultEventType(profileId: string, userId: string): Omit<EventType, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    profileId,
    userId,
    name: '',
    slug: '',
    description: '',
    duration: 30,
    color: EVENT_COLORS[0],
    type: 'one-on-one',
    locationType: 'google-meet',
    availability: { ...DEFAULT_AVAILABILITY },
    dateOverrides: [],
    bufferBefore: 0,
    bufferAfter: 0,
    minNotice: 60, // 1 hour
    maxAdvance: 60, // 60 days
    slotIncrement: 30,
    requiresPayment: false,
    customQuestions: [],
    isActive: true,
    isHidden: false,
    autoCreateLead: false,
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
