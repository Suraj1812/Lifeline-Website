/** Inline notice when an invoice was saved but its email did not go: the reason, plus Copy link and Done. */
import { Copy } from "lucide-react";
import { useInvoiceLinkActions } from "@/hooks/useInvoiceLinkActions";

interface Props {
  invoiceId: string;
  number: number;
  reason: string;
  onDone: () => void;
}

export default function InvoiceSentNotice({ invoiceId, number, reason, onDone }: Props) {
  const { busyKey, copyLink } = useInvoiceLinkActions();
  const why = reason.trim().replace(/\.+$/, "") || "the email service did not accept it";

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200"
    >
      <p className="min-w-0 flex-1">
        Invoice #{number} made. Email not sent: {why}.
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void copyLink({ id: invoiceId, number })}
          disabled={busyKey !== null}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-semibold text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] disabled:opacity-60"
        >
          <Copy className="w-4 h-4" /> {busyKey ? "Copying…" : "Copy link"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="px-3 py-1.5 rounded text-sm font-medium border border-amber-300 hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900/40"
        >
          Done
        </button>
      </div>
    </div>
  );
}
