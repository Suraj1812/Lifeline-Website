export type JourneyEventType =
  | 'email_sent' | 'email_accepted' | 'email_delivered' | 'email_opened' | 'email_clicked'
  | 'email_bounced' | 'email_complained' | 'email_temporary_failure' | 'email_unsubscribed'
  | 'page_viewed' | 'form_started' | 'form_submitted'
  | 'cart_added' | 'cart_removed' | 'checkout_started' | 'order_placed'
  | 'cta_clicked'
  | 'program_enrolled' | 'workshop_registered'
  | 'program_enrollment_abandoned' | 'checkout_completed'
  | 'user_signed_up' | 'user_logged_in'
  | 'app_login' | 'app_session_start' | 'app_feature_used'
  | 'session_started' | 'identity_linked'
  | 'scroll_depth_reached' | 'admin_session_flagged'
  | 'note_added' | 'call_logged' | 'sms_sent' | 'whatsapp_sent'
  | 'stage_changed' | 'lead_assigned' | 'tag_changed'
  | 'booking_started' | 'booking_scheduled'
  | 'kyh_prep_shown' | 'kyh_prep_back' | 'kyh_prep_confirmed';

export interface JourneyEvent {
  id: string;
  sessionId: string;
  // Long-lived first-party visitor ID (lifeline_vid); spans sessions
  visitorId?: string;
  leadId?: string;
  userId?: string;
  email?: string;
  eventType: JourneyEventType;
  timestamp: string;
  source: 'website' | 'email' | 'app' | 'webhook' | 'system' | 'crm';
  channel?: string;

  // Email-specific
  emailMessageId?: string;
  emailCampaignId?: string;
  emailTemplateId?: string;
  emailSubject?: string;

  // Page-specific
  pageUrl?: string;
  pagePath?: string;
  pageTitle?: string;
  pageReferrer?: string;

  // UTM tracking
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;

  // Ad-platform click-ID attribution (fbclid, gclid, …) + derived channel
  clickId?: string;
  clickNetwork?: string;   // facebook | google | tiktok | bing | …
  channelGuess?: string;   // derived first-touch channel

  // Lifeline Tracking Token
  llt?: string;

  // Event-specific context
  metadata?: Record<string, unknown>;

  // Bot detection
  isBot?: boolean;
  botConfidence?: number;

  // Consent state at event time
  consentAnalytics?: boolean;

  // Device info
  userAgent?: string;
  deviceType?: string;

  createdAt: string;
}

export interface JourneySession {
  id: string;
  visitorId?: string;
  leadId?: string;
  userId?: string;
  email?: string;
  firstPageUrl: string;
  firstReferrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  firstClickId?: string;
  firstClickNetwork?: string;
  channelGuess?: string;
  llt?: string;
  deviceType?: string;
  pageViewCount: number;
  eventCount: number;
  firstEventAt: string;
  lastEventAt: string;
  isIdentified: boolean;
  identifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface JourneyDailyStat {
  id: string;
  totalPageViews: number;
  uniqueSessions: number;
  uniqueIdentifiedVisitors: number;
  emailsSent: number;
  emailsOpened: number;
  emailsClicked: number;
  emailsBounced: number;
  emailsAccepted: number;
  emailsDelivered: number;
  emailsComplained: number;
  emailsTemporaryFailed: number;
  emailsUnsubscribed: number;
  emailOpenRate: number;
  emailClickRate: number;
  formsSubmitted: number;
  checkoutsStarted: number;
  ordersPlaced: number;
  programsEnrolled: number;
  workshopsRegistered: number;
  topPages: Array<{ path: string; views: number }>;
  byChannel: Record<string, { sessions: number; pageViews: number; conversions: number }>;
  byUtmSource: Record<string, { sessions: number; conversions: number }>;
  byUtmCampaign: Record<string, { sessions: number; conversions: number; revenue: number }>;
  updatedAt: string;

  // Flow visualization data (optional, populated by aggregation)
  flowNodes?: FlowNodeStats[];
  flowEdges?: FlowEdgeStats[];
  flowPaths?: FlowPathEntry[];
}

export interface FlowNodeStats {
  node: string;
  sessionCount: number;
  identifiedCount: number;
  anonymousCount: number;
  backtracedCount?: number;  // CRM-derived conversions without journey tracking
}

export interface FlowEdgeStats {
  from: string;
  to: string;
  count: number;
}

export interface FlowPathEntry {
  path: string[];
  count: number;
}

// Attribution model types
export type AttributionConfidence = 'high' | 'medium' | 'low';

export interface TouchpointAttribution {
  eventId: string;
  eventType: JourneyEventType;
  channel?: string;
  utmSource?: string;
  utmCampaign?: string;
  timestamp: string;
  weight: number;
}

export interface ConversionAttribution {
  conversionEventId: string;
  conversionType: 'order_placed' | 'program_enrolled' | 'workshop_registered';
  leadId: string;
  touchpoints: TouchpointAttribution[];
  confidence: AttributionConfidence;
  firstTouch?: TouchpointAttribution;
  lastTouch?: TouchpointAttribution;
  computedAt: string;
}

// Identity matching confidence
export type IdentityMatchConfidence = 'hard' | 'medium' | 'soft';
