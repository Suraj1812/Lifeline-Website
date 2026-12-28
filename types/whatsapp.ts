/**
 * WhatsApp two-way conversation types (CRM inbox).
 *
 * Source of truth for the inbox + per-contact thread. Two collections:
 *   - lifeline_whatsapp_conversations : one doc per contact (doc id = E.164 wa_id)
 *   - lifeline_whatsapp_messages      : one doc per message (both directions)
 *
 * Message `body` and the conversation `lastMessageText` preview are stored
 * ENCRYPTED at rest (EncryptionHandler, same deterministic AES as lead PHI) and
 * decrypted in the UI on read — mirror of how lead firstName/email/phone are handled.
 */

export type WhatsAppDirection = 'inbound' | 'outbound';

export type WhatsAppMessageStatus =
  | 'queued' // accepted locally, not yet sent to Meta
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed';

export type WhatsAppMessageType =
  | 'text'
  | 'template'
  | 'image'
  | 'document'
  | 'audio'
  | 'video'
  | 'sticker'
  | 'location'
  | 'contacts'
  | 'interactive'
  | 'button'
  | 'reaction'
  | 'unknown';

export type WhatsAppConversationStatus = 'open' | 'closed';

/** A WhatsApp conversation with a single contact. Doc id = E.164 wa_id. */
export interface WhatsAppConversation {
  id: string;
  leadId: string | null;
  phone: string; // E.164
  displayName: string; // WhatsApp profile name or lead name
  lastMessageText: string; // decrypted preview (encrypted at rest)
  lastMessageAt: string; // ISO 8601
  lastDirection: WhatsAppDirection;
  unreadCount: number;
  /** last inbound time + 24h. While now < cswExpiresAt, free-form sends are allowed. */
  cswExpiresAt: string | null; // ISO 8601
  assignedTo: string | null;
  assignedToName: string | null;
  status: WhatsAppConversationStatus;
  /** AI agent paused for this conversation (handed off to a human). */
  botPaused?: boolean;
  /** Flagged for human attention (set on handoff) — surfaced as an orange dot in the inbox. */
  needsHuman?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A single WhatsApp message (inbound or outbound). */
export interface WhatsAppMessage {
  id: string;
  conversationId: string; // E.164 wa_id (matches conversation doc id)
  leadId: string | null;
  phone: string; // E.164
  direction: WhatsAppDirection;
  type: WhatsAppMessageType;
  body: string; // decrypted (encrypted at rest)
  templateName: string | null;
  /** Meta message id (wamid.*) — dedupe + status-correlation key. */
  wamid: string | null;
  status: WhatsAppMessageStatus;
  /** status -> ISO timestamp, e.g. { sent: '...', delivered: '...', read: '...' } */
  statusEvents?: Record<string, string>;
  error: string | null;
  createdAt: string;
  createdBy: string | null;
}

/** Consent audit trail for WhatsApp (mirrors lead.emailConsent). */
export interface WhatsAppConsent {
  granted: boolean;
  grantedAt: string;
  source: 'inbound_message' | 'form_submission' | 'manual' | 'csv_import' | 'booking' | 'purchase';
  sourceDetail?: string;
  revokedAt?: string; // set when the contact replies STOP
}

/** WhatsApp customer-service window: 24h from last inbound message. */
export const WHATSAPP_CSW_MS = 24 * 60 * 60 * 1000;

/** True if free-form (non-template) sends are currently allowed for the conversation. */
export function isWithinCsw(cswExpiresAt: string | null | undefined, now: number = Date.now()): boolean {
  if (!cswExpiresAt) return false;
  const expires = new Date(cswExpiresAt).getTime();
  return Number.isFinite(expires) && now < expires;
}
