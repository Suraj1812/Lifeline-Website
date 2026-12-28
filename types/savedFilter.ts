/**
 * Saved Filter Types for CRM
 */
import type { LeadStage, LeadTemperature, LeadSource, PipelineType } from "./lead";

// Filter state interface
export interface FilterState {
  pipeline: PipelineType | null; // Filter by pipeline type
  stage: LeadStage[];           // Multi-select
  source: LeadSource[];         // Multi-select
  temperature: LeadTemperature[];
  tags: string[];               // Multi-select, OR logic within
  listId: string | null;        // Filter by list/folder
  assignedTo: string | null;
  dateRange: {
    field: 'createdAt' | 'lastContactedAt' | 'updatedAt';
    start: string | null;       // ISO date string
    end: string | null;
  } | null;
  hasPhone: boolean | null;     // Filter by has/doesn't have phone
  whatsappOptIn: boolean | null;
  customFields: Record<string, any>;
  search: string;               // Text search
  programFilter: string[];
}

// Sort configuration
export interface SortConfig {
  field: string;
  direction: 'asc' | 'desc';
}

// Saved filter stored in Firestore
export interface SavedFilter {
  id: string;
  name: string;
  userId: string;
  isGlobal: boolean;            // Available to all users
  filters: FilterState;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  createdAt: string;
  updatedAt: string;
}

// Input type for creating saved filters
export type CreateSavedFilterData = Omit<SavedFilter, 'id' | 'createdAt' | 'updatedAt'>;

// Sortable columns configuration
export interface SortableColumn {
  key: string;
  label: string;
  sortable: boolean;
  defaultDirection?: 'asc' | 'desc';
}

// Sortable columns for leads
export const SORTABLE_COLUMNS: SortableColumn[] = [
  { key: 'firstName', label: 'Name', sortable: true, defaultDirection: 'asc' },
  { key: 'email', label: 'Email', sortable: true, defaultDirection: 'asc' },
  { key: 'createdAt', label: 'Created', sortable: true, defaultDirection: 'desc' },
  { key: 'lastContactedAt', label: 'Last Contact', sortable: true, defaultDirection: 'desc' },
  { key: 'score', label: 'Score', sortable: true, defaultDirection: 'desc' },
  { key: 'stage', label: 'Stage', sortable: true, defaultDirection: 'asc' },
  { key: 'temperature', label: 'Temperature', sortable: true, defaultDirection: 'desc' },
  { key: 'updatedAt', label: 'Updated', sortable: true, defaultDirection: 'desc' },
];

// Date range presets
export interface DateRangePreset {
  id: string;
  label: string;
  getValue: () => { start: string; end: string };
}

export const DATE_RANGE_PRESETS: DateRangePreset[] = [
  {
    id: 'today',
    label: 'Today',
    getValue: () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      return { start: today.toISOString(), end: end.toISOString() };
    },
  },
  {
    id: 'yesterday',
    label: 'Yesterday',
    getValue: () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      const end = new Date(yesterday);
      end.setHours(23, 59, 59, 999);
      return { start: yesterday.toISOString(), end: end.toISOString() };
    },
  },
  {
    id: 'last7days',
    label: 'Last 7 days',
    getValue: () => {
      const start = new Date();
      start.setDate(start.getDate() - 7);
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      return { start: start.toISOString(), end: end.toISOString() };
    },
  },
  {
    id: 'last30days',
    label: 'Last 30 days',
    getValue: () => {
      const start = new Date();
      start.setDate(start.getDate() - 30);
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      return { start: start.toISOString(), end: end.toISOString() };
    },
  },
  {
    id: 'thisMonth',
    label: 'This month',
    getValue: () => {
      const start = new Date();
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      return { start: start.toISOString(), end: end.toISOString() };
    },
  },
  {
    id: 'lastMonth',
    label: 'Last month',
    getValue: () => {
      const start = new Date();
      start.setMonth(start.getMonth() - 1);
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setMonth(end.getMonth() + 1);
      end.setDate(0);
      end.setHours(23, 59, 59, 999);
      return { start: start.toISOString(), end: end.toISOString() };
    },
  },
];

// Empty filter state
export const EMPTY_FILTER_STATE: FilterState = {
  pipeline: null,
  stage: [],
  source: [],
  temperature: [],
  tags: [],
  listId: null,
  assignedTo: null,
  dateRange: null,
  hasPhone: null,
  whatsappOptIn: null,
  customFields: {},
  search: '',
  programFilter: [],
};

// Alias for empty filter state
export const DEFAULT_FILTER_STATE = EMPTY_FILTER_STATE;

// Default sort
export const DEFAULT_SORT: SortConfig = {
  field: 'createdAt',
  direction: 'desc',
};

// Check if filters are active
export function hasActiveFilters(filters: FilterState): boolean {
  return (
    filters.pipeline !== null ||
    filters.stage.length > 0 ||
    filters.source.length > 0 ||
    filters.temperature.length > 0 ||
    filters.tags.length > 0 ||
    filters.listId !== null ||
    filters.assignedTo !== null ||
    filters.dateRange !== null ||
    filters.hasPhone !== null ||
    filters.whatsappOptIn !== null ||
    Object.keys(filters.customFields).length > 0 ||
    filters.search.trim() !== '' ||
    filters.programFilter.length > 0
  );
}

// Count active filters
export function countActiveFilters(filters: FilterState): number {
  let count = 0;
  if (filters.pipeline !== null) count++;
  if (filters.stage.length > 0) count++;
  if (filters.source.length > 0) count++;
  if (filters.temperature.length > 0) count++;
  if (filters.tags.length > 0) count++;
  if (filters.listId !== null) count++;
  if (filters.assignedTo !== null) count++;
  if (filters.dateRange !== null) count++;
  if (filters.hasPhone !== null) count++;
  if (filters.whatsappOptIn !== null) count++;
  count += Object.keys(filters.customFields).length;
  if (filters.search.trim() !== '') count++;
  if (filters.programFilter.length > 0) count++;
  return count;
}

// Pagination URL params interface
export interface PaginationUrlParams {
  page?: number;
  pageSize?: number;
}

// Serialize filter state to URL params (with optional sort and pagination)
export function serializeFiltersToURL(
  filters: FilterState,
  sort?: SortConfig,
  pagination?: PaginationUrlParams
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.stage.length > 0) params.set('stage', filters.stage.join(','));
  if (filters.source.length > 0) params.set('source', filters.source.join(','));
  if (filters.temperature.length > 0) params.set('temp', filters.temperature.join(','));
  if (filters.tags.length > 0) params.set('tags', filters.tags.join(','));
  if (filters.listId) params.set('list', filters.listId);
  if (filters.assignedTo) params.set('assigned', filters.assignedTo);
  if (filters.dateRange) {
    params.set('dateField', filters.dateRange.field);
    if (filters.dateRange.start) params.set('dateStart', filters.dateRange.start);
    if (filters.dateRange.end) params.set('dateEnd', filters.dateRange.end);
  }
  if (filters.hasPhone !== null) params.set('hasPhone', filters.hasPhone.toString());
  if (filters.whatsappOptIn !== null) params.set('whatsapp', filters.whatsappOptIn.toString());
  if (filters.search) params.set('q', filters.search);
  if (filters.programFilter.length > 0) params.set('program', filters.programFilter.join(','));
  if (sort && (sort.field !== 'createdAt' || sort.direction !== 'desc')) {
    params.set('sort', sort.field);
    params.set('dir', sort.direction);
  }

  // Pagination params (only set non-defaults)
  if (pagination) {
    if (pagination.page && pagination.page > 1) {
      params.set('page', String(pagination.page));
    }
    if (pagination.pageSize && pagination.pageSize !== 50) {
      params.set('pageSize', String(pagination.pageSize));
    }
  }

  return params;
}

// Deserialize filter state from URL params (simplified version)
export function deserializeFiltersFromURL(params: URLSearchParams): Partial<FilterState> {
  const filters: Partial<FilterState> = {};

  const stage = params.get('stage');
  if (stage) filters.stage = stage.split(',') as LeadStage[];

  const source = params.get('source');
  if (source) filters.source = source.split(',') as LeadSource[];

  const temp = params.get('temp');
  if (temp) filters.temperature = temp.split(',') as LeadTemperature[];

  const tags = params.get('tags');
  if (tags) filters.tags = tags.split(',');

  const listId = params.get('list');
  if (listId) filters.listId = listId;

  const assigned = params.get('assigned');
  if (assigned) filters.assignedTo = assigned;

  const dateField = params.get('dateField');
  const dateStart = params.get('dateStart');
  const dateEnd = params.get('dateEnd');
  if (dateField) {
    filters.dateRange = {
      field: dateField as 'createdAt' | 'lastContactedAt' | 'updatedAt',
      start: dateStart,
      end: dateEnd,
    };
  }

  const hasPhone = params.get('hasPhone');
  if (hasPhone !== null) filters.hasPhone = hasPhone === 'true';

  const whatsapp = params.get('whatsapp');
  if (whatsapp !== null) filters.whatsappOptIn = whatsapp === 'true';

  const search = params.get('q');
  if (search) filters.search = search;

  const program = params.get('program');
  if (program) filters.programFilter = program.split(',');

  return filters;
}

// Parse pagination params from URL
export function parsePaginationFromURL(params: URLSearchParams): PaginationUrlParams {
  const pagination: PaginationUrlParams = {};

  const page = params.get('page');
  if (page) {
    const pageNum = parseInt(page, 10);
    if (!isNaN(pageNum) && pageNum >= 1) {
      pagination.page = pageNum;
    }
  }

  const pageSize = params.get('pageSize');
  if (pageSize) {
    const size = parseInt(pageSize, 10);
    if (!isNaN(size) && [25, 50, 100, 200].includes(size)) {
      pagination.pageSize = size;
    }
  }

  return pagination;
}

// Parse filter state from URL params
export function parseFiltersFromURL(params: URLSearchParams): { filters: FilterState; sort: SortConfig } {
  const filters: FilterState = { ...EMPTY_FILTER_STATE };

  const stage = params.get('stage');
  if (stage) filters.stage = stage.split(',') as LeadStage[];

  const source = params.get('source');
  if (source) filters.source = source.split(',') as LeadSource[];

  const temp = params.get('temp');
  if (temp) filters.temperature = temp.split(',') as LeadTemperature[];

  const tags = params.get('tags');
  if (tags) filters.tags = tags.split(',');

  const assigned = params.get('assigned');
  if (assigned) filters.assignedTo = assigned;

  const dateField = params.get('dateField');
  const dateStart = params.get('dateStart');
  const dateEnd = params.get('dateEnd');
  if (dateField) {
    filters.dateRange = {
      field: dateField as any,
      start: dateStart,
      end: dateEnd,
    };
  }

  const hasPhone = params.get('hasPhone');
  if (hasPhone) filters.hasPhone = hasPhone === 'true';

  const whatsapp = params.get('whatsapp');
  if (whatsapp) filters.whatsappOptIn = whatsapp === 'true';

  const search = params.get('q');
  if (search) filters.search = search;

  const program = params.get('program');
  if (program) filters.programFilter = program.split(',');

  const sort: SortConfig = {
    field: params.get('sort') || 'createdAt',
    direction: (params.get('dir') as 'asc' | 'desc') || 'desc',
  };

  return { filters, sort };
}
