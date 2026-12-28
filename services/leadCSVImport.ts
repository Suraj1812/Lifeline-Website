/**
 * Lead CSV Import Service
 * Handles CSV parsing, validation, and batch importing of leads
 */
import { firestoreLeadsApi } from './firestoreLeads';
import { firestoreCustomFieldsApi } from './firestoreCustomFields';
import {
  parseCSV,
  validateRow,
  autoMapColumns,
  LEAD_FIELD_MAPPINGS,
  type ParsedCSV,
  type ColumnMapping,
  type ImportConfig,
  type ImportProgress,
  type ImportResult,
  type ImportError,
  type RowValidationResult,
  type LeadFieldMapping,
} from '../types/csvImport';
import type { CreateLeadData, Lead, LeadSource } from '../types/lead';
import { getPipelineForSource } from '../types/lead';

// Batch size for imports
const BATCH_SIZE = 50;

// Rate limit: max 100 per minute
const RATE_LIMIT_DELAY = 600; // ms between batches

/**
 * Get all field mappings including custom fields
 */
export async function getFieldMappingsWithCustomFields(): Promise<LeadFieldMapping[]> {
  const customFields = await firestoreCustomFieldsApi.listActive();

  const customMappings: LeadFieldMapping[] = customFields.map((field) => ({
    key: `customFields.${field.key}`,
    label: field.name,
    required: field.required,
    aliases: [
      field.name.toLowerCase(),
      field.key.toLowerCase(),
      field.name.toLowerCase().replace(/\s+/g, ''),
    ],
    isCustomField: true,
  }));

  return [...LEAD_FIELD_MAPPINGS, ...customMappings];
}

/**
 * Parse and validate a CSV file
 */
export function parseCSVFile(content: string): ParsedCSV {
  return parseCSV(content);
}

/**
 * Auto-detect column mappings
 */
export async function detectColumnMappings(headers: string[]): Promise<ColumnMapping[]> {
  const fieldMappings = await getFieldMappingsWithCustomFields();
  return autoMapColumns(headers, fieldMappings);
}

/**
 * Validate all rows in a CSV
 */
export async function validateCSVData(
  parsedCSV: ParsedCSV,
  mappings: ColumnMapping[],
  config: ImportConfig
): Promise<{
  validRows: RowValidationResult[];
  invalidRows: RowValidationResult[];
  duplicatesInCSV: Map<string, number[]>;
  existingEmails?: Set<string>;
}> {
  const fieldMappings = await getFieldMappingsWithCustomFields();
  const validRows: RowValidationResult[] = [];
  const invalidRows: RowValidationResult[] = [];

  // Track duplicates within the CSV
  const emailToRows = new Map<string, number[]>();
  const duplicatesInCSV = new Map<string, number[]>();

  // Validate each row
  parsedCSV.rows.forEach((row, index) => {
    const rowNumber = index + 2; // +2 because of 0-index and header row
    const result = validateRow(row, parsedCSV.headers, mappings, fieldMappings, rowNumber);

    // Track email for duplicate detection
    if (result.data.email) {
      const email = result.data.email.toLowerCase();
      const existingRows = emailToRows.get(email) || [];
      existingRows.push(rowNumber);
      emailToRows.set(email, existingRows);
    }

    if (result.isValid) {
      validRows.push(result);
    } else {
      invalidRows.push(result);
    }
  });

  // Identify duplicates within CSV
  emailToRows.forEach((rows, email) => {
    if (rows.length > 1) {
      duplicatesInCSV.set(email, rows);
    }
  });

  // Check for existing emails in database if needed
  let existingEmails: Set<string> | undefined;
  if (config.mode === 'create' || config.mode === 'upsert') {
    try {
      const { leads: allLeads } = await firestoreLeadsApi.list();
      existingEmails = new Set(allLeads.map((l) => l.email.toLowerCase()));
    } catch (error) {
      console.error('Error fetching existing leads:', error);
    }
  }

  return {
    validRows,
    invalidRows,
    duplicatesInCSV,
    existingEmails,
  };
}

/**
 * Import leads from validated CSV data
 */
export async function importLeads(
  validRows: RowValidationResult[],
  mappings: ColumnMapping[],
  config: ImportConfig,
  userId: string,
  onProgress?: (progress: ImportProgress) => void,
  listId?: string,
  listName?: string
): Promise<ImportResult> {
  const startTime = Date.now();
  const progress: ImportProgress = {
    total: validRows.length,
    processed: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    errors: [],
    status: 'importing',
  };

  onProgress?.(progress);

  // Get existing leads for update/upsert modes
  let existingLeadsByEmail = new Map<string, Lead>();
  let existingLeadsByPhone = new Map<string, Lead>();
  // Built for every mode, including 'create'. It used to be skipped in create mode, which
  // left findExistingLead always returning null — so the "skip existing" branch below could
  // never fire and an import re-created contacts we already had. Emails here come from
  // docToLead, which decrypts, so matching works whichever form the lead is stored in.
  if (config.mode === 'create' || config.mode === 'update' || config.mode === 'upsert') {
    try {
      const { leads: allLeads } = await firestoreLeadsApi.list();
      allLeads.forEach((lead) => {
        if (lead.email) {
          existingLeadsByEmail.set(lead.email.toLowerCase(), lead);
        }
        if (lead.phone) {
          // Normalize phone for matching (remove spaces, dashes, etc.)
          const normalizedPhone = lead.phone.replace(/[\s\-\(\)\.]/g, '');
          existingLeadsByPhone.set(normalizedPhone, lead);
        }
      });
    } catch (error) {
      console.error('Error fetching existing leads:', error);
    }
  }

  // Track processed identifiers to handle duplicates within CSV
  const processedIdentifiers = new Set<string>();

  // Helper to get match key based on config
  const getMatchKey = (data: Record<string, any>): string | null => {
    const email = data.email?.toLowerCase();
    const phone = data.phone?.replace(/[\s\-\(\)\.]/g, '');

    if (config.matchField === 'email') {
      return email || null;
    } else if (config.matchField === 'phone') {
      return phone || null;
    } else {
      // 'both' - use email if available, otherwise phone
      return email || phone || null;
    }
  };

  // Helper to find existing lead based on match field
  const findExistingLead = (data: Record<string, any>): Lead | null => {
    const email = data.email?.toLowerCase();
    const phone = data.phone?.replace(/[\s\-\(\)\.]/g, '');

    if (config.matchField === 'email') {
      return email ? existingLeadsByEmail.get(email) || null : null;
    } else if (config.matchField === 'phone') {
      return phone ? existingLeadsByPhone.get(phone) || null : null;
    } else {
      // 'both' - check email first, then phone
      const byEmail = email ? existingLeadsByEmail.get(email) : null;
      if (byEmail) return byEmail;
      return phone ? existingLeadsByPhone.get(phone) || null : null;
    }
  };

  // Process in batches
  for (let i = 0; i < validRows.length; i += BATCH_SIZE) {
    const batch = validRows.slice(i, i + BATCH_SIZE);

    for (const row of batch) {
      try {
        const matchKey = getMatchKey(row.data);

        // Skip if already processed in this import (duplicate in CSV)
        if (matchKey && processedIdentifiers.has(matchKey)) {
          progress.skipped++;
          progress.processed++;
          onProgress?.({ ...progress });
          continue;
        }

        const existingLead = findExistingLead(row.data);

        // Build lead data from row
        const leadData = buildLeadData(row.data, mappings, config, userId, listId, listName);

        if (config.mode === 'create') {
          if (existingLead) {
            progress.skipped++;
          } else {
            await firestoreLeadsApi.create(leadData);
            progress.created++;
          }
        } else if (config.mode === 'update') {
          if (existingLead) {
            await firestoreLeadsApi.update(existingLead.id, leadData);
            progress.updated++;
          } else {
            progress.skipped++;
          }
        } else if (config.mode === 'upsert') {
          if (existingLead) {
            await firestoreLeadsApi.update(existingLead.id, leadData);
            progress.updated++;
          } else {
            await firestoreLeadsApi.create(leadData);
            progress.created++;
          }
        }

        if (matchKey) {
          processedIdentifiers.add(matchKey);
        }
      } catch (error: any) {
        progress.failed++;
        progress.errors.push({
          rowNumber: row.rowNumber,
          email: row.data.email,
          error: error.message || 'Unknown error',
          data: row.data,
        });
      }

      progress.processed++;
      onProgress?.({ ...progress });
    }

    // Rate limit between batches
    if (i + BATCH_SIZE < validRows.length) {
      await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_DELAY));
    }
  }

  progress.status = 'complete';
  onProgress?.(progress);

  return {
    success: progress.failed === 0,
    totalRows: validRows.length,
    created: progress.created,
    updated: progress.updated,
    skipped: progress.skipped,
    failed: progress.failed,
    errors: progress.errors,
    duration: Date.now() - startTime,
  };
}

/**
 * Build lead data from parsed row data
 */
function buildLeadData(
  rowData: Record<string, any>,
  mappings: ColumnMapping[],
  config: ImportConfig,
  userId: string,
  listId?: string,
  listName?: string
): CreateLeadData {
  const customFields: Record<string, any> = {};

  // Extract custom fields
  Object.keys(rowData).forEach((key) => {
    if (key.startsWith('customFields.')) {
      const customKey = key.replace('customFields.', '');
      customFields[customKey] = rowData[key];
    }
  });

  const source: LeadSource = rowData.source || config.defaultSource || 'csv-import';

  const leadData: CreateLeadData = {
    firstName: rowData.firstName || '',
    lastName: rowData.lastName || '',
    email: rowData.email || '',
    phone: rowData.phone || undefined,
    whatsappOptIn: rowData.whatsappOptIn || false,
    source,
    sourceDetail: rowData.sourceDetail || 'CSV Import',
    programInterest: rowData.programInterest || undefined,
    healthCondition: rowData.healthCondition || undefined,
    contactType: rowData.contactType || undefined,
    message: rowData.message || undefined,
    pipeline: getPipelineForSource(source),
    stage: 'new',
    stageChangedAt: new Date().toISOString(),
    tags: [
      ...(rowData.tags || []),
      ...(config.defaultTags || []),
      // Lists → Tags (Phase 7): mirror the chosen list as a `List: <name>` tag.
      ...(listName ? [`List: ${listName}`] : []),
    ],
    listId: listId || undefined,
    score: 0,
    temperature: 'warm',
    followUpCount: 0,
    customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
    createdBy: userId,
    // Bulk import: suppress per-contact emails, notifications, and automation enrollment
    // (a 10k-row import must not blast contacts). A real in-app edit later clears this.
    importSilent: true,
  };

  return leadData;
}

/**
 * Generate failed rows CSV for download
 */
export function generateFailedRowsCSV(
  errors: ImportError[],
  originalHeaders: string[]
): string {
  const headers = [...originalHeaders, 'Error'];
  const rows = errors.map((error) => {
    const rowValues = originalHeaders.map((header) => {
      const value = error.data?.[header] || '';
      // Escape quotes and wrap in quotes if contains comma
      if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    });
    rowValues.push(`"${error.error.replace(/"/g, '""')}"`);
    return rowValues.join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

/**
 * Download a file
 */
export function downloadFile(content: string, filename: string, type: string = 'text/csv'): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default {
  getFieldMappingsWithCustomFields,
  parseCSVFile,
  detectColumnMappings,
  validateCSVData,
  importLeads,
  generateFailedRowsCSV,
  downloadFile,
};
