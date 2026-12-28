/**
 * WhatsApp Template Types
 * Types and constants for the WhatsApp Template Management System
 */

export type WhatsAppTemplateStatus = 'local_draft' | 'APPROVED' | 'PENDING' | 'REJECTED' | 'PAUSED' | 'DISABLED';
export type WhatsAppTemplateCategory = 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';

// Interactive template buttons (Meta: BUTTONS component). Quick-reply routes back into the app;
// url/phone_number are call-to-action buttons.
export type WhatsAppButtonType = 'quick_reply' | 'url' | 'phone_number';
export interface WhatsAppTemplateButton {
  type: WhatsAppButtonType;
  text: string;            // button label (Meta limit: 25 chars)
  url?: string;            // for type 'url'
  phoneNumber?: string;    // for type 'phone_number' (E.164, e.g. +15551234567)
}

// Header can be plain text or media (Meta: HEADER component format).
export type WhatsAppHeaderFormat = 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';

export interface WhatsAppTemplate {
  id: string;
  name: string;           // slug for Meta API (e.g., "welcome_message")
  displayName: string;     // human-readable (e.g., "Welcome Message")
  category: WhatsAppTemplateCategory;
  language: string;        // e.g., "en_US"
  bodyText: string;        // template body with {{firstName}}, {{programName}} named variables
  headerText?: string;     // optional header (TEXT format)
  headerFormat?: WhatsAppHeaderFormat; // defaults to TEXT; media types use headerMediaUrl
  headerMediaUrl?: string; // sample media URL for IMAGE/VIDEO/DOCUMENT header (approval example)
  footerText?: string;     // optional footer
  buttons?: WhatsAppTemplateButton[]; // optional interactive buttons (quick-reply + CTA)
  status: WhatsAppTemplateStatus;
  metaTemplateId?: string; // populated after sync with Meta
  metaCategory?: WhatsAppTemplateCategory; // Meta's EFFECTIVE category (from Sync with Meta). Meta can re-classify a
                                           // requested UTILITY into MARKETING when content reads promotional — and a
                                           // MARKETING effective category is what silently blocks US (+1) delivery.
  categoryMismatch?: boolean; // true when metaCategory is set and differs from the requested `category`
  rejectionReason?: string; // Meta's reason when status === 'REJECTED'
  positionalMapping?: Record<string, number>; // maps named vars to Meta positions, server-side only
  variables: string[];     // extracted variable names ["firstName", "programName"]
  isActive: boolean;
  usageCount: number;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  createdByName: string;
}

export type CreateWhatsAppTemplateData = Omit<WhatsAppTemplate, 'id' | 'createdAt' | 'updatedAt' | 'usageCount' | 'lastUsedAt' | 'metaTemplateId'>;

export type UpdateWhatsAppTemplateData = Partial<Omit<WhatsAppTemplate, 'id' | 'createdAt'>>;

// MARKETING is intentionally NOT offered for new/edited templates (2026-07-09): Meta has
// paused delivery of MARKETING-category templates to US (+1) numbers since Apr 2025 — they
// silently fail. Register content under UTILITY instead (Meta may re-categorize blatantly
// promotional utility templates on review; worst case is a reword + resubmit).
// The type keeps 'MARKETING' so existing docs still render.
export const WHATSAPP_TEMPLATE_CATEGORIES: Array<{ id: WhatsAppTemplateCategory; label: string; description: string }> = [
  { id: 'UTILITY', label: 'Utility', description: 'Order updates, account alerts, appointment reminders' },
  { id: 'AUTHENTICATION', label: 'Authentication', description: 'OTP codes, verification' },
];

/** True when a template can actually be delivered from our send surfaces (MARKETING is disabled — doesn't deliver to US numbers). */
export function isSendableTemplateCategory(category: WhatsAppTemplateCategory): boolean {
  return category !== 'MARKETING';
}

export const WHATSAPP_MAX_BODY_LENGTH = 1024;
export const WHATSAPP_MAX_BUTTONS = 10;         // Meta: up to 10 buttons total per template
export const WHATSAPP_MAX_BUTTON_TEXT = 25;     // Meta: button label max length
export const WHATSAPP_HEADER_FORMATS: Array<{ id: WhatsAppHeaderFormat; label: string }> = [
  { id: 'TEXT', label: 'Text' },
  { id: 'IMAGE', label: 'Image' },
  { id: 'VIDEO', label: 'Video' },
  { id: 'DOCUMENT', label: 'Document' },
];

export function extractVariables(text: string): string[] {
  const matches = text.match(/\{\{(\w+)\}\}/g) || [];
  return [...new Set(matches.map(m => m.replace(/\{\{|\}\}/g, '')))];
}

export function replaceVariables(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, varName) => values[varName] || match);
}
