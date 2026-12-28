import { memo, type ReactNode } from "react";
import { ArrowUp, ArrowDown, ArrowUpDown, Eye } from "lucide-react";
import type { Lead } from "@/types/lead";
import type { ColumnDef } from "@/types/columnLayout";
import { type FieldDescriptor } from "@/services/groups/fieldRegistry";
import ColumnCell, { type CellContext } from "@/components/admin/contacts/columns/ColumnCell";
import { headerLabel } from "@/services/contacts/columnValues";

/** Header label for a column (kept as a named export for existing callers). */
export function columnLabel(fieldKey: string, fields: FieldDescriptor[]): string {
  return headerLabel(fieldKey, fields);
}

interface Props {
  leads: Lead[]; // current page
  columns: ColumnDef[];
  fields: FieldDescriptor[];
  percentile: (score: number) => number;
  sortKey: string | null;
  sortDir: "asc" | "desc";
  onSort: (fieldKey: string) => void;
  loading: boolean;
  error: string | null;
  onRowClick?: (lead: Lead) => void;
  // Selection (optional). When provided, a leading checkbox column is rendered.
  selectionHeader?: ReactNode;
  isRowSelected?: (id: string) => boolean;
  onToggleRow?: (id: string) => void;
  /** When set, renders a trailing peek (side panel) button per row. */
  onPeek?: (lead: Lead) => void;
  /** Program names and the Status editor for the cells. */
  cellContext?: CellContext;
  /** Message for an empty list (depends on the filters in use). */
  emptyText?: string;
}

interface RowProps {
  lead: Lead;
  columns: ColumnDef[];
  fields: FieldDescriptor[];
  percentile: (score: number) => number;
  isSelected: boolean;
  selectable: boolean;
  onToggleRow?: (id: string) => void;
  onRowClick?: (lead: Lead) => void;
  onPeek?: (lead: Lead) => void;
  cellContext?: CellContext;
}

/** One row. Memoized: ticking a checkbox re-renders only that row, not every Status chip on the page. */
const ContactRow = memo(function ContactRow({
  lead,
  columns,
  fields,
  percentile,
  isSelected,
  selectable,
  onToggleRow,
  onRowClick,
  onPeek,
  cellContext,
}: RowProps) {
  const name = `${lead.firstName ?? ""} ${lead.lastName ?? ""}`.trim() || "this contact";
  return (
    <tr
      onClick={() => onRowClick?.(lead)}
      className={
        "border-b last:border-b-0 border-[var(--on-border)] hover:bg-[var(--on-row-hover)] " +
        (isSelected ? "bg-[var(--on-blue-soft)] " : "") +
        (onRowClick ? "cursor-pointer" : "")
      }
    >
      {selectable && (
        <td className="pl-4 pr-2 py-3.5 align-middle w-10" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            aria-label={`Select ${name}`}
            checked={isSelected}
            onChange={() => onToggleRow?.(lead.id)}
          />
        </td>
      )}
      {columns.map((col) => (
        <td key={col.fieldKey} className="px-3 py-3.5 align-middle">
          <ColumnCell lead={lead} fieldKey={col.fieldKey} fields={fields} percentile={percentile} ctx={cellContext} />
        </td>
      ))}
      {onPeek && (
        <td className="px-2 py-3.5 align-middle text-right" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onPeek(lead)}
            title="Open details beside the list"
            aria-label={`Open details for ${name}`}
            data-peek-id={lead.id}
            className="p-1.5 rounded-md text-[var(--on-text-muted)] hover:text-[var(--on-blue)] hover:bg-[var(--on-blue-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)]"
          >
            <Eye className="w-4 h-4" />
          </button>
        </td>
      )}
    </tr>
  );
});

export default function ContactsTable({
  leads,
  columns,
  fields,
  percentile,
  sortKey,
  sortDir,
  onSort,
  loading,
  error,
  onRowClick,
  selectionHeader,
  isRowSelected,
  onToggleRow,
  onPeek,
  cellContext,
  emptyText = "No contacts match this group.",
}: Props) {
  const selectable = !!isRowSelected && !!onToggleRow;
  const colCount = Math.max(columns.length, 1) + (selectable ? 1 : 0) + (onPeek ? 1 : 0);

  return (
    <div className="border border-t-0 bg-[var(--on-surface)] border-[var(--on-border)] rounded-b-lg overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--on-border)] text-left">
            {selectable && <th className="pl-4 pr-2 py-3 w-10">{selectionHeader}</th>}
            {columns.map((col) => {
              const active = sortKey === col.fieldKey;
              return (
                <th
                  key={col.fieldKey}
                  scope="col"
                  aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                  className="px-3 py-3 font-semibold text-[13px] whitespace-nowrap text-[var(--on-header-text)]"
                >
                  <button
                    type="button"
                    onClick={() => onSort(col.fieldKey)}
                    className="inline-flex items-center gap-1 hover:text-[var(--on-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)] rounded"
                  >
                    {headerLabel(col.fieldKey, fields)}
                    {active ? (
                      sortDir === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </button>
                </th>
              );
            })}
            {onPeek && <th className="px-3 py-3 w-10"><span className="sr-only">Details</span></th>}
          </tr>
        </thead>
        <tbody>
          {loading && leads.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="px-4 py-10 text-center text-[var(--on-text-muted)]">
                Loading contacts...
              </td>
            </tr>
          ) : error ? (
            <tr>
              <td colSpan={colCount} className="px-4 py-10 text-center text-red-500">
                {error}
              </td>
            </tr>
          ) : leads.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="px-4 py-10 text-center text-[var(--on-text-muted)]">
                {emptyText}
              </td>
            </tr>
          ) : (
            leads.map((lead) => (
              <ContactRow
                key={lead.id}
                lead={lead}
                columns={columns}
                fields={fields}
                percentile={percentile}
                isSelected={selectable ? isRowSelected!(lead.id) : false}
                selectable={selectable}
                onToggleRow={onToggleRow}
                onRowClick={onRowClick}
                onPeek={onPeek}
                cellContext={cellContext}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
