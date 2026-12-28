/**
 * CRM Automation Types
 * Types for automation rules, triggers, conditions, and execution
 */

// Trigger types
export type AutomationTriggerType =
  | 'lead-created'
  | 'stage-changed'
  | 'tag-added'
  | 'tag-removed'
  | 'time-based'
  | 'form-submitted'
  | 'booking-created'
  | 'booking-cancelled'
  | 'booking-rescheduled'
  | 'reminder-due';

// Action types
export type AutomationActionType =
  | 'send-email'
  | 'send-sms'
  | 'send-whatsapp'
  | 'add-tag'
  | 'remove-tag'
  | 'change-stage'
  | 'assign-to'
  | 'create-task'
  | 'wait'
  | 'check-condition'
  | 'webhook';

// Condition operators
export type ConditionOperator =
  | 'equals'
  | 'not-equals'
  | 'contains'
  | 'not-contains'
  | 'in'
  | 'not-in'
  | 'greater-than'
  | 'less-than'
  | 'has-tag'
  | 'not-has-tag';

// Trigger condition
export interface AutomationCondition {
  field: string;
  operator: ConditionOperator;
  value: string | string[] | number | boolean;
}

// Automation trigger
export interface AutomationTrigger {
  type: AutomationTriggerType;
  conditions: AutomationCondition[];
}

// Action configuration types
export interface SendEmailConfig {
  templateId?: string;
  subject: string;
  body: string;
  replyTo?: string;
}

export interface SendSMSConfig {
  templateId?: string;
  body: string;
}

export interface AddTagConfig {
  tagId?: string;
  tagName: string;
}

export interface RemoveTagConfig {
  tagId?: string;
  tagName: string;
}

export interface ChangeStageConfig {
  toStage: string;
}

export interface AssignToConfig {
  userId: string;
  userName: string;
}

export interface CreateTaskConfig {
  title: string;
  description?: string;
  dueInDays?: number;
  assignTo?: string;
}

export interface WaitConfig {
  minutes: number;
  unit?: 'minutes' | 'hours' | 'days';
  displayValue?: number;
}

export interface CheckConditionConfig {
  field: string;
  operator: ConditionOperator;
  value: string | string[] | number | boolean;
  trueBranch: AutomationAction[];
  falseBranch: AutomationAction[];
}

export interface SendWhatsAppConfig {
  templateId: string;
  templateName: string;
}

export interface WebhookConfig {
  url: string;
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
}

// Union type for all action configs
export type AutomationActionConfig =
  | SendEmailConfig
  | SendSMSConfig
  | SendWhatsAppConfig
  | AddTagConfig
  | RemoveTagConfig
  | ChangeStageConfig
  | AssignToConfig
  | CreateTaskConfig
  | WaitConfig
  | CheckConditionConfig
  | WebhookConfig;

// Automation action
export interface AutomationAction {
  id: string;
  type: AutomationActionType;
  config: Record<string, unknown>;
  delayMinutes?: number;
  order: number;
}

// Automation status
export type AutomationStatus = 'draft' | 'published' | 'paused';

// Main Automation interface
export interface CRMAutomation {
  id: string;
  name: string;
  description?: string;
  status: AutomationStatus;

  // Trigger
  trigger: AutomationTrigger;

  // Actions
  actions: AutomationAction[];

  // Version control
  version: number;

  // Stats
  timesTriggered: number;
  lastTriggeredAt?: string;

  // Metadata
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

// Input type for creating automations
export type CreateAutomationData = Omit<CRMAutomation, 'id' | 'createdAt' | 'updatedAt' | 'timesTriggered' | 'lastTriggeredAt'>;

// Input type for updating automations
export type UpdateAutomationData = Partial<Omit<CRMAutomation, 'id' | 'createdAt'>>;

// Automation Run (one execution for one lead)
export interface AutomationRun {
  id: string;
  automationId: string;
  automationName: string;
  leadId: string;
  leadEmail: string;
  leadName: string;
  status: 'running' | 'waiting' | 'completed' | 'failed' | 'cancelled';
  currentActionIndex: number;
  totalActions: number;
  actionResults: ActionResult[];
  startedAt: string;
  completedAt?: string;
  error?: string;
  triggeredBy: string;
}

// Action Result (per-action execution record)
export interface ActionResult {
  actionId: string;
  actionType: AutomationActionType;
  status: 'pending' | 'executed' | 'skipped' | 'failed';
  executedAt?: string;
  result?: Record<string, any>;
  error?: string;
  branchTaken?: 'true' | 'false';
}

// Queue Item (delayed action waiting to execute)
export interface AutomationQueueItem {
  id: string;
  runId: string;
  automationId: string;
  leadId: string;
  actionIndex: number;
  action: AutomationAction;
  executeAt: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  createdAt: string;
  error?: string;
}

// Execution log (legacy, kept for backward compat)
export interface AutomationExecutionLog {
  id: string;
  automationId: string;
  automationName: string;
  leadId: string;
  leadEmail: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  actionsCompleted: number;
  totalActions: number;
  error?: string;
  startedAt: string;
  completedAt?: string;
}

// Pre-built automation templates
export interface AutomationTemplate {
  id: string;
  name: string;
  description: string;
  category: 'welcome' | 'nurture' | 'recovery' | 're-engagement' | 'payment';
  trigger: AutomationTrigger;
  actions: Omit<AutomationAction, 'id'>[];
}

// Trigger type metadata
export const TRIGGER_TYPES: { id: AutomationTriggerType; label: string; description: string; icon: string }[] = [
  { id: 'lead-created', label: 'Lead Created', description: 'When a new lead is added', icon: 'UserPlus' },
  { id: 'stage-changed', label: 'Stage Changed', description: 'When a lead moves to a different stage', icon: 'ArrowRightCircle' },
  { id: 'tag-added', label: 'Tag Added', description: 'When a specific tag is added to a lead', icon: 'Tag' },
  { id: 'tag-removed', label: 'Tag Removed', description: 'When a specific tag is removed', icon: 'TagOff' },
  { id: 'time-based', label: 'Time-Based', description: 'Based on time conditions (inactivity, etc.)', icon: 'Clock' },
  { id: 'form-submitted', label: 'Form Submitted', description: 'When a form submission is received', icon: 'FileText' },
  { id: 'booking-created', label: 'Booking Created', description: 'When a new booking is confirmed', icon: 'CalendarCheck' },
  { id: 'booking-cancelled', label: 'Booking Cancelled', description: 'When a booking is cancelled', icon: 'CalendarX' },
  { id: 'booking-rescheduled', label: 'Booking Rescheduled', description: 'When a booking is rescheduled', icon: 'CalendarClock' },
  { id: 'reminder-due', label: 'Reminder Due', description: 'When a booking reminder is due', icon: 'Bell' },
];

// Action type metadata
export const ACTION_TYPES: { id: AutomationActionType; label: string; description: string; icon: string }[] = [
  { id: 'send-email', label: 'Send Email', description: 'Send an email to the lead', icon: 'Mail' },
  { id: 'send-sms', label: 'Send SMS', description: 'Send a text message (placeholder)', icon: 'MessageSquare' },
  { id: 'send-whatsapp', label: 'Send WhatsApp', description: 'Send a WhatsApp template message', icon: 'MessageCircle' },
  { id: 'add-tag', label: 'Add Tag', description: 'Add a tag to the lead', icon: 'TagPlus' },
  { id: 'remove-tag', label: 'Remove Tag', description: 'Remove a tag from the lead', icon: 'TagMinus' },
  { id: 'change-stage', label: 'Change Stage', description: 'Move lead to a different pipeline stage', icon: 'ArrowRight' },
  { id: 'assign-to', label: 'Assign To', description: 'Assign lead to a team member', icon: 'UserCheck' },
  { id: 'create-task', label: 'Create Task', description: 'Create a follow-up task', icon: 'CheckSquare' },
  { id: 'wait', label: 'Wait', description: 'Wait before the next action', icon: 'Timer' },
  { id: 'check-condition', label: 'If/Else', description: 'Check a condition and branch', icon: 'GitBranch' },
  { id: 'webhook', label: 'Webhook', description: 'Call an external URL', icon: 'Globe' },
];

// Condition field options for the UI
export const CONDITION_FIELDS: { value: string; label: string; type: 'string' | 'number' | 'array' }[] = [
  { value: 'stage', label: 'Pipeline Stage', type: 'string' },
  { value: 'source', label: 'Lead Source', type: 'string' },
  { value: 'temperature', label: 'Temperature', type: 'string' },
  { value: 'score', label: 'Lead Score', type: 'number' },
  { value: 'tags', label: 'Has Tag', type: 'array' },
  { value: 'programInterest', label: 'Program Interest', type: 'string' },
  { value: 'assignedTo', label: 'Assigned To', type: 'string' },
  { value: 'followUpCount', label: 'Follow-up Count', type: 'number' },
  { value: 'formId', label: 'Form ID', type: 'string' },
  { value: 'formName', label: 'Form Name', type: 'string' },
  { value: 'eventTypeName', label: 'Event Type Name', type: 'string' },
  { value: 'bookingStatus', label: 'Booking Status', type: 'string' },
  { value: 'inviteeEmail', label: 'Invitee Email', type: 'string' },
  { value: 'locationType', label: 'Location Type', type: 'string' },
];

// Email template variables
export const EMAIL_VARIABLES: { key: string; label: string; example: string }[] = [
  { key: '{{firstName}}', label: 'First Name', example: 'John' },
  { key: '{{lastName}}', label: 'Last Name', example: 'Doe' },
  { key: '{{email}}', label: 'Email', example: 'john@example.com' },
  { key: '{{phone}}', label: 'Phone', example: '+1 5551234567' },
  { key: '{{programName}}', label: 'Program Name', example: 'Wellness Bootcamp' },
  { key: '{{stage}}', label: 'Current Stage', example: 'New' },
  { key: '{{eventTypeName}}', label: 'Event Type Name', example: '30-min Consultation' },
  { key: '{{bookingDate}}', label: 'Booking Date', example: 'Feb 14, 2026' },
  { key: '{{bookingTime}}', label: 'Booking Time', example: '2:00 PM CST' },
  { key: '{{meetingLink}}', label: 'Meeting Link', example: 'https://meet.google.com/abc-def-ghi' },
  { key: '{{rescheduleLink}}', label: 'Reschedule Link', example: 'https://yoursite.com/book/reschedule/token' },
  { key: '{{cancelLink}}', label: 'Cancel Link', example: 'https://yoursite.com/book/cancel/token' },
  { key: '{{hostName}}', label: 'Host Name', example: 'Dr. Smith' },
  { key: '{{inviteeName}}', label: 'Invitee Name', example: 'Jane Doe' },
  { key: '{{inviteeEmail}}', label: 'Invitee Email', example: 'jane@example.com' },
];

// Pre-built automation templates
export const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  {
    id: 'new-lead-welcome',
    name: 'New Lead Welcome Sequence',
    description: 'Welcome new leads with an email and follow-up',
    category: 'welcome',
    trigger: {
      type: 'lead-created',
      conditions: [],
    },
    actions: [
      {
        type: 'add-tag',
        config: { tagName: 'welcome-sequence' },
        order: 0,
      },
      {
        type: 'send-email',
        config: {
          subject: 'Welcome to Lifeline, {{firstName}}!',
          body: 'Hi {{firstName}},\n\nThank you for your interest in Lifeline! We\'re excited to help you on your wellness journey.\n\nOur team will be in touch shortly to discuss how we can best support you.\n\nBest regards,\nThe Lifeline Team',
        },
        delayMinutes: 5,
        order: 1,
      },
      {
        type: 'wait',
        config: { minutes: 1440, unit: 'days', displayValue: 1 },
        order: 2,
      },
      {
        type: 'send-email',
        config: {
          subject: 'Your Wellness Journey Starts Here',
          body: 'Hi {{firstName}},\n\nWe wanted to follow up and share some resources to help you get started.\n\nFeel free to reply to this email with any questions.\n\nBest,\nThe Lifeline Team',
        },
        order: 3,
      },
    ],
  },
  {
    id: 'payment-dropped-recovery',
    name: 'Payment Dropped Recovery',
    description: 'Re-engage leads who started but didn\'t complete payment',
    category: 'recovery',
    trigger: {
      type: 'tag-added',
      conditions: [
        { field: 'tagAdded', operator: 'equals', value: 'payment:dropped' },
      ],
    },
    actions: [
      {
        type: 'wait',
        config: { minutes: 30, unit: 'minutes', displayValue: 30 },
        order: 0,
      },
      {
        type: 'check-condition',
        config: {
          field: 'tags',
          operator: 'has-tag',
          value: 'payment:completed',
          trueBranch: [],
          falseBranch: [
            {
              id: 'recovery_email_1',
              type: 'send-email',
              config: {
                subject: 'Complete Your Enrollment, {{firstName}}',
                body: 'Hi {{firstName}},\n\nWe noticed you didn\'t complete your enrollment for {{programName}}.\n\nIf you ran into any issues, we\'re here to help. Simply reply to this email or click below to continue where you left off.\n\nBest,\nThe Lifeline Team',
              },
              order: 0,
            },
            {
              id: 'recovery_wait_1',
              type: 'wait',
              config: { minutes: 1440, unit: 'days', displayValue: 1 },
              order: 1,
            },
            {
              id: 'recovery_check_2',
              type: 'check-condition',
              config: {
                field: 'tags',
                operator: 'has-tag',
                value: 'payment:completed',
                trueBranch: [],
                falseBranch: [
                  {
                    id: 'recovery_email_2',
                    type: 'send-email',
                    config: {
                      subject: 'Still Interested in {{programName}}?',
                      body: 'Hi {{firstName}},\n\nJust checking in - your spot in {{programName}} is still available.\n\nHere\'s what you\'ll get:\n- Expert-led wellness guidance\n- Personalized support\n- Community of like-minded individuals\n\nDon\'t miss out!\n\nBest,\nThe Lifeline Team',
                    },
                    order: 0,
                  },
                  {
                    id: 'recovery_wait_2',
                    type: 'wait',
                    config: { minutes: 4320, unit: 'days', displayValue: 3 },
                    order: 1,
                  },
                  {
                    id: 'recovery_email_3',
                    type: 'send-email',
                    config: {
                      subject: 'Last Chance: Complete Your {{programName}} Enrollment',
                      body: 'Hi {{firstName}},\n\nThis is your final reminder to complete your enrollment in {{programName}}.\n\nIf you have any questions or concerns, please don\'t hesitate to reach out.\n\nBest,\nThe Lifeline Team',
                    },
                    order: 2,
                  },
                ],
              },
              order: 2,
            },
          ],
        },
        order: 1,
      },
    ],
  },
  {
    id: 'payment-success-welcome',
    name: 'Payment Success - Welcome',
    description: 'Welcome sequence after successful payment',
    category: 'payment',
    trigger: {
      type: 'tag-added',
      conditions: [
        { field: 'tagAdded', operator: 'equals', value: 'payment:completed' },
      ],
    },
    actions: [
      {
        type: 'send-email',
        config: {
          subject: 'Welcome! Your Enrollment is Confirmed',
          body: 'Hi {{firstName}},\n\nCongratulations! Your enrollment in {{programName}} is confirmed.\n\nWe\'re thrilled to have you on board. You\'ll receive additional details about your program shortly.\n\nBest,\nThe Lifeline Team',
        },
        order: 0,
      },
      {
        type: 'add-tag',
        config: { tagName: 'onboarding' },
        order: 1,
      },
      {
        type: 'wait',
        config: { minutes: 1440, unit: 'days', displayValue: 1 },
        order: 2,
      },
      {
        type: 'send-email',
        config: {
          subject: 'Getting Started with {{programName}}',
          body: 'Hi {{firstName}},\n\nHere are some tips to get the most out of your program:\n\n1. Set clear goals for what you want to achieve\n2. Stay consistent with the schedule\n3. Don\'t hesitate to reach out if you need support\n\nWe\'re here for you every step of the way.\n\nBest,\nThe Lifeline Team',
        },
        order: 3,
      },
    ],
  },
  {
    id: 'refund-followup',
    name: 'Refund Follow-up',
    description: 'Follow up with leads who received a refund',
    category: 'payment',
    trigger: {
      type: 'tag-added',
      conditions: [
        { field: 'tagAdded', operator: 'equals', value: 'payment:refunded' },
      ],
    },
    actions: [
      {
        type: 'send-email',
        config: {
          subject: 'Your Refund Has Been Processed',
          body: 'Hi {{firstName}},\n\nWe\'ve processed your refund. You should see it reflected in your account within 5-10 business days.\n\nWe\'d love to hear your feedback. If there\'s anything we could have done better, please reply to this email.\n\nBest,\nThe Lifeline Team',
        },
        order: 0,
      },
      {
        type: 'add-tag',
        config: { tagName: 'needs-feedback' },
        order: 1,
      },
    ],
  },
  {
    id: 'lead-nurture',
    name: 'Lead Nurture Sequence',
    description: 'Nurture leads after initial contact',
    category: 'nurture',
    trigger: {
      type: 'stage-changed',
      conditions: [
        { field: 'toStage', operator: 'equals', value: 'contacted' },
      ],
    },
    actions: [
      {
        type: 'add-tag',
        config: { tagName: 'nurture-sequence' },
        order: 0,
      },
      {
        type: 'wait',
        config: { minutes: 10080, unit: 'days', displayValue: 7 },
        order: 1,
      },
      {
        type: 'send-email',
        config: {
          subject: 'Your Weekly Wellness Tip',
          body: 'Hi {{firstName}},\n\nHere\'s this week\'s wellness tip to help you on your journey.\n\nRemember: small consistent steps lead to big changes.\n\nBest,\nThe Lifeline Team',
        },
        order: 2,
      },
    ],
  },
  {
    id: 're-engagement',
    name: 'Re-engagement Campaign',
    description: 'Re-engage inactive leads after 30 days',
    category: 're-engagement',
    trigger: {
      type: 'time-based',
      conditions: [
        { field: 'daysSinceLastContact', operator: 'greater-than', value: 30 },
        { field: 'stage', operator: 'not-in', value: ['enrolled', 'lost'] },
      ],
    },
    actions: [
      {
        type: 'send-email',
        config: {
          subject: 'We Miss You, {{firstName}}!',
          body: 'Hi {{firstName}},\n\nIt\'s been a while since we connected. We wanted to check in and see how you\'re doing.\n\nIf you\'re still interested in improving your wellness, we\'d love to help. Reply to this email and let us know what you need.\n\nBest,\nThe Lifeline Team',
        },
        order: 0,
      },
      {
        type: 'add-tag',
        config: { tagName: 're-engagement' },
        order: 1,
      },
    ],
  },
];

// Helper to create empty automation
export function createEmptyAutomation(): CreateAutomationData {
  return {
    name: '',
    description: '',
    status: 'draft',
    trigger: {
      type: 'lead-created',
      conditions: [],
    },
    actions: [],
    version: 1,
  };
}

// Helper to get trigger config
export function getTriggerConfig(type: AutomationTriggerType) {
  return TRIGGER_TYPES.find(t => t.id === type) || TRIGGER_TYPES[0];
}

// Helper to get action config
export function getActionConfig(type: AutomationActionType) {
  return ACTION_TYPES.find(a => a.id === type) || ACTION_TYPES[0];
}

// Helper to format wait duration
export function formatWaitDuration(minutes: number): string {
  if (minutes >= 1440) {
    const days = Math.floor(minutes / 1440);
    return `${days} day${days > 1 ? 's' : ''}`;
  }
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `${hours} hour${hours > 1 ? 's' : ''}`;
  }
  return `${minutes} minute${minutes > 1 ? 's' : ''}`;
}
