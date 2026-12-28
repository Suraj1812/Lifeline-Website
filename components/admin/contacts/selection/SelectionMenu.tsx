import { useEffect, useRef, useState } from "react";
import { SquareStack } from "lucide-react";

interface Props {
  pageCount: number;
  groupCount: number;
  isAllPageSelected: boolean;
  onToggleAllOnPage: () => void;
  onAllInGroup: () => void;
  onAllOnPage: () => void;
  onDeselectAll: () => void;
}

/**
 * The header selection control: a checkbox (toggles current page) plus a caret
 * menu with "All in Group (N) / All on Page (n) / Deselect All".
 */
export default function SelectionMenu({
  pageCount,
  groupCount,
  isAllPageSelected,
  onToggleAllOnPage,
  onAllInGroup,
  onAllOnPage,
  onDeselectAll,
}: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const choose = (fn: () => void) => {
    fn();
    setOpen(false);
  };

  return (
    <div className="relative flex items-center gap-1" ref={ref}>
      <input
        type="checkbox"
        checked={isAllPageSelected}
        onChange={onToggleAllOnPage}
        title="Select all on page"
        aria-label="Select all on this page"
      />
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Selection options"
        className={
          "p-1 rounded transition-colors " +
          (open
            ? "text-[var(--on-blue)] bg-[var(--on-blue-soft)]"
            : "text-[var(--on-text-muted)] hover:text-[var(--on-blue)] hover:bg-[var(--on-row-hover)]")
        }
      >
        <SquareStack className="w-4 h-4" />
      </button>
      {open && (
        <div className="absolute z-40 top-full left-0 mt-1 w-48 rounded-md shadow-lg bg-[var(--on-surface)] border border-[var(--on-border)] text-[var(--on-text)]">
          <button type="button" onClick={() => choose(onAllInGroup)} className="block w-full px-3 py-2 text-sm text-left hover:bg-[var(--on-row-hover)]">
            All matching ({groupCount.toLocaleString()})
          </button>
          <button type="button" onClick={() => choose(onAllOnPage)} className="block w-full px-3 py-2 text-sm text-left hover:bg-[var(--on-row-hover)]">
            All on Page ({pageCount})
          </button>
          <button type="button" onClick={() => choose(onDeselectAll)} className="block w-full px-3 py-2 text-sm text-left hover:bg-[var(--on-row-hover)]">
            Deselect All
          </button>
        </div>
      )}
    </div>
  );
}
