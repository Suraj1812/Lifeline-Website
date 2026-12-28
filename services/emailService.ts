/**
 * Email Service
 * Handles sending emails via Mailgun through Firebase Functions API
 */

// Email template types
export type EmailTemplateId =
  | 'welcome'
  | 'follow-up'
  | 'program-info'
  | 'consultation-reminder'
  | 'abandoned-checkout'
  | 'enrollment-confirmation'
  | 'custom';

export interface EmailTemplate {
  id: EmailTemplateId;
  name: string;
  subject: string;
  body: string;
  category: 'onboarding' | 'follow-up' | 'transactional' | 'marketing';
}

// All available email templates
export const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: 'welcome',
    name: 'Welcome Email',
    category: 'onboarding',
    subject: 'Welcome to Lifeline - Your Journey to Better Health Begins',
    body: `Dear {{firstName}},

Thank you for your interest in Lifeline Wellness Institute. We're excited to help you on your wellness journey.

At Lifeline, we specialize in personalized health programs that address your unique needs and goals. Whether you're interested in our residential program, Transform Your Health (TYH at home), or our other wellness offerings, we're here to guide you every step of the way.

I'd love to learn more about your health goals. Would you be available for a brief call this week? Please reply to this email with a few times that work for you.

Looking forward to connecting with you.

Warm regards,
The Lifeline Team
Lifeline Wellness Institute
www.atlifeline.org`,
  },
  {
    id: 'follow-up',
    name: 'Follow-up Email',
    category: 'follow-up',
    subject: 'Following Up - Lifeline Programs',
    body: `Dear {{firstName}},

I wanted to follow up on our previous conversation about Lifeline's programs.

I understand that choosing the right wellness program is an important decision. I'm here to answer any questions you might have and help you find the best fit for your needs.

Some things I can help with:
- Detailed program information
- Scheduling a consultation call
- Discussing payment options
- Addressing any concerns

Please don't hesitate to reach out. I'm happy to help in any way I can.

Best regards,
The Lifeline Team`,
  },
  {
    id: 'program-info',
    name: 'Program Information',
    category: 'onboarding',
    subject: 'Information About {{programName}} - Lifeline',
    body: `Dear {{firstName}},

Thank you for your interest in our {{programName}} program!

Here's what you can expect from this program:

**Program Overview:**
Our {{programName}} program is designed to help you achieve lasting wellness through personalized care and evidence-based practices.

**What's Included:**
- Personalized assessment and care plan
- Regular coaching sessions with certified Care Partners
- Access to the Lifeline App with Welly AI support
- Community support and resources

**Next Steps:**
The next step would be to schedule a consultation call where we can:
- Discuss your health goals in detail
- Answer any questions about the program
- Determine if this is the right fit for you

Would you like to schedule a call? You can reply to this email with your availability, and we'll set something up.

Best regards,
The Lifeline Team`,
  },
  {
    id: 'consultation-reminder',
    name: 'Consultation Reminder',
    category: 'transactional',
    subject: 'Reminder: Your Consultation with Lifeline Tomorrow',
    body: `Dear {{firstName}},

This is a friendly reminder about your upcoming consultation with Lifeline Wellness Institute scheduled for tomorrow.

**Consultation Details:**
- Date: [Date]
- Time: [Time]
- Duration: Approximately 30 minutes

**What to Prepare:**
- Any questions you have about our programs
- Your health goals and priorities
- Any relevant health history you'd like to share

If you need to reschedule, please reply to this email or call us at our office.

We look forward to speaking with you!

Best regards,
The Lifeline Team`,
  },
  {
    id: 'abandoned-checkout',
    name: 'Abandoned Checkout Recovery',
    category: 'marketing',
    subject: 'Did you forget something? Your cart is waiting',
    body: `Dear {{firstName}},

We noticed you started a purchase on our store but didn't complete it. Your items are still waiting for you!

If you have any questions about your order or need help completing your purchase, we're here to assist.

Common questions we can help with:
- Product information and recommendations
- Shipping options and delivery times
- Payment methods available

Simply visit our store to complete your order, or reply to this email if you need any assistance.

Best regards,
The Lifeline Team

P.S. If you experienced any technical issues during checkout, please let us know so we can help resolve them.`,
  },
  {
    id: 'enrollment-confirmation',
    name: 'Enrollment Confirmation',
    category: 'transactional',
    subject: 'Welcome to {{programName}} - Enrollment Confirmed!',
    body: `Dear {{firstName}},

Congratulations! Your enrollment in {{programName}} has been confirmed. We're thrilled to have you join the Lifeline family.

**Your Enrollment Details:**
- Program: {{programName}}
- Start Date: [Start Date]
- Your Care Partner: [Care Partner Name]

**Next Steps:**
1. Download the Lifeline App (if you haven't already)
2. Complete your initial health assessment in the app
3. Schedule your first coaching session with your Care Partner
4. Join our online community to connect with other participants

**Getting Started:**
- iOS App: [App Store Link]
- Android App: [Play Store Link]

If you have any questions before your program begins, please don't hesitate to reach out.

We're excited to support you on your wellness journey!

Warm regards,
The Lifeline Team`,
  },
  {
    id: 'custom',
    name: 'Custom Email',
    category: 'follow-up',
    subject: '',
    body: '',
  },
];

// Email sending interface
export interface SendEmailParams {
  to: string;
  toName?: string;
  subject: string;
  body: string;
  htmlBody?: string;
  isHtml?: boolean;
  templateId?: EmailTemplateId | string;
  replyTo?: string;
  leadId?: string;
  campaignId?: string;
  overrideSuppression?: boolean;
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

// Template variable replacements
export interface TemplateVariables {
  firstName?: string;
  lastName?: string;
  email?: string;
  programName?: string;
  programId?: string;
  orderId?: string;
  [key: string]: string | undefined;
}

/**
 * Process template string with variables
 */
export function processTemplate(template: string, variables: TemplateVariables): string {
  let processed = template;
  Object.entries(variables).forEach(([key, value]) => {
    const regex = new RegExp(`{{${key}}}`, 'g');
    processed = processed.replace(regex, value || '');
  });
  return processed;
}

/**
 * Get template by ID
 */
export function getEmailTemplate(templateId: EmailTemplateId): EmailTemplate | undefined {
  return EMAIL_TEMPLATES.find(t => t.id === templateId);
}

/**
 * Get templates by category
 */
export function getTemplatesByCategory(category: EmailTemplate['category']): EmailTemplate[] {
  return EMAIL_TEMPLATES.filter(t => t.category === category);
}

// API endpoint for email service
const EMAIL_API_URL = import.meta.env.VITE_API_URL || 'https://us-central1-covid19-coupon-game.cloudfunctions.net/api';

/**
 * Send email via Firebase Function API (calls Mailgun)
 */
export async function sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
  try {
    const { auth } = await import('./firebase');
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${EMAIL_API_URL}/email/send`, {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      try {
        const errorData = await response.json();
        return { success: false, error: errorData.error || `HTTP ${response.status}: ${response.statusText}` };
      } catch {
        return { success: false, error: `HTTP ${response.status}: ${response.statusText}` };
      }
    }

    const result = await response.json();
    return result;
  } catch (error: any) {
    console.error('Error sending email:', error);
    return {
      success: false,
      error: error.message || 'Failed to send email',
    };
  }
}

/**
 * Send a one-off TEST email to any address (no lead required) — for the automation
 * builder's Send-email "Test send". Hits /email/send-test (transactional, no marketing guard).
 */
export async function sendTestEmail(params: { to: string; subject: string; body: string }): Promise<SendEmailResult> {
  try {
    const { auth } = await import('./firebase');
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(`${EMAIL_API_URL}/email/send-test`, {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    if (!response.ok) {
      try {
        const errorData = await response.json();
        return { success: false, error: errorData.error || `HTTP ${response.status}` };
      } catch {
        return { success: false, error: `HTTP ${response.status}` };
      }
    }
    return await response.json();
  } catch (error: any) {
    return { success: false, error: error.message || 'Failed to send test email' };
  }
}

/**
 * Send templated email
 */
export async function sendTemplatedEmail(
  templateId: EmailTemplateId,
  to: string,
  toName: string,
  variables: TemplateVariables,
  customSubject?: string,
  customBody?: string
): Promise<SendEmailResult> {
  const template = getEmailTemplate(templateId);
  if (!template && templateId !== 'custom') {
    return { success: false, error: 'Template not found' };
  }

  const subject = customSubject || (template ? processTemplate(template.subject, variables) : '');
  const body = customBody || (template ? processTemplate(template.body, variables) : '');

  return sendEmail({
    to,
    toName,
    subject,
    body,
    templateId,
  });
}

// Import Firestore email templates service
import { firestoreEmailTemplatesApi } from './firestoreEmailTemplates';
import type { EmailTemplate as FirestoreEmailTemplate, TemplateCategory } from '../types/emailTemplate';

/**
 * Get all email templates from Firestore
 */
export async function getAllEmailTemplates(): Promise<FirestoreEmailTemplate[]> {
  try {
    return await firestoreEmailTemplatesApi.listActive();
  } catch (error) {
    console.error('Error fetching email templates:', error);
    return [];
  }
}

/**
 * Get email templates from Firestore grouped by category
 */
export async function getEmailTemplatesGroupedByCategory(): Promise<Record<TemplateCategory, FirestoreEmailTemplate[]>> {
  try {
    return await firestoreEmailTemplatesApi.listGroupedByCategory();
  } catch (error) {
    console.error('Error fetching grouped email templates:', error);
    return {
      onboarding: [],
      'follow-up': [],
      transactional: [],
      marketing: [],
      custom: [],
    };
  }
}

/**
 * Increment template usage count when an email is sent
 */
export async function trackTemplateUsage(templateId: string): Promise<void> {
  try {
    await firestoreEmailTemplatesApi.incrementUsage(templateId);
  } catch (error) {
    console.error('Error tracking template usage:', error);
  }
}

/**
 * Get email engagement history for a specific lead
 */
export async function getLeadEmailHistory(leadId: string): Promise<{
  emails: Array<{
    emailMessageId: string;
    to: string;
    subject: string;
    templateId?: string;
    sentAt: string;
    status: string;
    deliveryTimeline: Array<{ event: string; timestamp: string; isBot?: boolean; url?: string }>;
    openCount: number;
    clickCount: number;
    botOpenCount: number;
  }>;
  stats: { totalSent: number; totalDelivered: number; totalOpened: number; totalClicked: number; openRate: number; clickRate: number };
  suppressionStatus: string | null;
}> {
  try {
    const { auth } = await import('./firebase');
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(`${EMAIL_API_URL}/email/lead/${leadId}/history`, { headers });
    const data = await response.json();
    return { emails: data.emails || [], stats: data.stats || { totalSent: 0, totalDelivered: 0, totalOpened: 0, totalClicked: 0, openRate: 0, clickRate: 0 }, suppressionStatus: data.suppressionStatus || null };
  } catch (error) {
    console.error('Error fetching lead email history:', error);
    return { emails: [], stats: { totalSent: 0, totalDelivered: 0, totalOpened: 0, totalClicked: 0, openRate: 0, clickRate: 0 }, suppressionStatus: null };
  }
}

/**
 * Schedule an email for later delivery
 */
export async function scheduleEmail(params: SendEmailParams & { scheduledAt: string }): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const { auth } = await import('./firebase');
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(`${EMAIL_API_URL}/email/schedule`, {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      try {
        const errorData = await response.json();
        return { success: false, error: errorData.error || `HTTP ${response.status}: ${response.statusText}` };
      } catch {
        return { success: false, error: `HTTP ${response.status}: ${response.statusText}` };
      }
    }

    return await response.json();
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : 'Failed to schedule email' };
  }
}

/**
 * Cancel a scheduled email
 */
export async function cancelScheduledEmail(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { auth } = await import('./firebase');
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(`${EMAIL_API_URL}/email/schedule/${id}`, {
      method: 'DELETE',
      headers,
    });

    return await response.json();
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : 'Failed to cancel' };
  }
}

/**
 * Get scheduled emails
 */
export async function getScheduledEmails(filters?: { status?: string; leadId?: string }): Promise<{ items: any[]; total: number }> {
  try {
    const { auth } = await import('./firebase');
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.leadId) params.set('leadId', filters.leadId);

    const response = await fetch(`${EMAIL_API_URL}/email/scheduled?${params}`, { headers });
    const data = await response.json();
    return { items: data.items || [], total: data.total || 0 };
  } catch (error) {
    console.error('Error fetching scheduled emails:', error);
    return { items: [], total: 0 };
  }
}

// Export default email service object
export const emailService = {
  templates: EMAIL_TEMPLATES,
  getTemplate: getEmailTemplate,
  getTemplatesByCategory,
  processTemplate,
  sendEmail,
  sendTemplatedEmail,
  getAllEmailTemplates,
  getEmailTemplatesGroupedByCategory,
  trackTemplateUsage,
  getLeadEmailHistory,
  scheduleEmail,
  cancelScheduledEmail,
  getScheduledEmails,
};

export default emailService;
