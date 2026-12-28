/**
 * "Assigned to" button with a menu of team members, used in the side panel and the contact page header.
 * The person currently assigned always shows, even when they are no longer an admin.
 */
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, UserRound } from "lucide-react";
import type { Lead } from "@/types/lead";
import type { Assignee } from "@/services/contacts/leadWork";
import { useAssignees } from "@/hooks/useAssignees";

interface Props {
  lead: Lead;
  myUid: string;
  /** Saves the choice (null = unassign). Throw to keep the old value; the caller shows the error. */
  onChange: (who: Assignee | null) => Promise<void>;
}

const ITEM =
  "flex w-full items-center gap-2 px-3 py-1.5 text-sm text-left text-[var(--on-text)] hover:bg-[var(--on-row-hover)] focus:outline-none focus-visible:bg-[var(--on-row-hover)]";

export default function AssigneePicker({ lead, myUid, onChange }: Props) {
  const team = useAssignees();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const currentUid = lead.assignedTo || "";
  const currentName = lead.assignedToName || "";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setOpen(false); btnRef.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const choices: Assignee[] = (() => {
    const list = [...(team ?? [])];
    if (currentUid && !list.some((a) => a.uid === currentUid)) list.unshift({ uid: currentUid, label: currentName || "Former team member" });
    const mine = list.findIndex((a) => a.uid === myUid);
    if (mine > 0) list.unshift(...list.splice(mine, 1));
    return list;
  })();

  const pick = async (who: Assignee | null) => {
    setOpen(false);
    btnRef.current?.focus();
    if ((who?.uid ?? "") === currentUid) return;
    setSaving(true);
    try {
      await onChange(who);
    } catch {
      // The caller reported the error.
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative inline-block" ref={ref}>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={saving}
        onClick={() => setOpen((o) => !o)}
        aria-label={`Assigned to: ${currentName || "nobody"}. Change`}
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border border-[var(--on-border)] bg-[var(--on-surface)] text-sm text-[var(--on-text)] hover:bg-[var(--on-row-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)] disabled:opacity-60"
      >
        <UserRound className="w-3.5 h-3.5 text-[var(--on-text-muted)]" aria-hidden="true" />
        <span className={currentName ? "" : "text-[var(--on-text-muted)]"}>{currentName || "Unassigned"}</span>
        {saving ? <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> : <ChevronDown className="w-3 h-3 opacity-70" aria-hidden="true" />}
      </button>
      {open && (
        <div role="menu" className="absolute left-0 z-40 mt-1 w-56 max-h-72 overflow-y-auto rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] py-1 shadow-xl">
          {team === undefined && <div className="px-3 py-2 text-sm text-[var(--on-text-muted)]">Loading team…</div>}
          <button type="button" role="menuitemradio" aria-checked={!currentUid} className={ITEM} onClick={() => void pick(null)}>
            <Check className={`w-4 h-4 ${!currentUid ? "text-[var(--on-blue)]" : "opacity-0"}`} aria-hidden="true" /> Unassigned
          </button>
          {choices.map((a) => (
            <button key={a.uid} type="button" role="menuitemradio" aria-checked={a.uid === currentUid} className={ITEM} onClick={() => void pick(a)}>
              <Check className={`w-4 h-4 ${a.uid === currentUid ? "text-[var(--on-blue)]" : "opacity-0"}`} aria-hidden="true" />
              {a.label}
              {a.uid === myUid && <span className="text-xs text-[var(--on-text-muted)]">(me)</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
