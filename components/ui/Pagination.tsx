/**
 * Pagination Component
 * Reusable pagination UI with page size selector
 */

import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import type { PaginationState } from "../../types/pagination";
import { DEFAULT_PAGINATION_CONFIG } from "../../types/pagination";

interface PaginationProps {
  state: PaginationState;
  visiblePageNumbers: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onFirstPage: () => void;
  onLastPage: () => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  pageSizeOptions?: number[];
  className?: string;
}

export default function Pagination({
  state,
  visiblePageNumbers,
  onPageChange,
  onPageSizeChange,
  onFirstPage,
  onLastPage,
  onPrevPage,
  onNextPage,
  pageSizeOptions = DEFAULT_PAGINATION_CONFIG.pageSizeOptions,
  className = "",
}: PaginationProps) {
  const { page, pageSize, totalItems, totalPages } = state;

  // Don't render if no items or only one page
  if (totalItems === 0 || totalPages <= 1) {
    // Still show item count for single page
    if (totalItems > 0 && totalPages === 1) {
      return (
        <div className={`flex items-center justify-between px-4 py-3 ${className}`}>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Showing <span className="font-medium">{totalItems}</span> {totalItems === 1 ? 'item' : 'items'}
          </p>
          <PageSizeSelector
            pageSize={pageSize}
            options={pageSizeOptions}
            onChange={onPageSizeChange}
          />
        </div>
      );
    }
    return null;
  }

  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalItems);

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-4 px-4 py-3 ${className}`}
      role="navigation"
      aria-label="Pagination"
    >
      {/* Item count */}
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Showing{" "}
        <span className="font-medium">{startItem}</span>
        {" - "}
        <span className="font-medium">{endItem}</span>
        {" of "}
        <span className="font-medium">{totalItems}</span>
      </p>

      {/* Page navigation and size selector */}
      <div className="flex items-center gap-4">
        {/* Page navigation */}
        <nav className="flex items-center gap-1" aria-label="Page navigation">
          {/* First page */}
          <button
            onClick={onFirstPage}
            disabled={page === 1}
            className="p-1.5 rounded text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent dark:disabled:hover:bg-transparent
              transition-colors"
            aria-label="Go to first page"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>

          {/* Previous page */}
          <button
            onClick={onPrevPage}
            disabled={page === 1}
            className="p-1.5 rounded text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent dark:disabled:hover:bg-transparent
              transition-colors"
            aria-label="Go to previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Page numbers */}
          <div className="flex items-center gap-1">
            {visiblePageNumbers.map((pageNum, index) => {
              if (pageNum === -1) {
                // Ellipsis
                return (
                  <span
                    key={`ellipsis-${index}`}
                    className="px-2 py-1 text-sm text-gray-400 dark:text-gray-500"
                  >
                    ...
                  </span>
                );
              }

              const isCurrentPage = pageNum === page;
              return (
                <button
                  key={pageNum}
                  onClick={() => onPageChange(pageNum)}
                  disabled={isCurrentPage}
                  className={`min-w-[32px] px-2 py-1 text-sm rounded transition-colors
                    ${
                      isCurrentPage
                        ? "bg-brand-primary text-white font-medium"
                        : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg"
                    }`}
                  aria-label={`Page ${pageNum}`}
                  aria-current={isCurrentPage ? "page" : undefined}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          {/* Next page */}
          <button
            onClick={onNextPage}
            disabled={page === totalPages}
            className="p-1.5 rounded text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent dark:disabled:hover:bg-transparent
              transition-colors"
            aria-label="Go to next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Last page */}
          <button
            onClick={onLastPage}
            disabled={page === totalPages}
            className="p-1.5 rounded text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent dark:disabled:hover:bg-transparent
              transition-colors"
            aria-label="Go to last page"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </nav>

        {/* Page size selector */}
        <PageSizeSelector
          pageSize={pageSize}
          options={pageSizeOptions}
          onChange={onPageSizeChange}
        />
      </div>
    </div>
  );
}

interface PageSizeSelectorProps {
  pageSize: number;
  options: number[];
  onChange: (size: number) => void;
}

function PageSizeSelector({ pageSize, options, onChange }: PageSizeSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="page-size"
        className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap"
      >
        Per page:
      </label>
      <select
        id="page-size"
        value={pageSize}
        onChange={(e) => onChange(Number(e.target.value))}
        className="px-2 py-1 text-sm rounded border border-gray-300 dark:border-dark-border
          bg-white dark:bg-dark-bg text-gray-900 dark:text-white
          focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
      >
        {options.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
    </div>
  );
}
