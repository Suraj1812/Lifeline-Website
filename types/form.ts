/**
 * Form Builder Types
 * Types for form definitions, fields, submissions, and logic rules
 */

// Field types
export type FormFieldType =
  | 'text'
  | 'email'
  | 'number'
  | 'phone'
  | 'textarea'
  | 'date'
  | 'dropdown'
  | 'multiselect'
  | 'checkbox'
  | 'file'
  | 'rating'
  | 'signature'
  | 'heading'
  | 'paragraph'
  | 'divider';

// Field width
export type FieldWidth = 'full' | 'half';

// Field validation config
export interface FormFieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: number;
  pattern?: string;
  patternMessage?: string;
  maxFileSize?: number; // bytes
  allowedMimeTypes?: string[];
  maxFiles?: number;
  minSelections?: number;
  maxSelections?: number;
  minDate?: string;
  maxDate?: string;
  ratingScale?: number; // 3, 5, or 10
}

// Field option (for dropdown/multiselect)
export interface FormFieldOption {
  label: string;
  value: string;
}

// Visibility condition for a field
export interface FieldVisibilityCondition {
  fieldKey: string;
  operator: 'equals' | 'not-equals' | 'contains' | 'not-empty' | 'empty';
  value?: string | number | boolean;
}

// Form field definition
export interface FormField {
  id: string;
  type: FormFieldType;
  key: string;
  label: string;
  placeholder?: string;
  helpText?: string;
  required: boolean;
  order: number;
  width: FieldWidth;
  validation?: FormFieldValidation;
  options?: FormFieldOption[];
  visibilityCondition?: FieldVisibilityCondition;
  // Display field specifics
  content?: string; // for heading, paragraph
  headingLevel?: 'h2' | 'h3' | 'h4'; // for heading
  dividerStyle?: 'solid' | 'dashed'; // for divider
  dividerSpacing?: 'sm' | 'md' | 'lg'; // for divider
  // Checkbox specific
  defaultChecked?: boolean;
  // Signature specific
  canvasWidth?: number;
  canvasHeight?: number;
  // Rating specific
  ratingLabels?: { low?: string; high?: string };
}

// Form logic rule
export interface FormLogicRule {
  id: string;
  name: string;
  condition: {
    fieldKey: string;
    operator: 'equals' | 'not-equals' | 'contains' | 'not-empty' | 'empty' | 'greater-than' | 'less-than';
    value?: string | number | boolean;
  };
  actions: {
    type: 'show' | 'hide' | 'require' | 'unrequire';
    targetFieldKey: string;
  }[];
}

// Form settings
export interface FormSettings {
  submitButtonText: string;
  successMessage: string;
  successRedirectUrl?: string;
  allowMultipleSubmissions: boolean;
  enablePartialSave: boolean;
  enableCaptcha: boolean;
  notificationEmails: string[];
  emailTemplateId?: string;
  maxSubmissionsPerIp?: number;
  autoCreateLead: boolean;
  leadSource?: string;
}

// Form theme
export interface FormTheme {
  layout: 'single-column' | 'two-column';
  labelPosition: 'top' | 'left' | 'hidden';
}

// Form stats
export interface FormStats {
  totalSubmissions: number;
  lastSubmissionAt?: string;
  views: number;
}

// Form status
export type FormStatus = 'draft' | 'published' | 'archived';

// Main Form interface
export interface Form {
  id: string;
  slug: string;
  name: string;
  description?: string;
  status: FormStatus;
  fields: FormField[];
  settings: FormSettings;
  logic: FormLogicRule[];
  theme: FormTheme;
  stats: FormStats;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

// File attachment in submission
export interface FormSubmissionFile {
  fieldKey: string;
  storagePath: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  downloadUrl: string;
}

// Form submission
export interface FormSubmission {
  id: string;
  formId: string;
  formName: string;
  data: Record<string, any>;
  files: FormSubmissionFile[];
  status: 'complete' | 'partial';
  submittedAt: string;
  submitterEmail?: string;
  submitterIp?: string;
  leadId?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

// Field type category
export type FieldTypeCategory = 'input' | 'selection' | 'advanced' | 'display';

// Field type configuration (for the type selector UI)
export interface FieldTypeConfig {
  type: FormFieldType;
  label: string;
  icon: string;
  category: FieldTypeCategory;
  description: string;
}

// All field type configs
export const FORM_FIELD_TYPE_CONFIGS: FieldTypeConfig[] = [
  // Input
  { type: 'text', label: 'Text', icon: 'Type', category: 'input', description: 'Single line text input' },
  { type: 'email', label: 'Email', icon: 'Mail', category: 'input', description: 'Email address input' },
  { type: 'number', label: 'Number', icon: 'Hash', category: 'input', description: 'Numeric input' },
  { type: 'phone', label: 'Phone', icon: 'Phone', category: 'input', description: 'Phone number input' },
  { type: 'textarea', label: 'Text Area', icon: 'AlignLeft', category: 'input', description: 'Multi-line text input' },
  { type: 'date', label: 'Date', icon: 'Calendar', category: 'input', description: 'Date picker' },
  // Selection
  { type: 'dropdown', label: 'Dropdown', icon: 'ChevronDown', category: 'selection', description: 'Single select dropdown' },
  { type: 'multiselect', label: 'Multi Select', icon: 'ListChecks', category: 'selection', description: 'Multiple selection' },
  { type: 'checkbox', label: 'Checkbox', icon: 'CheckSquare', category: 'selection', description: 'Single checkbox' },
  // Advanced
  { type: 'file', label: 'File Upload', icon: 'Upload', category: 'advanced', description: 'File attachment' },
  { type: 'rating', label: 'Rating', icon: 'Star', category: 'advanced', description: 'Star rating scale' },
  { type: 'signature', label: 'Signature', icon: 'PenTool', category: 'advanced', description: 'Signature capture' },
  // Display
  { type: 'heading', label: 'Heading', icon: 'Heading', category: 'display', description: 'Section heading' },
  { type: 'paragraph', label: 'Paragraph', icon: 'FileText', category: 'display', description: 'Informational text' },
  { type: 'divider', label: 'Divider', icon: 'Minus', category: 'display', description: 'Visual separator' },
];

// Category labels
export const FIELD_CATEGORY_LABELS: Record<FieldTypeCategory, string> = {
  input: 'Input Fields',
  selection: 'Selection Fields',
  advanced: 'Advanced Fields',
  display: 'Display Elements',
};

// Helper: create empty form
export function createEmptyForm(): Omit<Form, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    slug: '',
    name: '',
    description: '',
    status: 'draft',
    fields: [],
    settings: {
      submitButtonText: 'Submit',
      successMessage: 'Thank you! Your submission has been received.',
      allowMultipleSubmissions: false,
      enablePartialSave: false,
      enableCaptcha: true,
      notificationEmails: [],
      autoCreateLead: false,
    },
    logic: [],
    theme: {
      layout: 'single-column',
      labelPosition: 'top',
    },
    stats: {
      totalSubmissions: 0,
      views: 0,
    },
  };
}

// Helper: create a new field with defaults
export function createFormField(type: FormFieldType, order: number): FormField {
  const id = `field_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const config = FORM_FIELD_TYPE_CONFIGS.find(c => c.type === type);
  const label = config?.label || 'Field';
  const key = `${type}_${id.slice(-6)}`;

  const baseField: FormField = {
    id,
    type,
    key,
    label,
    required: false,
    order,
    width: 'full',
  };

  // Add type-specific defaults
  switch (type) {
    case 'textarea':
      baseField.validation = { minLength: undefined, maxLength: undefined };
      break;
    case 'rating':
      baseField.validation = { ratingScale: 5 };
      baseField.ratingLabels = { low: 'Poor', high: 'Excellent' };
      break;
    case 'file':
      baseField.validation = { maxFileSize: 10 * 1024 * 1024, maxFiles: 1 };
      break;
    case 'heading':
      baseField.content = 'Section Heading';
      baseField.headingLevel = 'h3';
      break;
    case 'paragraph':
      baseField.content = 'Add your informational text here.';
      break;
    case 'divider':
      baseField.dividerStyle = 'solid';
      baseField.dividerSpacing = 'md';
      break;
    case 'signature':
      baseField.canvasWidth = 400;
      baseField.canvasHeight = 200;
      break;
    case 'dropdown':
    case 'multiselect':
      baseField.options = [
        { label: 'Option 1', value: 'option_1' },
        { label: 'Option 2', value: 'option_2' },
      ];
      break;
    case 'checkbox':
      baseField.defaultChecked = false;
      break;
  }

  return baseField;
}

// Helper: generate slug from name
export function generateFormSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

// Helper: check if field is a display-only field
export function isDisplayField(type: FormFieldType): boolean {
  return ['heading', 'paragraph', 'divider'].includes(type);
}
