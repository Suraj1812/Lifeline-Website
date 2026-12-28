/**
 * Enrollment settings popover on the automation canvas: "Can run again for the same person"
 * (enrollment.reEntry) and "Include imported contacts" (enrollment.includeImportSilent).
 * Each change is confirmed, then sent as a PARTIAL patch with ONLY the changed key — the server
 * keeps the other keys. restartOnTriggerFieldChange is never sent from here.
 */
import { useEffect, useRef, useState } from "react";
import { Settings2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { automationsGraphApi } from "@/services/automationsGraphApi";
import type { AutomationGraph, EnrollmentPatch } from "@/types/automationGraph";
import ConfirmDialog from "./ConfirmDialog";

type Key = "reEntry" | "includeImportSilent";

interface Pending {
  key: Key;
  to: boolean;
  /** Imported-contact count (only when turning "Include imported contacts" on). undefined = loading, null = failed. */
  count?: number | null;
}

interface Props {
  graph: AutomationGraph;
  onChanged: (patch: EnrollmentPatch) => void;
}

const LABEL: Record<Key, string> = {
  reEntry: "Can run again for the same person",
  includeImportSilent: "Include imported contacts",
};

export default function EnrollmentSettings({ graph, onChanged }: Props) {
  const { isSuperAdmin } = useAuth();
  const { success, error } = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [saving, setSaving] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const current: Record<Key, boolean> = {
    reEntry: graph.enrollment?.reEntry === true,
    includeImportSilent: graph.enrollment?.includeImportSilent === true,
  };

  useEffect(() => {
    if (!open || pending) return;
    const onDown = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btnRef.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, pending]);

  const ask = (key: Key, to: boolean) => {
    if (key === "includeImportSilent" && to) {
      setPending({ key, to, count: undefined });
      automationsGraphApi.importedCount()
        .then((r) => setPending((p) => (p && p.key === key ? { ...p, count: typeof r.count === "number" ? r.count : null } : p)))
        .catch(() => setPending((p) => (p && p.key === key ? { ...p, count: null } : p)));
    } else {
      setPending({ key, to });
    }
  };

  const confirm = async () => {
    if (!pending || saving) return;
    const patch: EnrollmentPatch = pending.key === "reEntry" ? { reEntry: pending.to } : { includeImportSilent: pending.to };
    setSaving(true);
    try {
      await automationsGraphApi.update(graph.id, { enrollment: patch });
      onChanged(patch);
      success("Setting saved", `${LABEL[pending.key]}: ${pending.to ? "on" : "off"}`);
      setPending(null);
    } catch (e) {
      error("Couldn't change the setting", e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const live = graph.status === "published";

  return (
    <div className="relative" ref={boxRef}>
      <button
        ref={btnRef}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Who can enter this automation"
        className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded text-[var(--on-text)]"
      >
        <Settings2 size={13} /> Enrollment
      </button>

      {open && (
        <div role="dialog" aria-label="Enrollment settings"
          className="absolute right-0 top-full mt-1 z-40 w-[300px] bg-[var(--on-page-bg)] border border-[var(--on-border)] rounded-lg shadow-lg p-3 space-y-3">
          <label className="flex items-start gap-2 text-[13px] text-[var(--on-text)]">
            <input type="checkbox" className="mt-0.5" checked={current.reEntry}
              onChange={(e) => ask("reEntry", e.target.checked)} />
            <span>{LABEL.reEntry}</span>
          </label>
          <div>
            <label className={`flex items-start gap-2 text-[13px] ${isSuperAdmin ? "text-[var(--on-text)]" : "text-[var(--on-text-muted)]"}`}>
              <input type="checkbox" className="mt-0.5" checked={current.includeImportSilent} disabled={!isSuperAdmin}
                aria-describedby="enroll-import-note"
                onChange={(e) => ask("includeImportSilent", e.target.checked)} />
              <span>{LABEL.includeImportSilent}</span>
            </label>
            <p id="enroll-import-note" className="ml-6 text-[11px] text-[var(--on-text-muted)]">
              {isSuperAdmin
                ? "Contacts marked as imported (for example, from a CSV import)."
                : "Only a superadmin can change this."}
            </p>
          </div>
        </div>
      )}

      {pending && (
        <ConfirmDialog
          title={`${pending.to ? "Turn on" : "Turn off"}: ${LABEL[pending.key]}?`}
          confirmLabel={pending.to ? "Turn on" : "Turn off"}
          busy={saving}
          confirmDisabled={pending.key === "includeImportSilent" && pending.to && pending.count === undefined}
          onConfirm={() => void confirm()}
          onCancel={() => setPending(null)}
        >
          <p>{live ? "This applies immediately to the live automation." : "This applies immediately, and stays when you publish."}</p>
          {pending.key === "includeImportSilent" && pending.to && (
            <p>
              {pending.count === undefined ? "Counting imported contacts…"
                : pending.count === null ? "The number of imported contacts could not be loaded."
                : `About ${pending.count.toLocaleString()} imported contacts could enter.`}
            </p>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
