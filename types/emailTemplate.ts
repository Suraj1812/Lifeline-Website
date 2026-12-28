/**
 * Email Template Types
 * Types and constants for the Email Template Management System
 */

// Template categories
export type TemplateCategory = 'onboarding' | 'follow-up' | 'transactional' | 'marketing' | 'custom';

// Email Template interface
export interface EmailTemplate {
  id: string;
  name: string;
  description?: string;
  subject: string;
  body: string;           // Plain text version
  htmlBody?: string;      // HTML version (optional)
  isHtml: boolean;        // Use HTML when sending?
  category: TemplateCategory;
  isActive: boolean;
  isSystem: boolean;      // System templates can't be deleted
  variables: string[];    // Track which variables are used
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  createdByName: string;
  usageCount: number;
  lastUsedAt?: string;
}

// Data for creating a new template
export interface CreateEmailTemplateData {
  name: string;
  description?: string;
  subject: string;
  body: string;
  htmlBody?: string;
  isHtml: boolean;
  category: TemplateCategory;
  isActive?: boolean;
  isSystem?: boolean;
  variables?: string[];
  createdBy: string;
  createdByName: string;
}

// Data for updating a template
export interface UpdateEmailTemplateData {
  name?: string;
  description?: string;
  subject?: string;
  body?: string;
  htmlBody?: string;
  isHtml?: boolean;
  category?: TemplateCategory;
  isActive?: boolean;
  variables?: string[];
}

// Template variable definition
export interface TemplateVariable {
  key: string;
  label: string;
  description: string;
  example: string;
}

// Available template variables
export const TEMPLATE_VARIABLES: TemplateVariable[] = [
  {
    key: 'firstName',
    label: 'First Name',
    description: "Lead's first name",
    example: 'John',
  },
  {
    key: 'lastName',
    label: 'Last Name',
    description: "Lead's last name",
    example: 'Doe',
  },
  {
    key: 'email',
    label: 'Email',
    description: "Lead's email address",
    example: 'john@example.com',
  },
  {
    key: 'programName',
    label: 'Program Name',
    description: 'Name of the interested program',
    example: 'Transform Your Health',
  },
  {
    key: 'companyName',
    label: 'Company Name',
    description: 'Company name (Lifeline)',
    example: 'Lifeline Wellness Institute',
  },
];

// Category configuration
export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string; color: string }[] = [
  { id: 'onboarding', label: 'Onboarding', color: '#3B82F6' },
  { id: 'follow-up', label: 'Follow-up', color: '#F59E0B' },
  { id: 'transactional', label: 'Transactional', color: '#10B981' },
  { id: 'marketing', label: 'Marketing', color: '#8B5CF6' },
  { id: 'custom', label: 'Custom', color: '#6B7280' },
];

// Get category config by ID
export const getCategoryConfig = (categoryId: TemplateCategory) => {
  return TEMPLATE_CATEGORIES.find(c => c.id === categoryId) || TEMPLATE_CATEGORIES[4];
};

// Extract variables from template text
export const extractVariables = (text: string): string[] => {
  const regex = /\{\{(\w+)\}\}/g;
  const matches = text.matchAll(regex);
  const variables = new Set<string>();
  for (const match of matches) {
    variables.add(match[1]);
  }
  return Array.from(variables);
};

// System templates to migrate
export const SYSTEM_EMAIL_TEMPLATES: Omit<EmailTemplate, 'id' | 'createdAt' | 'updatedAt' | 'usageCount' | 'lastUsedAt'>[] = [
  {
    name: 'Welcome Email',
    description: 'Initial welcome email for new leads',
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
    isHtml: false,
    isActive: true,
    isSystem: true,
    variables: ['firstName'],
    createdBy: 'system',
    createdByName: 'System',
  },
  {
    name: 'Follow-up Email',
    description: 'General follow-up email',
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
    isHtml: false,
    isActive: true,
    isSystem: true,
    variables: ['firstName'],
    createdBy: 'system',
    createdByName: 'System',
  },
  {
    name: 'Program Information',
    description: 'Send program details to interested leads',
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
    isHtml: false,
    isActive: true,
    isSystem: true,
    variables: ['firstName', 'programName'],
    createdBy: 'system',
    createdByName: 'System',
  },
  {
    name: 'Consultation Reminder',
    description: 'Reminder for scheduled consultations',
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
    isHtml: false,
    isActive: true,
    isSystem: true,
    variables: ['firstName'],
    createdBy: 'system',
    createdByName: 'System',
  },
  {
    name: 'Abandoned Checkout Recovery',
    description: 'Recover abandoned cart checkouts',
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
    isHtml: false,
    isActive: true,
    isSystem: true,
    variables: ['firstName'],
    createdBy: 'system',
    createdByName: 'System',
  },
  {
    name: 'Enrollment Confirmation',
    description: 'Confirm program enrollment',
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
    isHtml: false,
    isActive: true,
    isSystem: true,
    variables: ['firstName', 'programName'],
    createdBy: 'system',
    createdByName: 'System',
  },
];
