/** Ontraport-style INVOICES section — list, filter, open detail, launch builder. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Mail, Plus } from "lucide-react";
import OnSection from "@/components/admin/contacts/detail/purchases/OnSection";
import OnTable, { type OnColumn } from "@/components/admin/contacts/detail/purchases/OnTable";
import InvoiceDetailOverlay from "@/components/admin/contacts/detail/purchases/InvoiceDetailOverlay";
import { useToast } from "@/contexts/ToastContext";
import { useInvoiceLinkActions } from "@/hooks/useInvoiceLinkActions";
import { invoicesApi } from "@/services/invoicesApi";
import { formatDateRange } from "@/utils/payPage";
import type { Invoice, InvoiceStatus } from "@/types/invoice";
import type { Lead } from "@/types/lead";

interface Props {
  lead: Lead;
  canManage: boolean;
  refreshKey?: number;
  onOpenBuilder: () => void;
}

type DisplayFilter = "open" | "all" | "paid";

const fmt = (c: number) => `$${(c / 100).toFixed(2)}`;

const STATUS_LABEL: Record<InvoiceStatus, string> = {
  open: "Open",
  processing: "Bank transfer clearing",
  paid: "Paid",
  partially_paid: "Partially paid",
  void: "Void",
};

const STATUS_CLS: Record<InvoiceStatus, string> = {
  open: "bg-[var(--on-blue-soft)] text-[var(--on-blue)]",
  processing: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  paid: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  partially_paid: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  void: "bg-gray-100 text-[var(--on-text-muted)] dark:bg-white/5",
};

/** Open for payment: the pay link can be resent or copied. */
const isPayable = (inv: Invoice) => inv.status === "open" || inv.status === "partially_paid";

const linkBtn =
  "inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[var(--on-blue)] border border-[var(--on-border)] hover:bg-[var(--on-row-hover)] disabled:opacity-50";

function toMillis(value: Invoice["dateCreated"]): number {
  if (!value) return 0;
  if (typeof value === "string") return new Date(value).getTime() || 0;
  if (typeof value.toDate === "function") return value.toDate().getTime();
  return 0;
}

function formatDate(value: Invoice["dateCreated"]): string {
  const ms = toMillis(value);
  return ms ? new Date(ms).toLocaleDateString() : "—";
}

export default function InvoicesSection({ lead, canManage, refreshKey, onOpenBuilder }: Props) {
  const { error } = useToast();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [display, setDisplay] = useState<DisplayFilter>("open");
  const [openInvoiceId, setOpenInvoiceId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { items } = await invoicesApi.list(lead.id);
      setInvoices(items);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Could not load invoices.";
      error("Failed to load invoices", msg);
    } finally {
      setLoading(false);
    }
  }, [lead.id, error]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const { busyKey, copyLink, resendEmail } = useInvoiceLinkActions(load);

  const rows = useMemo(() => {
    if (display === "all") return invoices;
    if (display === "paid") return invoices.filter((inv) => inv.status === "paid");
    // "open" → open + partially paid + bank transfer still clearing (not settled yet)
    return invoices.filter((inv) => isPayable(inv) || inv.status === "processing");
  }, [invoices, display]);

  const columns: OnColumn<Invoice>[] = useMemo(
    () => [
      {
        key: "status",
        label: "STATUS",
        sortable: true,
        sortValue: (inv) => inv.status,
        render: (inv) => (
          <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_CLS[inv.status]}`}>
            {STATUS_LABEL[inv.status]}
          </span>
        ),
      },
      {
        key: "number",
        label: "INVOICE #",
        sortable: true,
        align: "right",
        sortValue: (inv) => inv.number,
        render: (inv) => `#${inv.number}`,
      },
      {
        key: "total",
        label: "TOTAL",
        sortable: true,
        align: "right",
        sortValue: (inv) => inv.totalCents,
        render: (inv) => fmt(inv.totalCents),
      },
      {
        key: "program",
        label: "PROGRAM",
        render: (inv) =>
          inv.program?.name ? (
            <div className="text-xs">
              <div>{inv.program.name}</div>
              {inv.program.startDate && (
                <div className="text-[var(--on-text-muted)]">{formatDateRange(inv.program.startDate, inv.program.endDate)}</div>
              )}
            </div>
          ) : (
            "—"
          ),
      },
      {
        key: "dateCreated",
        label: "DATE CREATED",
        sortable: true,
        align: "right",
        sortValue: (inv) => toMillis(inv.dateCreated),
        render: (inv) => formatDate(inv.dateCreated),
      },
      ...(canManage
        ? [
            {
              key: "link",
              label: "PAY LINK",
              render: (inv: Invoice) =>
                isPayable(inv) ? (
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => void resendEmail(inv)}
                      disabled={busyKey !== null}
                      className={linkBtn}
                      title="Email the pay link again"
                    >
                      <Mail className="w-3 h-3" /> {busyKey === `${inv.id}:email` ? "Sending…" : "Resend link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyLink(inv)}
                      disabled={busyKey !== null}
                      className={linkBtn}
                      title="Copy the pay link"
                    >
                      <Copy className="w-3 h-3" /> {busyKey === `${inv.id}:copy` ? "Copying…" : "Copy link"}
                    </button>
                  </div>
                ) : null,
            },
          ]
        : []),
    ],
    [canManage, busyKey, copyLink, resendEmail],
  );

  const headerRight = (
    <div className="flex items-center gap-2">
      <select
        value={display}
        onChange={(e) => setDisplay(e.target.value as DisplayFilter)}
        className="px-2 py-1 rounded border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)] text-xs"
      >
        <option value="open">Open Invoices</option>
        <option value="all">All</option>
        <option value="paid">Paid</option>
      </select>
      {canManage && (
        <>
          <button
            type="button"
            disabled
            className="text-xs text-[var(--on-text-muted)] opacity-50 cursor-not-allowed"
          >
            Actions ▾
          </button>
          <button
            type="button"
            onClick={onOpenBuilder}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)]"
          >
            <Plus className="w-3 h-3" /> New Invoice
          </button>
        </>
      )}
    </div>
  );

  return (
    <>
      <OnSection title="INVOICES" headerRight={headerRight}>
        <OnTable
          columns={columns}
          rows={rows}
          loading={loading}
          emptyText="There are no invoices to display"
          defaultSortKey="dateCreated"
          defaultSortDir="desc"
          onRowClick={(inv) => setOpenInvoiceId(inv.id)}
        />
      </OnSection>

      {openInvoiceId && (
        <InvoiceDetailOverlay
          invoiceId={openInvoiceId}
          onClose={() => setOpenInvoiceId(null)}
          onChanged={() => void load()}
        />
      )}
    </>
  );
}
