/** "SUBSCRIPTIONS AND PAYMENT PLANS" section for a contact (reads /payments/crm/subscriptions). */
import { useEffect, useState } from "react";
import { paymentsCrmApi, type SubscriptionRow } from "@/services/paymentsCrmApi";
import { useToast } from "@/contexts/ToastContext";
import type { Lead } from "@/types/lead";
import OnSection from "@/components/admin/contacts/detail/purchases/OnSection";
import OnTable, { type OnColumn } from "@/components/admin/contacts/detail/purchases/OnTable";

interface Props {
  lead: Lead;
  refreshKey?: number;
}

function centsToUsd(c: unknown): string {
  return typeof c === "number" ? `$${(c / 100).toFixed(2)}` : "—";
}

function formatDate(value: unknown): string {
  if (!value) return "—";
  const d = new Date(value as string | number);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
}

const CHIP: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  trialing: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  past_due: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  canceled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

function StatusChip({ status }: { status: string }) {
  const tone = CHIP[status] || "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400";
  const label = status.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${tone}`}>{label}</span>;
}

export default function SubscriptionsSection({ lead, refreshKey }: Props) {
  const { error } = useToast();
  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const leadName = `${lead.firstName || ""} ${lead.lastName || ""}`.trim() || lead.email;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const { items } = await paymentsCrmApi.subscriptions(lead.id);
        if (!cancelled) setRows(items || []);
      } catch (e: unknown) {
        console.error("Error loading subscriptions:", e);
        if (!cancelled) {
          setRows([]);
          error("Failed to load subscriptions", e instanceof Error ? e.message : undefined);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [lead.id, refreshKey, error]);

  const columns: OnColumn<SubscriptionRow>[] = [
    { key: "name", label: "NAME", sortable: true, sortValue: (r) => r.name, render: (r) => r.name },
    { key: "contact", label: "CONTACT", render: (r) => r.contactEmail || leadName },
    { key: "status", label: "STATUS", render: (r) => <StatusChip status={r.status} /> },
    {
      key: "nextAmount",
      label: "NEXT CHARGE AMOUNT",
      align: "right",
      render: (r) => centsToUsd(r.nextChargeAmountCents),
    },
    { key: "lastModified", label: "DATE LAST MODIFIED", render: (r) => formatDate(r.dateLastModified) },
    { key: "nextDate", label: "NEXT CHARGE DATE", render: (r) => formatDate(r.nextChargeDate) },
  ];

  return (
    <OnSection title="SUBSCRIPTIONS AND PAYMENT PLANS">
      <OnTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyText="There are no items to display"
        defaultSortKey="name"
        defaultSortDir="asc"
      />
    </OnSection>
  );
}
