/**
 * Types for the email deliverability kill-switch and config docs.
 * Mirrors the backend schema in functions/src/utils/emailHoldFlag.ts +
 * functions/src/utils/emailHoldConfig.ts.
 */

export type HoldMode = 'auto' | 'manual';

export interface EmailHoldDoc {
  paused: boolean;
  reason: string | null;
  holdMode: HoldMode;
  /** ISO-string OR Firestore Timestamp; readers should normalize. */
  firstTrippedAt: string | { seconds: number; nanoseconds: number } | null;
  lastAlertAt: string | { seconds: number; nanoseconds: number } | null;
  source: string;
  updatedAt: string | { seconds: number; nanoseconds: number } | null;
}

export interface EmailHealthConfig {
  autoClearEnabled: boolean;
  recoveryBouncePct: number;
  recoveryComplaintPct: number;
  recoveryUnsubscribePct: number;
  recoveryWindowMinutes: number;
  recoveryMinSample: number;
  recoveryTimeoutHours: number;
  perCampaignThresholdPct: number;
  perCampaignMinSample: number;
}

export const EMAIL_HEALTH_CONFIG_DEFAULTS: EmailHealthConfig = {
  autoClearEnabled: true,
  recoveryBouncePct: 3.0,
  recoveryComplaintPct: 0.05,
  recoveryUnsubscribePct: 2.0,
  recoveryWindowMinutes: 180,
  recoveryMinSample: 50,
  recoveryTimeoutHours: 24,
  perCampaignThresholdPct: 5.0,
  perCampaignMinSample: 50,
};

export type OpsAuditAction =
  | 'email-hold-clear'             // manual clear via UI
  | 'email-hold-set-manual'        // fresh manual hold
  | 'email-hold-escalate-to-manual'// existing auto hold escalated to manual
  | 'email-hold-auto-clear';       // monitor cleared automatically

export interface OpsAuditEntry {
  action: OpsAuditAction;
  actor: string;
  actorUid?: string | null;
  reason: string;
  before: Partial<EmailHoldDoc> | null;
  timestamp: string | { seconds: number; nanoseconds: number };
}
