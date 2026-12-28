/**
 * CardsOnFileSection — Ontraport "Credit cards on file" table for a CRM contact.
 * Lists the contact's vaulted cards; opens CardModal to view/edit/remove or add a new card.
 */
import { useCallback, useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import type { Lead } from "@/types/lead";
import { useToast } from "@/contexts/ToastContext";
import { paymentsCrmApi, type CardOnFile } from "@/services/paymentsCrmApi";
import OnSection from "@/components/admin/contacts/detail/purchases/OnSection";
import OnTable, { type OnColumn } from "@/components/admin/contacts/detail/purchases/OnTable";
import CardModal from "@/components/admin/contacts/detail/purchases/CardModal";

interface Props {
  lead: Lead;
  canManage: boolean;
  refreshKey?: number;
}

export default function CardsOnFileSection({ lead, canManage, refreshKey }: Props) {
  const { error } = useToast();
  const [cards, setCards] = useState<CardOnFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<null | { mode: "new" | "view"; card?: CardOnFile }>(null);
  const [localRefresh, setLocalRefresh] = useState(0);

  const contactName = `${lead.firstName || ""} ${lead.lastName || ""}`.trim() || lead.email || "—";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await paymentsCrmApi.cards(lead.id);
      setCards(r.cards || []);
    } catch (e: unknown) {
      error("Couldn't load cards", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }, [lead.id, error]);

  useEffect(() => {
    void load();
  }, [load, refreshKey, localRefresh]);

  const columns: OnColumn<CardOnFile>[] = [
    {
      key: "contact",
      label: "CONTACT",
      render: () => (
        <div>
          <div className="text-[var(--on-text)]">{contactName}</div>
          {lead.email && <div className="text-xs text-[var(--on-text-muted)]">{lead.email}</div>}
        </div>
      ),
    },
    {
      key: "last4",
      label: "CARD NUMBER (LAST 4)",
      render: (row) => `••${row.last4}`,
    },
    {
      key: "expMonth",
      label: "CARD EXPIRATION MONTH",
      sortable: true,
      sortValue: (row) => row.expMonth,
      render: (row) => row.expMonth,
    },
    {
      key: "expYear",
      label: "CARD EXPIRATION YEAR",
      sortable: true,
      sortValue: (row) => row.expYear,
      render: (row) => row.expYear,
    },
  ];

  return (
    <>
      <OnSection
        title="CREDIT CARDS ON FILE"
        headerRight={
          canManage ? (
            <button
              type="button"
              onClick={() => setModal({ mode: "new" })}
              className="inline-flex items-center gap-1 text-sm font-medium text-[var(--on-blue)] hover:text-[var(--on-blue-strong)]"
            >
              <CreditCard className="w-4 h-4" /> + New Credit Card
            </button>
          ) : undefined
        }
      >
        <OnTable
          columns={columns}
          rows={cards}
          loading={loading}
          onRowClick={(row) => setModal({ mode: "view", card: row })}
          emptyText="There are no items to display"
        />
      </OnSection>

      {modal && (
        <CardModal
          mode={modal.mode}
          leadId={lead.id}
          card={modal.card}
          onClose={() => setModal(null)}
          onChanged={() => setLocalRefresh((n) => n + 1)}
        />
      )}
    </>
  );
}
