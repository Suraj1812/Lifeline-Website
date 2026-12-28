/**
 * CSV Import Types for Lead Import
 */

// Import mode options
export type ImportMode = 'create' | 'update' | 'upsert';

// Lead field mapping configuration
export interface LeadFieldMapping {
  key: string;           // Field key in Lead type
  label: string;         // Display label
  required: boolean;
  aliases: string[];     // Column name aliases for auto-mapping
  validate?: (value: string) => boolean;
  transform?: (value: string) => any;
  isCustomField?: boolean;
}

// Column mapping state
export interface ColumnMapping {
  csvColumn: string;     // Original CSV header
  mappedTo: string | null; // Lead field key or null if skipped
}

// Row validation result
export interface RowValidationResult {
  rowNumber: number;
  isValid: boolean;
  errors: string[];
  warnings: string[];
  data: Record<string, any>;
}

// Match field options for duplicate detection
export type MatchField = 'email' | 'phone' | 'both';

// Import configuration
export interface ImportConfig {
  mode: ImportMode;
  skipDuplicates: boolean;
  updateExisting: boolean;
  defaultSource?: string;
  defaultTags?: string[];
  matchField: MatchField; // Field to use for duplicate detection
}

// Import progress state
export interface ImportProgress {
  total: number;
  processed: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: ImportError[];
  status: 'idle' | 'validating' | 'importing' | 'complete' | 'error';
}

// Import error details
export interface ImportError {
  rowNumber: number;
  email?: string;
  error: string;
  data?: Record<string, any>;
}

// Import result summary
export interface ImportResult {
  success: boolean;
  totalRows: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: ImportError[];
  duration: number;
}

// CSV parse result
export interface ParsedCSV {
  headers: string[];
  rows: string[][];
  rowCount: number;
}

// Predefined lead field mappings
export const LEAD_FIELD_MAPPINGS: LeadFieldMapping[] = [
  {
    key: 'firstName',
    label: 'First Name',
    required: true,
    aliases: ['first name', 'firstname', 'first', 'given name', 'givenname', 'fname'],
  },
  {
    key: 'lastName',
    label: 'Last Name',
    required: false,
    aliases: ['last name', 'lastname', 'last', 'surname', 'family name', 'familyname', 'lname'],
  },
  {
    key: 'email',
    label: 'Email',
    required: true,
    aliases: ['email', 'email address', 'e-mail', 'emailaddress', 'mail'],
    validate: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  },
  {
    key: 'phone',
    label: 'Phone',
    required: false,
    aliases: ['phone', 'phone number', 'phonenumber', 'mobile', 'telephone', 'cell', 'tel', 'contact number'],
  },
  {
    key: 'source',
    label: 'Source',
    required: false,
    aliases: ['source', 'lead source', 'leadsource', 'channel', 'origin'],
  },
  {
    key: 'programInterest',
    label: 'Program Interest',
    required: false,
    aliases: ['program interest', 'programinterest', 'program', 'interested in', 'service'],
  },
  {
    key: 'healthCondition',
    label: 'Health Condition',
    required: false,
    aliases: ['health condition', 'healthcondition', 'condition', 'health issue', 'concern'],
  },
  {
    key: 'message',
    label: 'Message/Notes',
    required: false,
    aliases: ['message', 'notes', 'note', 'comment', 'comments', 'description', 'details'],
  },
  {
    key: 'tags',
    label: 'Tags',
    required: false,
    aliases: ['tags', 'tag', 'labels', 'label', 'categories'],
    transform: (value) => value.split(/[;,]/).map(t => t.trim()).filter(t => t),
  },
  {
    key: 'whatsappOptIn',
    label: 'WhatsApp Opt-in',
    required: false,
    aliases: ['whatsapp opt-in', 'whatsappoptin', 'whatsapp', 'wa opt-in'],
    transform: (value) => ['yes', 'true', '1', 'y'].includes(value.toLowerCase()),
  },
  {
    key: 'contactType',
    label: 'Contact Type',
    required: false,
    aliases: ['contact type', 'contacttype', 'type', 'lead type'],
  },
  {
    key: 'sourceDetail',
    label: 'Source Detail',
    required: false,
    aliases: ['source detail', 'sourcedetail', 'referral', 'referrer', 'campaign'],
  },
];

// Get all available fields including custom fields
export function getAllFieldMappings(customFields: LeadFieldMapping[] = []): LeadFieldMapping[] {
  return [...LEAD_FIELD_MAPPINGS, ...customFields];
}

// Auto-map CSV columns to lead fields
export function autoMapColumns(
  csvHeaders: string[],
  fieldMappings: LeadFieldMapping[]
): ColumnMapping[] {
  return csvHeaders.map((header) => {
    const normalizedHeader = header.toLowerCase().trim();

    // Find matching field by key or alias
    const matchedField = fieldMappings.find((field) => {
      if (field.key.toLowerCase() === normalizedHeader) return true;
      return field.aliases.some((alias) => alias.toLowerCase() === normalizedHeader);
    });

    return {
      csvColumn: header,
      mappedTo: matchedField?.key || null,
    };
  });
}

// Validate a single row
export function validateRow(
  row: string[],
  headers: string[],
  mappings: ColumnMapping[],
  fieldMappings: LeadFieldMapping[],
  rowNumber: number
): RowValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const data: Record<string, any> = {};

  // Build data object from row
  mappings.forEach((mapping, index) => {
    if (mapping.mappedTo && index < row.length) {
      const value = row[index]?.trim() || '';
      const fieldConfig = fieldMappings.find((f) => f.key === mapping.mappedTo);

      // Apply transform if exists
      if (fieldConfig?.transform) {
        data[mapping.mappedTo] = fieldConfig.transform(value);
      } else {
        data[mapping.mappedTo] = value;
      }
    }
  });

  // Validate required fields
  fieldMappings
    .filter((f) => f.required)
    .forEach((field) => {
      const value = data[field.key];
      if (!value || (typeof value === 'string' && !value.trim())) {
        errors.push(`${field.label} is required`);
      }
    });

  // Validate field values
  fieldMappings.forEach((field) => {
    const value = data[field.key];
    if (value && field.validate && !field.validate(value)) {
      errors.push(`Invalid ${field.label}: ${value}`);
    }
  });

  // Check for valid email format
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.push(`Invalid email format: ${data.email}`);
  }

  return {
    rowNumber,
    isValid: errors.length === 0,
    errors,
    warnings,
    data,
  };
}

// Parse CSV content
export function parseCSV(content: string): ParsedCSV {
  const lines = content.split(/\r?\n/);
  const headers: string[] = [];
  const rows: string[][] = [];

  lines.forEach((line, index) => {
    if (!line.trim()) return; // Skip empty lines

    // Simple CSV parsing (handles quoted values)
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++; // Skip next quote
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    cells.push(current.trim()); // Add last cell

    if (index === 0) {
      headers.push(...cells);
    } else {
      rows.push(cells);
    }
  });

  return {
    headers,
    rows,
    rowCount: rows.length,
  };
}

// Generate CSV template for download
export function generateTemplate(fieldMappings: LeadFieldMapping[]): string {
  const headers = fieldMappings.map((f) => f.label);
  const exampleRow = fieldMappings.map((f) => {
    if (f.key === 'firstName') return 'John';
    if (f.key === 'lastName') return 'Doe';
    if (f.key === 'email') return 'john.doe@example.com';
    if (f.key === 'phone') return '+1 555-123-4567';
    if (f.key === 'source') return 'website';
    if (f.key === 'tags') return 'hot-lead;vip';
    if (f.key === 'whatsappOptIn') return 'yes';
    return '';
  });

  return [headers.join(','), exampleRow.join(',')].join('\n');
}

// Default import configuration
export const DEFAULT_IMPORT_CONFIG: ImportConfig = {
  mode: 'upsert',
  skipDuplicates: true,
  updateExisting: true,
  matchField: 'email',
};

// Initial import progress
export const INITIAL_IMPORT_PROGRESS: ImportProgress = {
  total: 0,
  processed: 0,
  created: 0,
  updated: 0,
  skipped: 0,
  failed: 0,
  errors: [],
  status: 'idle',
};
