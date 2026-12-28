/** A small modal frame shared by the contact page dialogs (Escape closes; CRM theme). */
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { FOCUS } from "./format";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export default function DialogShell({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    // Skip disabled fields (texting not allowed), else focus stays outside and Escape never reaches the dialog.
    const first = ref.current?.querySelector<HTMLElement>("textarea:not([disabled]),input:not([disabled]),select:not([disabled]),button[data-primary]:not([disabled])");
    (first ?? ref.current?.querySelector<HTMLElement>("button[aria-label='Close']"))?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div ref={ref} className="on-crm w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg bg-[var(--on-surface)] p-5 space-y-3 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={FOCUS}><X className="w-4 h-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** "Copy link": puts the link on the clipboard; returns false when the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
