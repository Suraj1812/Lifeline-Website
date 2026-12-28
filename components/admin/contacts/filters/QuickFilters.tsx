/**
 * Quick filter buttons above the Contacts list: Status, Added and Program. Each opens a small menu; choices are
 * written to the address bar by the parent (see services/contacts/quickFilters.ts).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { WORK_STATUSES, isWorkStatus } from "@/functions/src/shared/inquiryStatus";
import {
  ADDED_CHOICES,
  NEEDS_HELP_TOKEN,
  NONE_TOKEN,
  isFiltering,
  statusSummary,
  type AddedChoice,
  type QuickFilterState,
} from "@/services/contacts/quickFilters";

interface Props {
  value: QuickFilterState;
  onChange: (next: QuickFilterState) => void;
  /** The Status field's options (old values included). */
  statusOptions: string[];
  /** Programs found in the loaded contacts, with counts. */
  programs: { name: string; count: number }[];
}

const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-sm whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)]";
const ITEM =
  "flex w-full items-center gap-2 px-3 py-1.5 text-sm text-left text-[var(--on-text)] hover:bg-[var(--on-row-hover)] focus:outline-none focus-visible:bg-[var(--on-row-hover)]";

function Menu({ label, active, children, wide }: { label: ReactNode; active: boolean; children: (close: () => void) => ReactNode; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setOpen(false); btnRef.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`${BTN} ${active ? "border-[var(--on-blue)] bg-[var(--on-blue-soft)] text-[var(--on-blue-strong)]" : "border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)] hover:bg-[var(--on-row-hover)]"}`}
      >
        {label}
        <ChevronDown className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
      </button>
      {open && (
        <div className={`absolute left-0 z-30 mt-1 ${wide ? "w-64" : "w-52"} max-h-[22rem] overflow-y-auto rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] py-1 shadow-xl`}>
          {children(() => { setOpen(false); btnRef.current?.focus(); })}
        </div>
      )}
    </div>
  );
}

function Tick({ on }: { on: boolean }) {
  return <Check className={`w-4 h-4 shrink-0 ${on ? "text-[var(--on-blue)]" : "opacity-0"}`} aria-hidden="true" />;
}

function Heading({ children }: { children: ReactNode }) {
  return <div className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--on-text-muted)]">{children}</div>;
}

export default function QuickFilters({ value, onChange, statusOptions, programs }: Props) {
  const set = (patch: Partial<QuickFilterState>) => onChange({ ...value, ...patch });
  const toggleStatus = (v: string) => {
    // "Needs help" is a shortcut; picking single values replaces it.
    const base = value.status.filter((s) => s !== NEEDS_HELP_TOKEN);
    set({ status: base.includes(v) ? base.filter((s) => s !== v) : [...base, v] });
  };
  const others = statusOptions.filter((o) => !isWorkStatus(o));
  const addedLabel = ADDED_CHOICES.find((c) => c.value === value.added)?.label ?? "Any time";
  const programLabel = value.program === NONE_TOKEN ? "No program" : value.program || "All programs";

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick filters">
      <Menu label={<>Status: <strong className="font-semibold">{statusSummary(value.status)}</strong></>} active={value.status.length > 0} wide>
        {(close) => (
          <>
            <button type="button" className={ITEM} onClick={() => { set({ status: [] }); close(); }}>
              <Tick on={value.status.length === 0} /> All statuses
            </button>
            <button type="button" className={ITEM} onClick={() => { set({ status: [NEEDS_HELP_TOKEN] }); close(); }}>
              <Tick on={value.status.length === 1 && value.status[0] === NEEDS_HELP_TOKEN} />
              <span>Needs help <span className="text-[var(--on-text-muted)]">(not Handled)</span></span>
            </button>
            <Heading>Follow-up</Heading>
            {WORK_STATUSES.map((s) => (
              <button key={s} type="button" role="menuitemcheckbox" aria-checked={value.status.includes(s)} className={ITEM} onClick={() => toggleStatus(s)}>
                <Tick on={value.status.includes(s)} /> {s}
              </button>
            ))}
            {others.length > 0 && <Heading>Other</Heading>}
            {others.map((s) => (
              <button key={s} type="button" role="menuitemcheckbox" aria-checked={value.status.includes(s)} className={ITEM} onClick={() => toggleStatus(s)}>
                <Tick on={value.status.includes(s)} /> {s}
              </button>
            ))}
            <div className="my-1 border-t border-[var(--on-border)]" />
            <button type="button" role="menuitemcheckbox" aria-checked={value.status.includes(NONE_TOKEN)} className={ITEM} onClick={() => toggleStatus(NONE_TOKEN)}>
              <Tick on={value.status.includes(NONE_TOKEN)} /> No status
            </button>
          </>
        )}
      </Menu>

      <Menu label={<>Added: <strong className="font-semibold">{addedLabel}</strong></>} active={value.added !== "any"}>
        {(close) =>
          ADDED_CHOICES.map((c) => (
            <button key={c.value} type="button" className={ITEM} onClick={() => { set({ added: c.value as AddedChoice }); close(); }}>
              <Tick on={value.added === c.value} /> {c.label}
            </button>
          ))
        }
      </Menu>

      <Menu label={<>Program: <strong className="font-semibold">{programLabel}</strong></>} active={value.program !== ""} wide>
        {(close) => (
          <>
            <button type="button" className={ITEM} onClick={() => { set({ program: "" }); close(); }}>
              <Tick on={value.program === ""} /> All programs
            </button>
            {/* A program in the address bar that no loaded contact has stays selectable. */}
            {value.program && value.program !== NONE_TOKEN && !programs.some((p) => p.name === value.program) && (
              <button type="button" className={ITEM} onClick={close}>
                <Tick on /> {value.program}
              </button>
            )}
            {programs.map((p) => (
              <button key={p.name} type="button" className={ITEM} onClick={() => { set({ program: p.name }); close(); }}>
                <Tick on={value.program === p.name} />
                <span className="flex-1 truncate">{p.name}</span>
                <span className="text-xs text-[var(--on-text-muted)] tabular-nums">{p.count}</span>
              </button>
            ))}
            <div className="my-1 border-t border-[var(--on-border)]" />
            <button type="button" className={ITEM} onClick={() => { set({ program: NONE_TOKEN }); close(); }}>
              <Tick on={value.program === NONE_TOKEN} /> No program
            </button>
          </>
        )}
      </Menu>

      {isFiltering(value) && (
        <button
          type="button"
          onClick={() => onChange({ status: [], added: "any", program: "" })}
          className="inline-flex items-center gap-1 h-9 px-2 text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)] rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)]"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" /> Clear filters
        </button>
      )}
    </div>
  );
}
