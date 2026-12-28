/**
 * Small keyboard-usable confirm dialog for the automation builder (Escape cancels, focus starts
 * on Cancel and stays inside the dialog). Uses the `.on-crm` tokens.
 */
import { useEffect, useId, useRef, type ReactNode, type KeyboardEvent } from "react";
import { Loader2 } from "lucide-react";

interface Props {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  /** Disable only the confirm button (e.g. while a number in the message is still loading). */
  confirmDisabled?: boolean;
  /** "danger" for stop/archive actions. */
  tone?: "danger" | "default";
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({ title, children, confirmLabel, busy = false, confirmDisabled = false, tone = "default", onConfirm, onCancel }: Props) {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { cancelRef.current?.focus(); }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && !busy) { e.preventDefault(); onCancel(); return; }
    if (e.key !== "Tab" || !boxRef.current) return;
    // Keep Tab inside the dialog.
    const focusables = Array.from(boxRef.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const confirmCls = tone === "danger"
    ? "bg-red-600 hover:bg-red-700 text-white"
    : "bg-[var(--on-blue)] hover:opacity-90 text-white";

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 on-crm" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-black/40" onClick={busy ? undefined : onCancel} aria-hidden />
      <div
        ref={boxRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-md bg-[var(--on-page-bg)] border border-[var(--on-border)] rounded-xl shadow-2xl"
      >
        <div className="px-4 py-3 border-b border-[var(--on-border)]">
          <h2 id={titleId} className="text-[14px] font-semibold text-[var(--on-text)]">{title}</h2>
        </div>
        <div className="px-4 py-3 text-[13px] text-[var(--on-text)] space-y-2">{children}</div>
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-[var(--on-border)]">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-3 py-1.5 text-[13px] rounded border border-[var(--on-border)] text-[var(--on-text)] hover:bg-[var(--on-row-hover)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-[13px] rounded disabled:opacity-60 ${confirmCls}`}
          >
            {busy && <Loader2 size={13} className="animate-spin" />} {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
