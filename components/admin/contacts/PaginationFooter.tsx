import type { PaginationState } from "@/types/pagination";

interface Props {
  state: PaginationState;
  onFirst: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLast: () => void;
  onPageSize: (size: number) => void;
  pageSizeOptions: number[];
}

/** Ontraport-style footer: "Results X-Y of N | Page P of T | Records Per Page". */
export default function PaginationFooter({
  state,
  onFirst,
  onPrev,
  onNext,
  onLast,
  onPageSize,
  pageSizeOptions,
}: Props) {
  const total = state.totalItems;
  const startIndex = total === 0 ? 0 : (state.page - 1) * state.pageSize + 1;
  const endIndex = Math.min(state.page * state.pageSize, total);

  return (
    <div className="flex items-center justify-end gap-6 mt-3 text-sm text-[var(--on-text-muted)]">
      <span>
        Results {startIndex}-{endIndex} of {total.toLocaleString()}
      </span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={onFirst} className="px-1.5 disabled:opacity-40" disabled={state.page <= 1}>|&lt;</button>
        <button type="button" onClick={onPrev} className="px-1.5 disabled:opacity-40" disabled={state.page <= 1}>&lt;</button>
        <span>
          Page{" "}
          <span className="px-2 py-0.5 border rounded border-[var(--on-border)] text-[var(--on-text)]">
            {state.page}
          </span>{" "}
          of {state.totalPages}
        </span>
        <button type="button" onClick={onNext} className="px-1.5 disabled:opacity-40" disabled={state.page >= state.totalPages}>&gt;</button>
        <button type="button" onClick={onLast} className="px-1.5 disabled:opacity-40" disabled={state.page >= state.totalPages}>&gt;|</button>
      </div>
      <div className="flex items-center gap-2">
        <span>Records Per Page</span>
        <select
          value={state.pageSize}
          onChange={(e) => onPageSize(Number(e.target.value))}
          className="border rounded px-2 py-1 bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)]"
        >
          {pageSizeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
