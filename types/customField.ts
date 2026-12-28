/**
 * Custom Field Types for CRM
 * Allows admins to define custom fields for leads
 */

// Available field types
export type CustomFieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'dropdown'
  | 'multiselect'
  | 'checkbox'
  | 'textarea'
  | 'url'
  | 'phone'
  | 'email'
  | 'listselection' // Ontraport-style repeatable "+ADD" list of free-text items (value: string[])
  | 'datetime'      // date + time
  | 'country'       // country dropdown
  | 'color'         // color picker (stores hex)
  | 'address'       // multi-line address (long text)
  | 'file'          // file upload (stores download URL)
  | 'image';        // image upload (stores download URL)

// Custom field definition stored in Firestore
export interface CustomFieldDefinition {
  id: string;
  name: string;           // Display name: "Company Name"
  key: string;            // Storage key: "companyName" (auto-generated from name)
  type: CustomFieldType;
  required: boolean;
  options?: string[];     // For dropdown/multiselect — option value === option label (unchanged)
  optionColors?: Record<string, string>;  // optional hex color per option value (Ontraport-style colored options)
  placeholder?: string;
  helpText?: string;      // Optional help text shown below the field
  defaultValue?: string | number | boolean | string[];
  order: number;          // Display order
  isActive: boolean;      // Soft delete - inactive fields hidden from forms
  validation?: {
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    pattern?: string;     // Regex pattern for validation
  };
  createdAt: string;
  updatedAt: string;
}

// Input type for creating custom fields
export type CreateCustomFieldData = Omit<CustomFieldDefinition, 'id' | 'createdAt' | 'updatedAt'>;

// Input type for updating custom fields
export type UpdateCustomFieldData = Partial<Omit<CustomFieldDefinition, 'id' | 'createdAt'>>;

// Field type configuration for UI
export interface FieldTypeConfig {
  type: CustomFieldType;
  label: string;
  icon: string;
  description: string;
  hasOptions: boolean;    // Whether this type needs options (dropdown/multiselect)
  hasValidation: boolean; // Whether this type supports validation rules
}

// All available field types with their configurations
export const FIELD_TYPE_CONFIGS: FieldTypeConfig[] = [
  { type: 'text', label: 'Text', icon: 'Type', description: 'Single line text input', hasOptions: false, hasValidation: true },
  { type: 'textarea', label: 'Text Area', icon: 'AlignLeft', description: 'Multi-line text input', hasOptions: false, hasValidation: true },
  { type: 'number', label: 'Number', icon: 'Hash', description: 'Numeric input', hasOptions: false, hasValidation: true },
  { type: 'date', label: 'Date', icon: 'Calendar', description: 'Date picker', hasOptions: false, hasValidation: false },
  { type: 'dropdown', label: 'Dropdown', icon: 'ChevronDown', description: 'Single selection from options', hasOptions: true, hasValidation: false },
  { type: 'multiselect', label: 'Multi-select', icon: 'CheckSquare', description: 'Multiple selections from options', hasOptions: true, hasValidation: false },
  { type: 'checkbox', label: 'Checkbox', icon: 'ToggleLeft', description: 'Yes/No toggle', hasOptions: false, hasValidation: false },
  { type: 'url', label: 'URL', icon: 'Link', description: 'Website URL', hasOptions: false, hasValidation: true },
  { type: 'phone', label: 'Phone', icon: 'Phone', description: 'Phone number', hasOptions: false, hasValidation: true },
  { type: 'email', label: 'Email', icon: 'Mail', description: 'Email address', hasOptions: false, hasValidation: true },
  { type: 'datetime', label: 'Date & Time', icon: 'Clock', description: 'Date and time picker', hasOptions: false, hasValidation: false },
  { type: 'country', label: 'Country', icon: 'Globe', description: 'Country dropdown', hasOptions: false, hasValidation: false },
  { type: 'color', label: 'Color', icon: 'Palette', description: 'Color picker', hasOptions: false, hasValidation: false },
  { type: 'address', label: 'Address', icon: 'MapPin', description: 'Multi-line address', hasOptions: false, hasValidation: false },
  { type: 'file', label: 'File', icon: 'Paperclip', description: 'File upload', hasOptions: false, hasValidation: false },
  { type: 'image', label: 'Image', icon: 'Image', description: 'Image upload', hasOptions: false, hasValidation: false },
];

// Get field type config by type
export function getFieldTypeConfig(type: CustomFieldType): FieldTypeConfig {
  return FIELD_TYPE_CONFIGS.find(c => c.type === type) || FIELD_TYPE_CONFIGS[0];
}

// Reserved keys that cannot be used for custom fields (built-in Lead properties)
export const RESERVED_FIELD_KEYS: string[] = [
  'id',
  'firstName',
  'lastName',
  'email',
  'phone',
  'whatsappOptIn',
  'source',
  'sourceDetail',
  'pageUrl',
  'utmSource',
  'utmMedium',
  'utmCampaign',
  'programInterest',
  'healthCondition',
  'contactType',
  'concern',
  'message',
  'stage',
  'stageChangedAt',
  'lostReason',
  'tags',
  'assignedTo',
  'assignedToName',
  'score',
  'temperature',
  'lastContactedAt',
  'nextFollowUpAt',
  'followUpCount',
  'convertedAt',
  'enrollmentId',
  'orderId',
  'revenue',
  'createdAt',
  'updatedAt',
  'createdBy',
  'customFields',
];

// Helper to generate a key from a name
export function generateFieldKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// Helper to validate a key is not reserved
export function isKeyReserved(key: string): boolean {
  return RESERVED_FIELD_KEYS.includes(key);
}

// Helper to create empty custom field
export function createEmptyCustomField(): CreateCustomFieldData {
  return {
    name: '',
    key: '',
    type: 'text',
    required: false,
    placeholder: '',
    order: 0,
    isActive: true,
  };
}

// Helper to validate custom field value
export function validateFieldValue(
  value: any,
  field: CustomFieldDefinition
): { valid: boolean; error?: string } {
  // Check required
  if (field.required && (value === undefined || value === null || value === '')) {
    return { valid: false, error: `${field.name} is required` };
  }

  // Skip further validation if value is empty and not required
  if (value === undefined || value === null || value === '') {
    return { valid: true };
  }

  // Type-specific validation
  switch (field.type) {
    case 'text':
    case 'textarea':
      if (typeof value !== 'string') {
        return { valid: false, error: `${field.name} must be text` };
      }
      if (field.validation?.minLength && value.length < field.validation.minLength) {
        return { valid: false, error: `${field.name} must be at least ${field.validation.minLength} characters` };
      }
      if (field.validation?.maxLength && value.length > field.validation.maxLength) {
        return { valid: false, error: `${field.name} must be at most ${field.validation.maxLength} characters` };
      }
      if (field.validation?.pattern && !new RegExp(field.validation.pattern).test(value)) {
        return { valid: false, error: `${field.name} format is invalid` };
      }
      break;

    case 'number':
      const num = Number(value);
      if (isNaN(num)) {
        return { valid: false, error: `${field.name} must be a number` };
      }
      if (field.validation?.min !== undefined && num < field.validation.min) {
        return { valid: false, error: `${field.name} must be at least ${field.validation.min}` };
      }
      if (field.validation?.max !== undefined && num > field.validation.max) {
        return { valid: false, error: `${field.name} must be at most ${field.validation.max}` };
      }
      break;

    case 'date':
      if (isNaN(Date.parse(value))) {
        return { valid: false, error: `${field.name} must be a valid date` };
      }
      break;

    case 'dropdown':
      if (field.options && !field.options.includes(value)) {
        return { valid: false, error: `${field.name} must be one of the available options` };
      }
      break;

    case 'multiselect':
      if (!Array.isArray(value)) {
        return { valid: false, error: `${field.name} must be an array` };
      }
      if (field.options) {
        const invalidOptions = value.filter(v => !field.options!.includes(v));
        if (invalidOptions.length > 0) {
          return { valid: false, error: `${field.name} contains invalid options` };
        }
      }
      break;

    case 'checkbox':
      if (typeof value !== 'boolean') {
        return { valid: false, error: `${field.name} must be yes or no` };
      }
      break;

    case 'url':
      try {
        new URL(value);
      } catch {
        return { valid: false, error: `${field.name} must be a valid URL` };
      }
      break;

    case 'phone':
      // Basic phone validation - at least 10 digits
      const digits = value.replace(/\D/g, '');
      if (digits.length < 10) {
        return { valid: false, error: `${field.name} must be a valid phone number` };
      }
      break;

    case 'email':
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) {
        return { valid: false, error: `${field.name} must be a valid email address` };
      }
      break;
  }

  return { valid: true };
}
