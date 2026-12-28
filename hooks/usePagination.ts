/**
 * usePagination Hook
 * Provides client-side pagination with URL state sync
 */

import { useMemo, useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  PaginationConfig,
  PaginationResult,
  PaginationState,
} from "../types/pagination";
import { DEFAULT_PAGINATION_CONFIG } from "../types/pagination";

interface UsePaginationOptions<T> {
  items: T[];
  config?: Partial<PaginationConfig>;
}

export function usePagination<T>({
  items,
  config: configOverride = {},
}: UsePaginationOptions<T>): PaginationResult<T> {
  const [searchParams, setSearchParams] = useSearchParams();
  const config = { ...DEFAULT_PAGINATION_CONFIG, ...configOverride };

  // Track previous items length to detect filter changes
  const prevItemsLengthRef = useRef(items.length);
  const prevItemsRef = useRef(items);

  // Parse page and pageSize from URL
  const pageFromUrl = parseInt(searchParams.get("page") || "1", 10);
  const pageSizeFromUrl = parseInt(
    searchParams.get("pageSize") || String(config.defaultPageSize),
    10
  );

  // Validate pageSize
  const pageSize = config.pageSizeOptions.includes(pageSizeFromUrl)
    ? pageSizeFromUrl
    : config.defaultPageSize;

  // Calculate total pages
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Clamp page to valid range
  const page = Math.min(Math.max(1, pageFromUrl), totalPages);

  // Auto-reset to page 1 when items change (filter change)
  useEffect(() => {
    const itemsChanged = prevItemsRef.current !== items;
    const lengthChanged = prevItemsLengthRef.current !== items.length;

    // Only reset if the items array reference changed AND length changed
    // This indicates a filter change rather than just a selection change
    if (itemsChanged && lengthChanged && pageFromUrl !== 1) {
      const newParams = new URLSearchParams(searchParams);
      newParams.set("page", "1");
      setSearchParams(newParams, { replace: true });
    }

    prevItemsLengthRef.current = items.length;
    prevItemsRef.current = items;
  }, [items, items.length, pageFromUrl, searchParams, setSearchParams]);

  // Correct invalid page in URL (e.g., after filter reduces results)
  useEffect(() => {
    if (pageFromUrl > totalPages && totalPages > 0) {
      const newParams = new URLSearchParams(searchParams);
      newParams.set("page", String(totalPages));
      setSearchParams(newParams, { replace: true });
    }
  }, [pageFromUrl, totalPages, searchParams, setSearchParams]);

  // Paginate items
  const paginatedItems = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return items.slice(startIndex, startIndex + pageSize);
  }, [items, page, pageSize]);

  // Calculate visible page numbers with ellipsis logic
  const visiblePageNumbers = useMemo(() => {
    const { maxVisiblePages } = config;

    if (totalPages <= maxVisiblePages) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages: number[] = [];
    const halfVisible = Math.floor(maxVisiblePages / 2);

    // Always show first page
    pages.push(1);

    let startPage = Math.max(2, page - halfVisible + 1);
    let endPage = Math.min(totalPages - 1, page + halfVisible - 1);

    // Adjust range if we're near the beginning
    if (page <= halfVisible) {
      endPage = maxVisiblePages - 2;
    }

    // Adjust range if we're near the end
    if (page >= totalPages - halfVisible) {
      startPage = totalPages - maxVisiblePages + 3;
    }

    // Add ellipsis after first page if needed
    if (startPage > 2) {
      pages.push(-1); // -1 represents ellipsis
    }

    // Add middle pages
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    // Add ellipsis before last page if needed
    if (endPage < totalPages - 1) {
      pages.push(-1); // -1 represents ellipsis
    }

    // Always show last page
    if (totalPages > 1) {
      pages.push(totalPages);
    }

    return pages;
  }, [totalPages, page, config]);

  // Navigation functions
  const updatePage = useCallback(
    (newPage: number) => {
      if (!config.persistInUrl) return;

      const newParams = new URLSearchParams(searchParams);
      if (newPage === 1) {
        newParams.delete("page");
      } else {
        newParams.set("page", String(newPage));
      }
      setSearchParams(newParams, { replace: true });
    },
    [config.persistInUrl, searchParams, setSearchParams]
  );

  const goToPage = useCallback(
    (targetPage: number) => {
      const clampedPage = Math.min(Math.max(1, targetPage), totalPages);
      if (clampedPage !== page) {
        updatePage(clampedPage);
      }
    },
    [page, totalPages, updatePage]
  );

  const goToNextPage = useCallback(() => {
    if (page < totalPages) {
      updatePage(page + 1);
    }
  }, [page, totalPages, updatePage]);

  const goToPrevPage = useCallback(() => {
    if (page > 1) {
      updatePage(page - 1);
    }
  }, [page, updatePage]);

  const goToFirstPage = useCallback(() => {
    if (page !== 1) {
      updatePage(1);
    }
  }, [page, updatePage]);

  const goToLastPage = useCallback(() => {
    if (page !== totalPages) {
      updatePage(totalPages);
    }
  }, [page, totalPages, updatePage]);

  const setPageSize = useCallback(
    (newSize: number) => {
      if (!config.pageSizeOptions.includes(newSize)) return;

      const newParams = new URLSearchParams(searchParams);

      // Reset to page 1 when changing page size
      newParams.delete("page");

      if (newSize === config.defaultPageSize) {
        newParams.delete("pageSize");
      } else {
        newParams.set("pageSize", String(newSize));
      }

      setSearchParams(newParams, { replace: true });
    },
    [config.pageSizeOptions, config.defaultPageSize, searchParams, setSearchParams]
  );

  const state: PaginationState = {
    page,
    pageSize,
    totalItems,
    totalPages,
  };

  return {
    items: paginatedItems,
    state,
    goToPage,
    goToNextPage,
    goToPrevPage,
    goToFirstPage,
    goToLastPage,
    setPageSize,
    visiblePageNumbers,
  };
}
