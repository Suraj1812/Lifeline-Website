import { ReactNode } from "react";
import { X } from "lucide-react";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared modal shell for data-fix dialogs (styled like the ops DrillModal). */
export default function FixModal({ title, onClose, children, footer }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="bg-white dark:bg-dark-bgSecondary rounded-xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-dark-border shrink-0">
          <h3 className="font-semibold text-brand-text dark:text-dark-text">{title}</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-brand-text dark:hover:text-dark-text">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-auto px-5 py-4 space-y-4 text-sm">{children}</div>
        {footer && (
          <div className="px-5 py-3 border-t border-gray-200 dark:border-dark-border shrink-0 flex justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function fixBtn(variant: "primary" | "danger" | "ghost"): string {
  const base = "px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
  if (variant === "danger") return `${base} bg-red-600 hover:bg-red-700 text-white`;
  if (variant === "ghost") return `${base} text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bg`;
  return `${base} bg-brand-primary hover:opacity-90 text-white`;
}

export const inputCls =
  "w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-dark-border bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40";

export function centsMoney(currency: string, cents: number): string {
  const sym = currency === "inr" ? "₹" : "$";
  return `${sym}${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}
