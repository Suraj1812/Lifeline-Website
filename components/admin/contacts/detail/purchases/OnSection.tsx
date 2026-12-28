/** Ontraport-style collapsible section card (title + caret + optional right-side controls). */
import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

export default function OnSection({
  title,
  defaultOpen = true,
  headerRight,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  headerRight?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-[var(--on-surface)] border border-[var(--on-border)] rounded mb-4">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--on-border)]">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 font-semibold text-sm text-[var(--on-text)] tracking-wide"
        >
          {open ? <ChevronDown className="w-4 h-4 text-[var(--on-text-muted)]" /> : <ChevronRight className="w-4 h-4 text-[var(--on-text-muted)]" />}
          {title}
        </button>
        {headerRight && (
          <div className="flex items-center gap-2 text-[var(--on-text-muted)]">{headerRight}</div>
        )}
      </div>
      {open && <div className="p-4">{children}</div>}
    </div>
  );
}
