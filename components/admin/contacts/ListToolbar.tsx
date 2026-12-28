/**
 * The Contacts title row: name + count, the list/card switch, one "⋯ More" menu for the less-used tools, and the
 * one main button (New Contact). Every tool that used to sit in the old action bar is still here, one click
 * further away: Import, Duplicates, New group, Edit columns, Pin this group, CRM settings.
 */
import { useEffect, useRef, useState } from "react";
import { Columns3, MoreHorizontal, Pin, Plus, Settings, Upload, Users, FolderPlus } from "lucide-react";
import ViewToggle from "@/components/admin/contacts/ViewToggle";

interface Props {
  total: number;
  isCounting: boolean;
  view: "list" | "card";
  onView: (v: "list" | "card") => void;
  onNewContact: () => void;
  onImport: () => void;
  onDuplicates: () => void;
  onNewGroup: () => void;
  onEditColumns: () => void;
  onSettings: () => void;
  /** Pin/unpin the open group; null when no group is open. */
  pin: { pinned: boolean; onToggle: () => void } | null;
}

const ITEM =
  "flex w-full items-center gap-2.5 px-3 py-2 text-sm text-left text-[var(--on-text)] hover:bg-[var(--on-row-hover)] focus:outline-none focus-visible:bg-[var(--on-row-hover)] disabled:opacity-40 disabled:cursor-not-allowed";

export default function ListToolbar(p: Props) {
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

  const run = (fn: () => void) => () => { setOpen(false); fn(); };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-4">
      <h1 tabIndex={-1} data-contacts-heading className="text-[28px] leading-tight font-bold text-[var(--on-text)] outline-none">Contacts</h1>
      <span className="text-sm text-[var(--on-text-muted)] tabular-nums">
        {p.total.toLocaleString()} {p.total === 1 ? "contact" : "contacts"}
        {p.isCounting && " (counting…)"}
      </span>
      <div className="ml-auto flex items-center gap-2">
        <ViewToggle view={p.view} onChange={p.onView} />
        <div className="relative" ref={ref}>
          <button
            ref={btnRef}
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label="More tools"
            title="More tools"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text-muted)] hover:text-[var(--on-text)] hover:bg-[var(--on-row-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)]"
          >
            <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
          </button>
          {open && (
            <div role="menu" className="absolute right-0 z-30 mt-1 w-56 rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] py-1 shadow-xl">
              <button type="button" role="menuitem" className={ITEM} onClick={run(p.onImport)}>
                <Upload className="w-4 h-4 text-[var(--on-text-muted)]" aria-hidden="true" /> Import contacts
              </button>
              <button type="button" role="menuitem" className={ITEM} onClick={run(p.onDuplicates)}>
                <Users className="w-4 h-4 text-[var(--on-text-muted)]" aria-hidden="true" /> Find duplicates
              </button>
              <div className="my-1 border-t border-[var(--on-border)]" />
              <button type="button" role="menuitem" className={ITEM} onClick={run(p.onNewGroup)}>
                <FolderPlus className="w-4 h-4 text-[var(--on-text-muted)]" aria-hidden="true" /> New group
              </button>
              <button
                type="button"
                role="menuitem"
                className={ITEM}
                disabled={!p.pin}
                title={p.pin ? undefined : "Open a group first"}
                onClick={p.pin ? run(p.pin.onToggle) : undefined}
              >
                <Pin className={`w-4 h-4 text-[var(--on-text-muted)] ${p.pin?.pinned ? "fill-current" : ""}`} aria-hidden="true" />
                {p.pin?.pinned ? "Unpin this group" : "Pin this group"}
              </button>
              <button type="button" role="menuitem" className={ITEM} onClick={run(p.onEditColumns)}>
                <Columns3 className="w-4 h-4 text-[var(--on-text-muted)]" aria-hidden="true" /> Edit columns
              </button>
              <div className="my-1 border-t border-[var(--on-border)]" />
              <button type="button" role="menuitem" className={ITEM} onClick={run(p.onSettings)}>
                <Settings className="w-4 h-4 text-[var(--on-text-muted)]" aria-hidden="true" /> CRM settings
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={p.onNewContact}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-sm font-medium text-white bg-[var(--on-tab-active)] hover:bg-[var(--on-blue-strong)] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--on-focus)]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> New Contact
        </button>
      </div>
    </div>
  );
}
