/**
 * Pagination Types
 * Type definitions for client-side pagination
 */

export interface PaginationState {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginationConfig {
  defaultPageSize: number;        // Default: 50
  pageSizeOptions: number[];      // Default: [25, 50, 100, 200]
  maxVisiblePages: number;        // Default: 7
  persistInUrl: boolean;          // Default: true
}

export const DEFAULT_PAGINATION_CONFIG: PaginationConfig = {
  defaultPageSize: 50,
  pageSizeOptions: [25, 50, 100, 200],
  maxVisiblePages: 7,
  persistInUrl: true,
};

export interface PaginationResult<T> {
  items: T[];
  state: PaginationState;
  goToPage: (page: number) => void;
  goToNextPage: () => void;
  goToPrevPage: () => void;
  goToFirstPage: () => void;
  goToLastPage: () => void;
  setPageSize: (size: number) => void;
  visiblePageNumbers: number[];
}
