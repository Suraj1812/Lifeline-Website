/** Generic Ontraport-style sortable table + pagination footer for any row type. */
import { useMemo, useState, type ReactNode } from "react";
import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import PaginationFooter from "@/components/admin/contacts/PaginationFooter";
import { usePagination } from "@/hooks/usePagination";

export interface OnColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  align?: "left" | "right";
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
}

const PAGE_SIZES = [5, 25, 50, 100];

export default function OnTable<T extends { id: string }>({
  columns,
  rows,
  onRowClick,
  loading,
  emptyText = "There are no items to display",
  defaultSortKey,
  defaultSortDir = "desc",
  pageSize = 25,
}: {
  columns: OnColumn<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
  loading?: boolean;
  emptyText?: string;
  defaultSortKey?: string;
  defaultSortDir?: "asc" | "desc";
  pageSize?: number;
}) {
  const [sortKey, setSortKey] = useState(defaultSortKey || "");
  const [sortDir, setSortDir] = useState<"asc" | "desc">(defaultSortDir);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sortKey && c.sortValue);
    if (!col?.sortValue) return rows;
    const arr = [...rows];
    arr.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [rows, sortKey, sortDir, columns]);

  const { items, state, goToFirstPage, goToPrevPage, goToNextPage, goToLastPage, setPageSize } = usePagination({
    items: sorted,
    config: { defaultPageSize: pageSize, pageSizeOptions: PAGE_SIZES, persistInUrl: false },
  });

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-[var(--on-text)]">
          <thead>
            <tr className="border-b border-[var(--on-border)]">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`px-3 py-2 font-medium text-[var(--on-header-text)] whitespace-nowrap ${c.align === "right" ? "text-right" : "text-left"} ${c.sortable ? "cursor-pointer select-none" : ""}`}
                  onClick={c.sortable ? () => toggleSort(c.key) : undefined}
                >
                  <span className="inline-flex items-center gap-1">
                    {c.label}
                    {c.sortable &&
                      (sortKey === c.key ? (
                        sortDir === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-40" />
                      ))}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-4 text-[var(--on-text-muted)]">Loading…</td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-center text-[var(--on-text-muted)]">{emptyText}</td>
              </tr>
            ) : (
              items.map((row) => (
                <tr
                  key={row.id}
                  className={`border-b border-[var(--on-border)] last:border-0 ${onRowClick ? "cursor-pointer hover:bg-[var(--on-row-hover)]" : ""}`}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`px-3 py-2 ${c.align === "right" ? "text-right" : "text-left"}`}>{c.render(row)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {state.totalItems > 0 && (
        <PaginationFooter
          state={state}
          onFirst={goToFirstPage}
          onPrev={goToPrevPage}
          onNext={goToNextPage}
          onLast={goToLastPage}
          onPageSize={setPageSize}
          pageSizeOptions={PAGE_SIZES}
        />
      )}
    </div>
  );
}
