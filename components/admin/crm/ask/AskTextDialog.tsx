/**
 * A small dialog with one text field (list name, wrong-answer report). Errors stay in the dialog.
 */
import { useEffect, useRef, useState } from "react";

interface Props {
  title: string;
  label: string;
  action: string;
  initial?: string;
  multiline?: boolean;
  onClose: () => void;
  onSubmit: (value: string) => Promise<void>;
}

export default function AskTextDialog({ title, label, action, initial = "", multiline = false, onClose, onSubmit }: Props) {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    setSaving(true);
    setErr(null);
    try {
      await onSubmit(value.trim());
      onClose();
    } catch (error: unknown) {
      setErr(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const field = "w-full px-3 py-2 rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--on-blue)]/40";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" role="dialog" aria-modal="true" aria-labelledby="ask-dialog-title" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="on-crm w-full max-w-md rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-5 flex flex-col gap-3 shadow-xl">
        <h2 id="ask-dialog-title" className="text-base font-semibold text-[var(--on-text)]">{title}</h2>
        <label htmlFor="ask-dialog-field" className="text-sm text-[var(--on-text-muted)]">{label}</label>
        {multiline
          ? <textarea id="ask-dialog-field" ref={ref} rows={4} className={field} value={value} onChange={(e) => setValue(e.target.value)} />
          : <input id="ask-dialog-field" ref={ref} className={field} value={value} onChange={(e) => setValue(e.target.value)} maxLength={120} />}
        {err && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{err}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-md text-sm text-[var(--on-text)] hover:bg-[var(--on-row-hover)]">Cancel</button>
          <button type="submit" disabled={saving || !value.trim()} className="px-3 py-1.5 rounded-md text-sm font-medium bg-[var(--on-blue)] text-white disabled:opacity-50">
            {saving ? "Saving…" : action}
          </button>
        </div>
      </form>
    </div>
  );
}
