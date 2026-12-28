/**
 * Scheduled Email types
 */
export interface ScheduledEmail {
  id: string;
  scheduledAt: string;        // ISO timestamp — when to send
  status: 'pending' | 'sending' | 'sent' | 'failed' | 'cancelled';

  // Email content
  to: string;
  toName?: string;
  subject: string;
  body: string;
  htmlBody?: string;
  isHtml: boolean;
  templateId?: string;

  // CRM linkage
  leadId?: string;
  campaignId?: string;

  // Metadata
  createdBy: string;
  createdByName: string;
  createdAt: string;
  sentAt?: string;
  cancelledAt?: string;
  error?: string;
  retryCount?: number;
}
