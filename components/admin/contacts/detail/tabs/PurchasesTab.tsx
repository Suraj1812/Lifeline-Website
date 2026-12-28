/**
 * Purchases tab — faithful Ontraport clone: 7 stacked sections in Ontraport's order.
 * Presentational sections (Invoice Info, Last Card) get their data from this parent; the
 * list sections self-fetch and take a refreshKey. The Send-Invoice builder is opened from the
 * Invoices section (and from the record toolbar independently).
 */
import { useCallback, useEffect, useState } from "react";
import { collection, query, where, getDocs, limit as fbLimit } from "firebase/firestore";
import { db } from "@/services/firebase";
import { getRegionCollections } from "@/services/collectionNames";
import { getActiveRegion } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { paymentsCrmApi, type CardOnFile, type PaymentLedgerRow } from "@/services/paymentsCrmApi";
import { invoicesApi } from "@/services/invoicesApi";
import type { Invoice } from "@/types/invoice";
import type { Lead } from "@/types/lead";

import PurchaseHistorySection from "@/components/admin/contacts/detail/purchases/PurchaseHistorySection";
import InvoiceInfoSection from "@/components/admin/contacts/detail/purchases/InvoiceInfoSection";
import LastCardSection from "@/components/admin/contacts/detail/purchases/LastCardSection";
import InvoicesSection from "@/components/admin/contacts/detail/purchases/InvoicesSection";
import PaymentsSection from "@/components/admin/contacts/detail/purchases/PaymentsSection";
import SubscriptionsSection from "@/components/admin/contacts/detail/purchases/SubscriptionsSection";
import CardsOnFileSection from "@/components/admin/contacts/detail/purchases/CardsOnFileSection";
import SendInvoiceBuilder from "@/components/admin/contacts/detail/purchases/SendInvoiceBuilder";

function tsMs(v: unknown): number {
  if (!v) return 0;
  if (typeof v === "object" && typeof (v as { toDate?: unknown }).toDate === "function") return (v as { toDate: () => Date }).toDate().getTime();
  const d = new Date(v as string | number);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

export default function PurchasesTab({ lead }: { lead: Lead }) {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("payments.charge");

  const [refreshKey, setRefreshKey] = useState(0);
  const [cards, setCards] = useState<CardOnFile[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentLedgerRow[]>([]);
  const [builderOpen, setBuilderOpen] = useState(false);

  const bump = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      // Payments ledger (readable via client SDK) — powers Last Card + Invoice Info.
      try {
        const pref = collection(db, getRegionCollections(getActiveRegion()).payments);
        const psnap = await getDocs(query(pref, where("leadId", "==", lead.id), fbLimit(100)));
        const rows = psnap.docs.map((d) => ({ id: d.id, ...(d.data() as object) })) as PaymentLedgerRow[];
        rows.sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt));
        if (!cancelled) setPayments(rows);
      } catch {
        if (!cancelled) setPayments([]);
      }
      if (canManage) {
        try {
          const c = await paymentsCrmApi.cards(lead.id);
          if (!cancelled) setCards(c.cards || []);
        } catch {
          if (!cancelled) setCards([]);
        }
        try {
          const inv = await invoicesApi.list(lead.id);
          if (!cancelled) setInvoices(inv.items || []);
        } catch {
          if (!cancelled) setInvoices([]);
        }
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [lead.id, canManage, refreshKey]);

  const lastCardPayment = payments.find((p) => p.status === "applied" && p.cardLast4);
  const lastChargeCents = payments.find((p) => p.status === "applied" && p.method === "card")?.amountCents ?? undefined;

  return (
    <div>
      <PurchaseHistorySection lead={lead} refreshKey={refreshKey} />
      <InvoiceInfoSection lead={lead} invoices={invoices} lastChargeCents={lastChargeCents ?? undefined} />
      <LastCardSection lead={lead} cards={cards} lastPayment={lastCardPayment} />
      <InvoicesSection lead={lead} canManage={canManage} refreshKey={refreshKey} onOpenBuilder={() => setBuilderOpen(true)} />
      <PaymentsSection lead={lead} refreshKey={refreshKey} />
      <SubscriptionsSection lead={lead} refreshKey={refreshKey} />
      <CardsOnFileSection lead={lead} canManage={canManage} refreshKey={refreshKey} />

      {builderOpen && (
        <SendInvoiceBuilder
          lead={lead}
          onClose={() => setBuilderOpen(false)}
          onSubmitted={() => {
            setBuilderOpen(false);
            bump();
          }}
        />
      )}
    </div>
  );
}
