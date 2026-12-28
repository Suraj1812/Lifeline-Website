export type CampaignStatus =
  | 'queued'
  | 'scheduled'
  | 'processing'
  | 'paused'
  | 'completed'
  | 'completed_with_errors'
  | 'failed'
  | 'cancelled';

export interface EmailCampaign {
  id: string;
  subject: string;
  body: string;
  htmlBody?: string;
  isHtml: boolean;
  templateId?: string;
  templateName?: string;
  totalLeads: number;
  totalBatches: number;
  sent: number;
  failed: number;
  skipped: number;
  status: CampaignStatus;
  scheduledAt?: string;
  parentCampaignId?: string;
  rootCampaignId?: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  pausedAt?: string;
  pausedReason?: string;
  /** "webhook-throttle" when paused by per-campaign bounce throttle (vs the global flag). */
  pausedBy?: string;
  resumedAt?: string;
  resumedBy?: string;
  cancelledAt?: string;
  cancelledReason?: string;
  /** Only present when the list was requested with groupRetries=true. */
  children?: EmailCampaign[];
  /** Email health guards: how many were selected, how many inactive were skipped or included. */
  selectedCount?: number;
  inactiveSkipped?: number;
  includeInactive?: boolean;
  includeInactiveBy?: string | null;
  inactiveIncluded?: number;
  /** Present on campaigns sent in waves. Keys are "0".."waveCount-1". */
  waveCount?: number;
  waveState?: Record<string, CampaignWave>;
}

/** One wave of a campaign sent in waves (email health guards). */
export interface CampaignWave {
  leadCount: number;
  status: 'pending' | 'sending' | 'sent' | 'stopped';
  processed: number;
  releasedAt: string | null;
  finishedAt: string | null;
  check: { at: string; passed: boolean; rule?: 'bounce' | 'complaint' | 'unsubscribe'; value?: number } | null;
}

/** POST /email/campaign/preview: who a campaign to the selected leads would really reach. */
export interface AudiencePreview {
  selected: number;
  suppressed: number;
  inactive: number;
  willReceive: number;
  willReceiveIfIncludeInactive: number;
  filterEnabled: boolean;
  waves: boolean;
  activeDays: number;
  waveCount: number;
  waveGapMinutes: number;
}

/** A recipient of a campaign that bounced — from the bounced-list endpoint. */
export interface BouncedRecipient {
  leadId: string;
  email: string;
  leadName: string;
  severity: 'permanent' | 'temporary' | null;
  bounceEnum: BounceEnumClient | null;
  bounceCode: string | null;
  eventType: string;
  bouncedAt: string | null;
  alreadySuppressed: boolean;
}

export interface BouncedListResponse {
  items: BouncedRecipient[];
  total: number;
  suppressed: number;
}

/** A still-active lead that bounced (account-wide bounce-cleanup tab). */
export interface BouncedLeadRow {
  leadId: string;
  email: string;
  leadName: string;
  bounceEnum: BounceEnumClient | null;
  bounceCode: string | null;
  bouncedAt: string | null;
  lastSubject: string | null;
}

export interface BouncedLeadsResponse {
  items: BouncedLeadRow[];
  needsCleanup: number;
  alreadySuppressed: number;
  totalPermanentBouncers: number;
  windowDays: number;
}

export type CampaignResultStatus = 'sent' | 'failed' | 'skipped';

export interface EmailCampaignResult {
  id?: string;
  leadId: string;
  email: string;
  leadName: string;
  status: CampaignResultStatus;
  error?: string;
  skipReason?: string;
  messageId?: string;
  processedAt: string;
  batchIndex: number;
}

export interface CampaignEngagement {
  // V2 canonical (unique-recipient semantics)
  deliveredRecipients: number;
  uniqueOpeners: number;
  uniqueClickers: number;
  bouncedRecipients: number;
  complainedRecipients: number;
  unsubscribedRecipients: number;
  totalOpens: number;
  totalClicks: number;
  /** null = no data to compute (num=0 denom=0 or num>0 denom=0 data-integrity) */
  uniqueOpenRate: number | null;
  uniqueClickRate: number | null;

  // V1 legacy (kept during migration window — removed next release)
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  unsubscribed: number;
  botOpens: number;
  openRate: number;
  clickRate: number;
  clickedUrls: Array<{ url: string; count: number; urlHash?: string }>;
}

export type BounceEnumClient =
  | 'mailbox_full'
  | 'user_unknown'
  | 'domain_unknown'
  | 'quota_exceeded'
  | 'spam_block'
  | 'dns_failure'
  | 'auth_failure'
  | 'policy_reject'
  | 'transient'
  | 'other';

export const BOUNCE_ENUM_LABELS: Record<BounceEnumClient, string> = {
  mailbox_full: 'Mailbox full',
  user_unknown: 'Invalid recipient',
  domain_unknown: 'Invalid domain',
  quota_exceeded: 'Message too large',
  spam_block: 'Spam/content block',
  dns_failure: 'DNS failure',
  auth_failure: 'Authentication failure',
  policy_reject: 'Policy rejection',
  transient: 'Temporary failure',
  other: 'Other',
};

export type RecipientSendStatus = 'sent' | 'failed' | 'skipped' | 'not_processed';

export type RecipientMaxEngagement =
  | 'not_processed'
  | 'skipped'
  | 'failed'
  | 'sent'
  | 'delivered'
  | 'opened'
  | 'clicked'
  | 'bounced'
  | 'complained'
  | 'unsubscribed';

export interface RecipientEngagement {
  id: string;
  path: string;
  buildId: string;
  buildAt: string;
  recipientKey: string;
  recipientKind: 'message' | 'lead';
  leadId: string;
  emailMessageId?: string;
  email?: string;
  leadName?: string;
  sendStatus: RecipientSendStatus;
  processedAt?: string;
  failureReason?: string;
  skipReason?: string;
  delivered: boolean;
  deliveredAt?: string;
  opened: boolean;
  openCount: number;
  firstOpenedAt?: string;
  lastOpenedAt?: string;
  clicked: boolean;
  clickCount: number;
  firstClickedAt?: string;
  lastClickedAt?: string;
  bounced: boolean;
  bouncedAt?: string;
  bounceSeverity?: 'permanent' | 'temporary';
  bounceEnum?: BounceEnumClient;
  bounceCode?: string;
  complained: boolean;
  complainedAt?: string;
  unsubscribed: boolean;
  unsubscribedAt?: string;
  clickedUrls: string[];
  maxEngagement: RecipientMaxEngagement;
}

export type RecipientEngageFilter = 'opened' | 'clicked' | 'bounced' | 'complained' | 'unsubscribed';

export interface RecipientEngagementResponse {
  status: 'ready' | 'computing';
  stale?: boolean;
  rebuildingSince?: string;
  recipients: RecipientEngagement[];
  nextCursor?: string;
  total: number;
  builtAt?: string;
  estimatedSeconds?: number;
}
