import { useState } from "react";
import type { ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

interface Props {
  title: string;
  defaultOpen?: boolean;
  columns?: 1 | 2 | 3;
  children: ReactNode;
}

const COLUMN_CLASSES: Record<1 | 2 | 3, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
};

/** Ontraport-style collapsible section card for the contact Detail view. */
export default function CollapsibleSection({
  title,
  defaultOpen,
  columns = 3,
  children,
}: Props) {
  const [open, setOpen] = useState<boolean>(defaultOpen ?? true);

  return (
    <div className="bg-[var(--on-surface)] border border-[var(--on-border)] rounded mb-4">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex justify-between items-center px-4 py-3"
      >
        <span className="font-semibold text-sm tracking-wide text-[var(--on-text)]">
          {title}
        </span>
        {open ? (
          <ChevronDown className="w-4 h-4 text-[var(--on-text-muted)]" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[var(--on-text-muted)]" />
        )}
      </button>

      {open && (
        <div
          className={`grid grid-cols-1 ${COLUMN_CLASSES[columns]} gap-x-8 gap-y-3 px-4 pb-4`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
