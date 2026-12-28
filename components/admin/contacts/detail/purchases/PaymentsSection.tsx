/** Ontraport-style "PAYMENTS" ledger section for a contact (reads lifeline_payments by leadId). */
import { useEffect, useMemo, useRef, useState } from "react";
import { collection, query, where, getDocs, limit as fbLimit } from "firebase/firestore";
import { ChevronDown } from "lucide-react";
import { db } from "@/services/firebase";
import { getRegionCollections } from "@/services/collectionNames";
import { getActiveRegion } from "@/services/api";
import { useToast } from "@/contexts/ToastContext";
import type { PaymentLedgerRow } from "@/services/paymentsCrmApi";
import type { Lead } from "@/types/lead";
import OnSection from "@/components/admin/contacts/detail/purchases/OnSection";
import OnTable, { type OnColumn } from "@/components/admin/contacts/detail/purchases/OnTable";
import PaymentDetailOverlay from "@/components/admin/contacts/detail/purchases/PaymentDetailOverlay";
import { DuplicateBadge, paymentStatusLabel } from "@/components/admin/contacts/detail/purchases/paymentLabels";

interface Props {
  lead: Lead;
  refreshKey?: number;
}

type DisplayFilter = "all" | "applied" | "declined";

/** createdAt (Firestore Timestamp | ISO | ms) → epoch ms for client-side sorting. */
function tsMs(v: unknown): number {
  if (!v) return 0;
  if (typeof v === "object" && typeof (v as { toDate?: unknown }).toDate === "function") {
    return (v as { toDate: () => Date }).toDate().getTime();
  }
  const d = new Date(v as string | number);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

function centsToUsd(c: unknown): string {
  return typeof c === "number" ? `$${(c / 100).toFixed(2)}` : "—";
}

const CHIP: Record<string, string> = {
  green: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  red: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  muted: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
};

function statusTone(status: string): string {
  switch (status) {
    case "applied":
      return CHIP.green;
    case "declined":
      return CHIP.red;
    case "refunded":
    case "partially_refunded":
      return CHIP.muted;
    case "link_sent":
      return CHIP.blue;
    default:
      return CHIP.amber;
  }
}

function StatusChip({ status }: { status: string }) {
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${statusTone(status)}`}>{paymentStatusLabel(status)}</span>;
}

export default function PaymentsSection({ lead, refreshKey }: Props) {
  const { error } = useToast();
  const [rows, setRows] = useState<PaymentLedgerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [display, setDisplay] = useState<DisplayFilter>("all");
  const [selected, setSelected] = useState<PaymentLedgerRow | null>(null);
  const [reload, setReload] = useState(0);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement | null>(null);

  const leadName = `${lead.firstName || ""} ${lead.lastName || ""}`.trim() || lead.email;

  useEffect(() => {
    if (!actionsOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) setActionsOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [actionsOpen]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        if (!db) {
          if (!cancelled) setRows([]);
          return;
        }
        const ref = collection(db, getRegionCollections(getActiveRegion()).payments);
        const snap = await getDocs(query(ref, where("leadId", "==", lead.id), fbLimit(100)));
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) })) as PaymentLedgerRow[];
        list.sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt));
        if (!cancelled) setRows(list);
      } catch (e: unknown) {
        console.error("Error loading payments:", e);
        if (!cancelled) {
          setRows([]);
          error("Failed to load payments", e instanceof Error ? e.message : undefined);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [lead.id, refreshKey, reload, error]);

  const filtered = useMemo(() => {
    if (display === "applied") return rows.filter((r) => r.status === "applied");
    if (display === "declined") return rows.filter((r) => r.status === "declined");
    return rows;
  }, [rows, display]);

  const columns: OnColumn<PaymentLedgerRow>[] = [
    { key: "contact", label: "CONTACT", render: (r) => r.customerEmail || leadName },
    { key: "number", label: "ID", sortable: true, sortValue: (r) => r.number ?? 0, render: (r) => r.number ?? "—" },
    {
      key: "amount",
      label: "ATTEMPTED AMOUNT",
      align: "right",
      sortable: true,
      sortValue: (r) => (typeof r.amountCents === "number" ? r.amountCents : 0),
      render: (r) => centsToUsd(r.amountCents),
    },
    { key: "type", label: "TYPE", render: (r) => r.type ?? "Payment" },
    {
      key: "status",
      label: "STATUS",
      render: (r) => (
        <span className="inline-flex flex-wrap items-center gap-1">
          <StatusChip status={r.status} />
          <DuplicateBadge payment={r} />
        </span>
      ),
    },
    { key: "method", label: "PAYMENT METHOD", render: (r) => (r.method === "card" ? "Card" : "Link") },
  ];

  const headerRight = (
    <>
      <div className="relative" ref={actionsRef}>
        <button
          type="button"
          onClick={() => setActionsOpen((o) => !o)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[var(--on-border)] text-sm text-[var(--on-text)] hover:bg-[var(--on-row-hover)]"
        >
          Actions <ChevronDown className="w-3.5 h-3.5" />
        </button>
        {actionsOpen && (
          <div className="absolute right-0 mt-1 z-10 min-w-[140px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-lg py-1">
            <button
              type="button"
              onClick={() => {
                setReload((k) => k + 1);
                setActionsOpen(false);
              }}
              className="block w-full text-left px-3 py-1.5 text-sm text-[var(--on-text)] hover:bg-[var(--on-row-hover)]"
            >
              Refresh
            </button>
          </div>
        )}
      </div>
      <select
        value={display}
        onChange={(e) => setDisplay(e.target.value as DisplayFilter)}
        className="px-2 py-1.5 rounded border border-[var(--on-border)] bg-[var(--on-surface)] text-sm text-[var(--on-text)]"
      >
        <option value="all">All</option>
        <option value="applied">Applied</option>
        <option value="declined">Declined</option>
      </select>
    </>
  );

  return (
    <>
      <OnSection title="PAYMENTS" headerRight={headerRight}>
        <OnTable
          columns={columns}
          rows={filtered}
          loading={loading}
          onRowClick={(r) => setSelected(r)}
          defaultSortKey="number"
          defaultSortDir="desc"
        />
      </OnSection>
      {selected && <PaymentDetailOverlay payment={selected} lead={lead} onClose={() => setSelected(null)} />}
    </>
  );
}
