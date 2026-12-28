/**
 * CRM Lead Types
 * Types for lead management, activities, and tags
 */
import type { LeadAttribution } from '@/functions/src/shared/attributionRules';

import type { WhatsAppConsent } from './whatsapp';

// Lead source types
export type LeadSource = 'program-interest' | 'health-condition' | 'contact-form' | 'checkout' | 'subscription' | 'program-enrollment' | 'selfcare-assessment' | 'callback-request' | 'workshop-registration' | 'workshop-subscription' | 'csv-import' | 'manual' | 'counter-enrollment' | 'cp-booking' | 'landing-page-ads' | 'whatsapp-inbound' | 'app-signup' | 'blog';

// Pipeline types
export type PipelineType = 'program' | 'ecommerce';

// Program pipeline stages
export type ProgramStage =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'consultation-scheduled'
  | 'consultation-done'
  | 'proposal-sent'
  | 'enrolled'
  | 'lost';

// E-commerce pipeline stages
export type EcommerceStage =
  | 'new'
  | 'cart-abandoned'
  | 'contacted'
  | 'purchased'
  | 'repeat'
  | 'lost';

// Combined lead stage (union of both pipelines)
export type LeadStage = ProgramStage | EcommerceStage;

// Lead temperature (based on score)
export type LeadTemperature = 'hot' | 'warm' | 'cold';

// Contact type for contact form leads
export type ContactType = 'individual' | 'care-partner' | 'partnership' | 'media' | 'volunteer';

// Main Lead interface
export interface Lead {
  id: string;

  // Contact Info
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  /**
   * Deterministic-encrypted, normalized E.164 phone — an exact-match index key for
   * inbound lookup (WhatsApp webhook, Dialpad). = encryptPHIText(normalizeE164(phone)).
   * Stays encrypted (preserves the leads PHI-identifier invariant) yet is queryable
   * because AES-CTR/zero-IV is deterministic. Unlike `phone` (which encrypts the raw
   * submitted string and so can't be re-derived), this encrypts the NORMALIZED form,
   * so the same normalize+encrypt on the inbound side yields a matching ciphertext.
   * Built via phoneIndexKey() — identical normalization must run on both client & server.
   */
  phoneE164Enc?: string;
  /**
   * Deterministic-encrypted, normalized (lowercased+trimmed) email — the email twin of
   * `phoneE164Enc`, and an exact-match index key for cross-system contact resolution.
   * Derived by a trigger from the DECRYPTED `email`, so it is one consistent key even
   * though `email` itself is a mix of plaintext and ciphertext across write paths.
   * Built via emailIndexKey() — identical normalization must run on both client & server.
   */
  emailEnc?: string;
  whatsappOptIn?: boolean; // User has opted in to WhatsApp communication

  // Source Tracking
  source: LeadSource;
  sourceDetail?: string;
  originalSource?: LeadSource;   // First-touch source (set once, never overwritten)
  lastSource?: LeadSource;       // Most recent touchpoint (always updated)
  pageUrl?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;              // Google Ads {keyword} macro — actual search query
  utmContent?: string;           // ad creative variant
  workshopId?: string;           // Workshop ID if lead came from workshop registration

  // Landing page (/lp/*) attribution — set when source === 'landing-page-ads'
  landingPageSlug?: string;      // e.g. 'detox-your-health'
  kwVariant?: string;            // matched ?kw= variant (e.g. 'liver-detox') or 'DEFAULT'
  campaignSource?: string;       // e.g. 'gads-dyh-us-apr26'
  leadContext?: {
    referrer?: string;
    userAgent?: string;
    sessionId?: string;
    deviceType?: 'mobile' | 'tablet' | 'desktop' | 'unknown';
    screenResolution?: string;
    landingPageVersion?: string;
  };
  /** Where this person first came from (G1b-1). Set once, never overwritten (FIRST_TOUCH_FIELDS). */
  attribution?: LeadAttribution;

  // Interest/Context
  programInterest?: string;
  healthCondition?: string;
  contactType?: ContactType;
  concern?: string;
  message?: string;
  /** Free-text health-challenge answer from the landing-page hero form (stored as `goal`). */
  goal?: string;
  /** The latest form or booking that marked this person "New Inquiry" (no free text is copied here). */
  lastInquiry?: LeadLastInquiry;

  // Pipeline
  pipeline: PipelineType;
  stage: LeadStage;
  stageChangedAt: string;
  lostReason?: string;

  // Tags
  tags: string[];

  // List/Folder assignment
  listId?: string;  // ID of the lead list this lead belongs to

  // Assignment
  assignedTo?: string;
  assignedToName?: string;

  // Dialpad sync (read-only mirror) — set by the backend contact-sync so the CRM can
  // show that a lead is synced into Dialpad. Reps do all calling/dispositions in Dialpad.
  dialpadContactId?: string;
  dialpadSyncedAt?: string;
  dialpadSyncError?: string;

  // Scoring
  score: number;
  temperature: LeadTemperature;

  // Engagement
  lastContactedAt?: string;
  // Set by the server only: last real engagement (non-bot open/click, order, booking, form).
  lastActiveAt?: string;
  nextFollowUpAt?: string;
  followUpCount: number;

  // Preferred callback time — optional, set when a landing-page lead picks a time on the
  // /lp/* "when's a good time?" step. NOT a real booking — just the lead's stated preference,
  // surfaced to the rep on the LP-Conversions card. Stored as a UTC instant + the lead's IANA
  // tz + a prebuilt human display string (so the rep sees the lead's LOCAL time).
  preferredCallbackAt?: string;          // UTC ISO 8601 instant
  preferredCallbackTimezone?: string;    // IANA zone, e.g. 'America/Chicago' (lead's tz)
  preferredCallbackDisplay?: string;     // e.g. 'Thu Jun 20, 2:00 PM CT'
  preferredCallbackStatus?: 'requested';

  // Self-reported "Where did you hear about us?" — mirrored from the post-enrollment success
  // page (see functions/src/api/attribution.ts). Complements machine-observed UTM/utmTerm by
  // capturing dark-social / word-of-mouth / offline sources. Free text lives in hearAboutUsDetail
  // when the answer is 'other'.
  hearAboutUs?: string;
  hearAboutUsDetail?: string;
  hearAboutUsAt?: string;                // ISO 8601 when the answer was captured
  hearAboutUsSource?: 'enrollment' | 'kyh_booking';

  // Email suppression (legacy — kept for one migration release; read new split fields below)
  emailSuppressionStatus?: 'active' | 'unsubscribed' | 'complained' | 'hard-bounced';
  emailSuppressedAt?: string;
  emailSuppressionReason?: string;  // 'mailgun_unsubscribe' | 'mailgun_complaint' | 'manual' | 'hard_bounce' | 'one_click' | 'user_page' | 'soft_bounce_escalation'

  // Split suppression model (replaces emailSuppressionStatus going forward)
  // marketingEmailStatus: consumer-facing opt-in/out for promotional/bulk mail only
  // deliveryEmailStatus: delivery-level health (bounces, complaints — blocks ALL categories)
  // emailConsent: audit trail for capture context (when, how, where the user opted in)
  marketingEmailStatus?: 'subscribed' | 'unsubscribed' | 'legacy';
  marketingEmailUpdatedAt?: string;
  deliveryEmailStatus?: 'active' | 'hard-bounced' | 'complained';
  deliveryEmailUpdatedAt?: string;
  deliverySoftBounceCount?: number;  // resets on successful delivery; escalates to hard-bounced at 5
  emailConsent?: {
    granted: boolean;
    grantedAt: string;
    source: 'form_submission' | 'explicit_subscribe' | 'purchase' | 'enrollment' | 'csv_import' | 'legacy' | 'user_app';
    sourceDetail?: string;  // form URL, campaign name, CSV filename, etc.
    ipAddress?: string;
  };

  // WhatsApp consent audit (mirror of emailConsent). `whatsappOptIn` is the boolean
  // gate enforced on business-initiated sends; this is the auditable capture/revoke trail
  // (e.g. revoked when the contact replies STOP).
  whatsappConsent?: WhatsAppConsent;

  // Conversion
  convertedAt?: string;
  enrollmentId?: string;
  orderId?: string;
  revenue?: number;
  revenueCurrency?: string;

  // Stripe Customer linkage for CRM payments (create/reuse-by-email; mode-correct because
  // staging/prod leads are separate docs → test vs live customer ids never collide).
  stripeCustomerId?: string;

  // Custom Fields (dynamic fields defined by admin)
  customFields?: Record<string, any>;

  // Metadata
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  /** Bulk-import / migration marker: suppresses staff/customer emails, notifications, and
   *  graph-automation enrollment for this write. Cleared on a real in-app edit. */
  importSilent?: boolean;
  /** CLIENT-ONLY: the region collection this lead was read from when the admin views "All Regions".
   *  Set by firestoreLeadsApi.list(); never written to Firestore (convertDates strips it). */
  region?: LeadRegion;
}

export type LeadRegion = 'global' | 'india';

/** Where and when the latest inquiry came from. `at` is an ISO string when read; written as a Timestamp. */
export interface LeadLastInquiry {
  source: string;
  label: string;
  program?: string;
  at?: string;
}

// Input type for creating leads
export type CreateLeadData = Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'pipeline' | 'stageChangedAt' | 'score' | 'temperature' | 'tags' | 'followUpCount'> & {
  pipeline?: PipelineType;
  stageChangedAt?: string;
  score?: number;
  temperature?: LeadTemperature;
  tags?: string[];
  followUpCount?: number;
};

// Input type for updating leads
export type UpdateLeadData = Partial<Omit<Lead, 'id' | 'createdAt'>>;

// Activity types
export type LeadActivityType =
  | 'note'
  | 'email'
  | 'sms'
  | 'whatsapp'
  | 'call'
  | 'follow-up'
  | 'stage-change'
  | 'tag-added'
  | 'tag-removed'
  | 'assignment'
  | 'system';

// Lead Activity interface
export interface LeadActivity {
  id: string;
  leadId: string;

  type: LeadActivityType;

  // Content
  title: string;
  description?: string;

  // For stage changes
  fromStage?: LeadStage;
  toStage?: LeadStage;

  // For communications
  emailSubject?: string;
  emailBody?: string;
  smsBody?: string;
  whatsappBody?: string;
  callDuration?: number;
  callOutcome?: string;

  // Metadata
  createdAt: string;
  createdBy: string;
  createdByName: string;
}

// Input type for creating activities
export type CreateLeadActivityData = Omit<LeadActivity, 'id' | 'createdAt'>;

// Tag category types
export type TagCategory = 'source' | 'program' | 'condition' | 'status' | 'custom';

// Lead Tag interface
export interface LeadTag {
  id: string;
  name: string;
  color: string;
  category: TagCategory;
  usageCount: number;
  createdAt: string;
}

// Input type for creating tags
export type CreateLeadTagData = Omit<LeadTag, 'id' | 'createdAt' | 'usageCount'>;

// Filter parameters for listing leads
export interface LeadListParams {
  pipeline?: PipelineType;
  stage?: LeadStage | LeadStage[];
  source?: LeadSource | LeadSource[];
  tags?: string[];
  temperature?: LeadTemperature;
  assignedTo?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  orderBy?: 'createdAt' | 'updatedAt' | 'score' | 'stageChangedAt';
  orderDirection?: 'asc' | 'desc';
}

// Stage configuration for UI
export interface StageConfig {
  id: LeadStage;
  label: string;
  color: string;
  bgColor: string;
  icon: string;
  order: number;
}

// Program pipeline stage metadata
export const PROGRAM_STAGES: StageConfig[] = [
  { id: 'new', label: 'New', color: 'text-blue-600', bgColor: 'bg-blue-100 dark:bg-blue-900/30', icon: 'Sparkles', order: 0 },
  { id: 'contacted', label: 'Contacted', color: 'text-yellow-600', bgColor: 'bg-yellow-100 dark:bg-yellow-900/30', icon: 'MessageSquare', order: 1 },
  { id: 'qualified', label: 'Qualified', color: 'text-purple-600', bgColor: 'bg-purple-100 dark:bg-purple-900/30', icon: 'CheckCircle', order: 2 },
  { id: 'consultation-scheduled', label: 'Consultation Scheduled', color: 'text-indigo-600', bgColor: 'bg-indigo-100 dark:bg-indigo-900/30', icon: 'Calendar', order: 3 },
  { id: 'consultation-done', label: 'Consultation Done', color: 'text-cyan-600', bgColor: 'bg-cyan-100 dark:bg-cyan-900/30', icon: 'CalendarCheck', order: 4 },
  { id: 'proposal-sent', label: 'Proposal Sent', color: 'text-orange-600', bgColor: 'bg-orange-100 dark:bg-orange-900/30', icon: 'FileText', order: 5 },
  { id: 'enrolled', label: 'Enrolled', color: 'text-green-600', bgColor: 'bg-green-100 dark:bg-green-900/30', icon: 'UserCheck', order: 6 },
  { id: 'lost', label: 'Lost', color: 'text-red-600', bgColor: 'bg-red-100 dark:bg-red-900/30', icon: 'UserX', order: 7 },
];

// E-commerce pipeline stage metadata
export const ECOMMERCE_STAGES: StageConfig[] = [
  { id: 'new', label: 'New', color: 'text-blue-600', bgColor: 'bg-blue-100 dark:bg-blue-900/30', icon: 'Sparkles', order: 0 },
  { id: 'cart-abandoned', label: 'Cart Abandoned', color: 'text-amber-600', bgColor: 'bg-amber-100 dark:bg-amber-900/30', icon: 'ShoppingCart', order: 1 },
  { id: 'contacted', label: 'Contacted', color: 'text-yellow-600', bgColor: 'bg-yellow-100 dark:bg-yellow-900/30', icon: 'MessageSquare', order: 2 },
  { id: 'purchased', label: 'Purchased', color: 'text-green-600', bgColor: 'bg-green-100 dark:bg-green-900/30', icon: 'ShoppingBag', order: 3 },
  { id: 'repeat', label: 'Repeat Customer', color: 'text-emerald-600', bgColor: 'bg-emerald-100 dark:bg-emerald-900/30', icon: 'RefreshCw', order: 4 },
  { id: 'lost', label: 'Lost', color: 'text-red-600', bgColor: 'bg-red-100 dark:bg-red-900/30', icon: 'UserX', order: 5 },
];

// Backward-compatible alias
export const LEAD_STAGES = PROGRAM_STAGES;

// Pipeline stages lookup
export const PIPELINE_STAGES: Record<PipelineType, StageConfig[]> = {
  program: PROGRAM_STAGES,
  ecommerce: ECOMMERCE_STAGES,
};

// Source metadata
export const LEAD_SOURCES: { id: LeadSource; label: string; icon: string }[] = [
  { id: 'program-interest', label: 'Showed Interest', icon: 'BookOpen' },
  { id: 'health-condition', label: 'Health Inquiry', icon: 'Heart' },
  { id: 'contact-form', label: 'Contacted Us', icon: 'Mail' },
  { id: 'checkout', label: 'Started Purchase', icon: 'ShoppingCart' },
  { id: 'subscription', label: 'Subscription', icon: 'RefreshCw' },
  { id: 'program-enrollment', label: 'Purchased Online', icon: 'GraduationCap' },
  { id: 'selfcare-assessment', label: 'Took Assessment', icon: 'Heart' },
  { id: 'callback-request', label: 'Requested Callback', icon: 'Phone' },
  { id: 'workshop-registration', label: 'Workshop Sign-up', icon: 'Calendar' },
  { id: 'workshop-subscription', label: 'Workshop Subscriber', icon: 'Bell' },
  { id: 'csv-import', label: 'Imported', icon: 'Upload' },
  { id: 'manual', label: 'Added Manually', icon: 'PlusCircle' },
  { id: 'counter-enrollment', label: 'Manual Enrollment', icon: 'Store' },
  { id: 'cp-booking', label: 'Booked CP Session', icon: 'UserCheck' },
  { id: 'landing-page-ads', label: 'Paid Campaign Landing', icon: 'Target' },
  { id: 'app-signup', label: 'App Sign-up', icon: 'Smartphone' },
  { id: 'blog', label: 'Blog', icon: 'Newspaper' },
];

// Lost reason options
export const LOST_REASONS = [
  'Not interested',
  'Budget constraints',
  'Bad timing',
  'Went with competitor',
  'No response / Unresponsive',
  'Not a good fit',
  'Other',
] as const;

// Temperature metadata
export const LEAD_TEMPERATURES: { id: LeadTemperature; label: string; emoji: string; color: string }[] = [
  { id: 'hot', label: 'Hot', emoji: '🔥', color: 'text-red-500' },
  { id: 'warm', label: 'Warm', emoji: '🌡️', color: 'text-orange-500' },
  { id: 'cold', label: 'Cold', emoji: '❄️', color: 'text-blue-500' },
];

// Helper to determine pipeline from source
export function getPipelineForSource(source: LeadSource): PipelineType {
  if (source === 'checkout' || source === 'subscription') {
    return 'ecommerce';
  }
  // counter-enrollment is program pipeline (high intent, already paid)
  return 'program';
}

// Helper to get terminal stages for a pipeline
export function getTerminalStages(pipeline: PipelineType): LeadStage[] {
  if (pipeline === 'ecommerce') {
    return ['purchased', 'repeat', 'lost'];
  }
  return ['enrolled', 'lost'];
}

// Helper to create empty lead
export function createEmptyLead(): CreateLeadData {
  return {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    source: 'manual',
    pipeline: 'program',
    stage: 'new',
    stageChangedAt: new Date().toISOString(),
    tags: [],
    score: 0,
    temperature: 'cold',
    followUpCount: 0,
  };
}

// Helper to get stage config
export function getStageConfig(stage: LeadStage, pipeline?: PipelineType): StageConfig {
  const stages = pipeline ? PIPELINE_STAGES[pipeline] : [...PROGRAM_STAGES, ...ECOMMERCE_STAGES];
  return stages.find(s => s.id === stage) || PROGRAM_STAGES[0];
}

// Helper to get temperature config
export function getTemperatureConfig(temperature: LeadTemperature) {
  return LEAD_TEMPERATURES.find(t => t.id === temperature) || LEAD_TEMPERATURES[2];
}

// Helper to get source config
export function getSourceConfig(source: LeadSource) {
  return LEAD_SOURCES.find(s => s.id === source) || LEAD_SOURCES[4];
}

// Helper to format lead name
export function formatLeadName(lead: Pick<Lead, 'firstName' | 'lastName'>): string {
  return `${lead.firstName} ${lead.lastName}`.trim() || 'Unknown';
}
