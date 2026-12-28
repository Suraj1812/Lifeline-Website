/**
 * The Status chip with its pick list, used in the Contacts list, the side panel and the contact page header.
 *
 * A button (not a native <select>): a closed native select changes value on every arrow key press, which would
 * save each step and could pass "Confirmed" (that value starts the LT confirmation email). Here a value is saved
 * only on click or Enter. The list opens in a portal so the table's sideways scroll box never clips it.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Loader2 } from "lucide-react";
import { WORK_STATUSES, isWorkStatus } from "@/functions/src/shared/inquiryStatus";
import { chipClassFor } from "@/components/admin/contacts/ValueChip";

export interface StatusOption {
  value: string;
  color?: string;
}

interface Props {
  value: string | undefined;
  /** Options from the Status field definition; undefined while they load (chip shows read-only). */
  options: StatusOption[] | undefined;
  /** Saves the new value ("" = no status). Throw to keep the old value; the caller shows the error. */
  onChange: (next: string) => Promise<void>;
  /** Whose status this is, for screen readers: "Status for Maya Torres". */
  contactName: string;
  size?: "sm" | "md";
}

interface Row {
  value: string;
  label: string;
  color?: string;
  group: "work" | "other" | "none";
}

const NO_STATUS = "";

function buildRows(options: StatusOption[], current: string): Row[] {
  const colorOf = new Map(options.map((o) => [o.value.toLowerCase(), o.color]));
  const work: Row[] = WORK_STATUSES.map((v) => ({ value: v, label: v, color: colorOf.get(v.toLowerCase()), group: "work" }));
  const others = options.filter((o) => !isWorkStatus(o.value)).map((o) => ({ value: o.value, label: o.value, color: o.color, group: "other" as const }));
  // A stored value that is not (or no longer) an option still shows, so the list never claims a wrong value.
  if (current && !isWorkStatus(current) && !others.some((o) => o.value.toLowerCase() === current.toLowerCase())) {
    others.unshift({ value: current, label: current, color: undefined, group: "other" });
  }
  return [...work, ...others, { value: NO_STATUS, label: "No status", group: "none" }];
}

export default function StatusPicker({ value, options, onChange, contactName, size = "sm" }: Props) {
  const current = (value ?? "").trim();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useRef(`status-list-${Math.random().toString(36).slice(2)}`).current;

  const shown = pending ?? current;
  const rows = useMemo(() => (options ? buildRows(options, current) : []), [options, current]);
  const shownColor = options?.find((o) => o.value.toLowerCase() === shown.toLowerCase())?.color;

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }, []);

  // Place the list under the chip (or above it when there is no room below).
  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const r = buttonRef.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 8;
    const above = r.top - 8;
    const useAbove = below < 220 && above > below;
    const maxHeight = Math.min(340, useAbove ? above : below);
    setPos({ top: useAbove ? r.top - maxHeight - 4 : r.bottom + 4, left: Math.min(r.left, window.innerWidth - 260), maxHeight });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const i = rows.findIndex((row) => row.value.toLowerCase() === current.toLowerCase());
    setActive(i >= 0 ? i : 0);
    listRef.current?.focus();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (listRef.current?.contains(t) || buttonRef.current?.contains(t)) return;
      close(false);
    };
    const onScrollOrResize = (e: Event) => {
      if (e.target instanceof Node && listRef.current?.contains(e.target)) return;
      close(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open, rows, current, close]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const choose = async (row: Row) => {
    close(true);
    if (row.value.toLowerCase() === current.toLowerCase()) return;
    setPending(row.value);
    try {
      await onChange(row.value);
    } catch {
      // The caller reported the error; show the saved value again.
    } finally {
      setPending(null);
    }
  };

  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(rows.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(rows.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const row = rows[active]; if (row) void choose(row); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "Tab") { close(false); }
  };

  const pad = size === "md" ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-xs";
  const readOnly = !options;

  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex">
      <button
        ref={buttonRef}
        type="button"
        disabled={readOnly || pending !== null}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Status for ${contactName}: ${shown || "no status"}. Change status`}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap max-w-[14rem] ${pad} ${
          shown ? chipClassFor(shown) : "text-[var(--on-text-muted)] border border-dashed border-[var(--on-border)]"
        } focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)] disabled:cursor-default`}
      >
        {shownColor && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: shownColor }} />}
        <span className="truncate">{shown || "Set status"}</span>
        {pending !== null ? (
          <Loader2 className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          !readOnly && <ChevronDown className="w-3 h-3 opacity-70 shrink-0" aria-hidden="true" />
        )}
      </button>
      {open && pos &&
        createPortal(
          <div className="on-crm" style={{ background: "transparent" }}>
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              tabIndex={-1}
              aria-label={`Status for ${contactName}`}
              aria-activedescendant={`${listId}-${active}`}
              onKeyDown={onListKey}
              style={{ position: "fixed", top: pos.top, left: pos.left, maxHeight: pos.maxHeight }}
              className="z-[70] w-60 overflow-y-auto rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] py-1 shadow-xl focus:outline-none"
            >
              {rows.map((row, i) => {
                const first = i === 0 || rows[i - 1].group !== row.group;
                const selected = row.value.toLowerCase() === current.toLowerCase();
                return (
                  <li key={`${row.group}-${row.value}`} role="presentation">
                    {first && row.group !== "none" && (
                      <div role="presentation" className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--on-text-muted)]">
                        {row.group === "work" ? "Follow-up" : "Other"}
                      </div>
                    )}
                    {first && row.group === "none" && <div role="presentation" className="my-1 border-t border-[var(--on-border)]" />}
                    <div
                      id={`${listId}-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => void choose(row)}
                      className={`flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer text-[var(--on-text)] ${
                        i === active ? "bg-[var(--on-row-hover)]" : ""
                      } ${selected ? "font-semibold" : ""}`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full shrink-0 border border-[var(--on-border)]"
                        style={row.color ? { backgroundColor: row.color, borderColor: row.color } : undefined}
                      />
                      <span className="truncate">{row.label}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body
        )}
    </span>
  );
}
