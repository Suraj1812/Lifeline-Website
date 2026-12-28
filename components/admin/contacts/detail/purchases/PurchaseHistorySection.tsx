/** "PURCHASE HISTORY" — unions orders + program enrollments + paid invoices into one table. */
import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { collection, query, where, getDocs, limit as fbLimit } from "firebase/firestore";
import { db } from "@/services/firebase";
import { getRegionCollections } from "@/services/collectionNames";
import { getActiveRegion } from "@/services/api";
import { firestoreEnrollmentsApi } from "@/services/firestoreEnrollments";
import { invoicesApi } from "@/services/invoicesApi";
import { useToast } from "@/contexts/ToastContext";
import type { Lead } from "@/types/lead";
import type { ProgramEnrollment } from "@/types/programEnrollment";
import OnSection from "@/components/admin/contacts/detail/purchases/OnSection";
import OnTable, { type OnColumn } from "@/components/admin/contacts/detail/purchases/OnTable";
import PurchaseDetailOverlay from "@/components/admin/contacts/detail/purchases/PurchaseDetailOverlay";

/** Normalized purchase row carried through to the detail overlay. */
export interface PurchaseRow {
  id: string;
  name: string;
  contact: string;
  priceCents?: number;
  quantity: number;
  couponCode?: string;
  totalCents?: number;
  date?: unknown;
  status: string;
  isPaid: boolean;
  source: "order" | "enrollment" | "invoice" | "booking";
  orderNumber?: string;
  partner?: string;
  description?: string;
  couponName?: string;
  discountCents?: number;
  owner?: string;
  dateModified?: unknown;
  invoice?: string;
  stripeTxnId?: string;
}

/** A transaction is "successful" only if genuinely paid and not later cancelled/refunded/failed. */
const UNSUCCESSFUL = new Set(["cancelled", "canceled", "refunded", "failed", "voided", "chargeback"]);

interface Props {
  lead: Lead;
  refreshKey?: number;
}

function tsMs(v: unknown): number {
  if (!v) return 0;
  if (typeof v === "object" && typeof (v as { toDate?: unknown }).toDate === "function") {
    return (v as { toDate: () => Date }).toDate().getTime();
  }
  const d = new Date(v as string | number);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

function formatDate(value: unknown): string {
  if (!value) return "—";
  const raw =
    value && typeof (value as { toDate?: unknown }).toDate === "function"
      ? (value as { toDate: () => Date }).toDate()
      : value;
  const d = new Date(raw as string | number | Date);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
}

function centsToUsd(c: unknown): string {
  return typeof c === "number" ? `$${(c / 100).toFixed(2)}` : "—";
}

function dollarsToCents(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : Number(v);
  return isNaN(n) ? undefined : Math.round(n * 100);
}

export default function PurchaseHistorySection({ lead, refreshKey }: Props) {
  const { error } = useToast();
  const [rows, setRows] = useState<PurchaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PurchaseRow | null>(null);

  const leadName = `${lead.firstName || ""} ${lead.lastName || ""}`.trim() || lead.email;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const out: PurchaseRow[] = [];

        // Orders (by email) — dollar amounts.
        if (db && lead.email) {
          const ref = collection(db, getRegionCollections(getActiveRegion()).orders);
          const snap = await getDocs(query(ref, where("customerEmail", "==", lead.email), fbLimit(50)));
          for (const d of snap.docs) {
            const o = d.data() as Record<string, unknown>;
            const items = Array.isArray(o.items) ? (o.items as Record<string, unknown>[]) : [];
            const firstName = (items[0]?.name as string) || "Order";
            const qty = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0) || 1;
            const totalCents = dollarsToCents(o.total ?? o.amountTotal ?? o.amount);
            const status = String(o.paymentStatus || o.status || "—");
            const isPaid = status.toLowerCase() === "paid";
            out.push({
              id: `order_${d.id}`,
              name: firstName,
              contact: leadName,
              priceCents: totalCents,
              quantity: qty,
              couponCode: (o.couponCode as string) || (o.coupon as string) || undefined,
              totalCents,
              date: o.createdAt,
              status,
              isPaid,
              source: "order",
              orderNumber: String(o.orderNumber || d.id),
              description: items.map((it) => it.name).filter(Boolean).join(", ") || undefined,
              owner: lead.assignedToName,
              stripeTxnId:
                (o.stripePaymentIntentId as string) ||
                (o.paymentIntentId as string) ||
                (o.stripeSessionId as string) ||
                undefined,
            });
          }
        }

        // Program enrollments (by id, email, phone — deduped) — dollar amounts.
        const enrById = new Map<string, ProgramEnrollment>();
        if (lead.enrollmentId) {
          const e = await firestoreEnrollmentsApi.get(lead.enrollmentId);
          if (e) enrById.set(e.id, e);
        }
        if (lead.email) {
          for (const e of await firestoreEnrollmentsApi.getByEmail(lead.email)) enrById.set(e.id, e);
        }
        if (lead.phone) {
          for (const e of await firestoreEnrollmentsApi.getByPhone(lead.phone)) enrById.set(e.id, e);
        }
        for (const e of enrById.values()) {
          const ext = e as ProgramEnrollment & { programName?: string; programTitle?: string };
          const name = ext.programName || ext.programTitle || e.programSlug || "Program Deposit";
          // enrollment.amountPaid is ALREADY in the smallest unit (cents/paise) — don't re-multiply.
          const totalCents = typeof e.amountPaid === "number" ? e.amountPaid : undefined;
          const enrStatus = (e.status || "").toLowerCase();
          out.push({
            id: `enroll_${e.id}`,
            name,
            contact: leadName,
            priceCents: totalCents,
            quantity: 1,
            couponCode: e.couponCode,
            totalCents,
            date: e.enrolledAt || e.createdAt,
            status: e.status || "active",
            // Paid only if money actually changed hands AND it wasn't later cancelled/refunded.
            isPaid: (e.amountPaid || 0) > 0 && !UNSUCCESSFUL.has(enrStatus),
            source: "enrollment",
            orderNumber: e.stripeSessionId || e.razorpayOrderId || e.id,
            partner: lead.assignedToName,
            owner: lead.assignedToName,
            dateModified: e.updatedAt,
            stripeTxnId: e.stripePaymentIntentId || e.stripeSessionId || e.razorpayPaymentId || undefined,
          });
        }

        // Paid invoices — already in cents.
        try {
          const { items } = await invoicesApi.list(lead.id);
          for (const inv of items) {
            if (inv.status !== "paid") continue;
            const name = inv.items?.[0]?.name || `Invoice #${inv.number}`;
            out.push({
              id: `invoice_${inv.id}`,
              name,
              contact: inv.customerEmail || leadName,
              priceCents: inv.totalCents,
              quantity: inv.items?.reduce((sum, it) => sum + (it.quantity || 0), 0) || 1,
              couponCode: inv.couponCode,
              totalCents: inv.totalCents,
              date: inv.dateCreated,
              status: "Paid",
              isPaid: true,
              source: "invoice",
              orderNumber: `#${inv.number}`,
              description: inv.items?.map((it) => it.name).filter(Boolean).join(", ") || undefined,
              discountCents: inv.discountCents,
              dateModified: inv.updatedAt,
              invoice: `#${inv.number}`,
              stripeTxnId: inv.paymentIntentId || inv.checkoutSessionId || undefined,
            });
          }
        } catch (invErr: unknown) {
          console.warn("Invoices unavailable for purchase history:", invErr);
        }

        // Paid bookings (KYH / CP sessions, deposits) — amounts already in cents.
        // Bookings are a SHARED collection (not in getRegionCollections); route by region only.
        if (db && lead.id) {
          const region = getActiveRegion();
          const bookingsCol = region === "india" ? "india_lifeline_bookings" : "lifeline_bookings";
          try {
            const bref = collection(db, bookingsCol);
            const bsnap = await getDocs(query(bref, where("leadId", "==", lead.id), fbLimit(50)));
            for (const d of bsnap.docs) {
              const b = d.data() as Record<string, unknown>;
              const paidCents =
                typeof b.amountPaid === "number"
                  ? b.amountPaid
                  : typeof b.finalPriceInCents === "number"
                  ? b.finalPriceInCents
                  : undefined;
              const bStatus = String(b.status || "").toLowerCase();
              const payStatus = String(b.paymentStatus || "").toLowerCase();
              const isPaid =
                (b.paymentConfirmed === true || payStatus === "paid") &&
                (paidCents || 0) > 0 &&
                !UNSUCCESSFUL.has(bStatus) &&
                !UNSUCCESSFUL.has(payStatus);
              const slug = String(b.programSlug || "").toLowerCase();
              const name =
                slug === "kyh"
                  ? "Know Your Health (CP Session)"
                  : slug
                  ? `${slug.toUpperCase()} Session`
                  : "CP Session";
              out.push({
                id: `booking_${d.id}`,
                name,
                contact: leadName,
                priceCents: paidCents,
                quantity: 1,
                couponCode: (b.couponCode as string) || undefined,
                totalCents: paidCents,
                date: b.startTime || b.createdAt,
                status: String(b.status || "confirmed"),
                isPaid,
                source: "booking",
                orderNumber: (b.stripeSessionId as string) || d.id,
                discountCents: typeof b.discountInCents === "number" ? (b.discountInCents as number) : undefined,
                partner: lead.assignedToName,
                owner: lead.assignedToName,
                dateModified: b.updatedAt,
                stripeTxnId: (b.stripePaymentIntentId as string) || (b.stripeSessionId as string) || undefined,
              });
            }
          } catch (bookErr: unknown) {
            console.warn("Bookings unavailable for purchase history:", bookErr);
          }
        }

        // Only successful transactions — hide pending / cancelled / refunded / unpaid ($0) rows.
        const successful = out.filter((r) => r.isPaid);
        successful.sort((a, b) => tsMs(b.date) - tsMs(a.date));
        if (!cancelled) setRows(successful);
      } catch (e: unknown) {
        console.error("Error loading purchase history:", e);
        if (!cancelled) {
          setRows([]);
          error("Failed to load purchase history", e instanceof Error ? e.message : undefined);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [lead.id, lead.email, lead.phone, lead.enrollmentId, lead.assignedToName, leadName, refreshKey, error]);

  const columns: OnColumn<PurchaseRow>[] = [
    { key: "name", label: "NAME", sortable: true, sortValue: (r) => r.name, render: (r) => r.name },
    { key: "contact", label: "CONTACT", render: (r) => r.contact },
    { key: "price", label: "PRICE", align: "right", render: (r) => centsToUsd(r.priceCents) },
    { key: "quantity", label: "QUANTITY", align: "right", render: (r) => r.quantity },
    { key: "coupon", label: "COUPON", render: (r) => r.couponCode || "—" },
    { key: "total", label: "TOTAL PURCHASE", align: "right", render: (r) => centsToUsd(r.totalCents) },
    { key: "date", label: "DATE", sortable: true, sortValue: (r) => tsMs(r.date), render: (r) => formatDate(r.date) },
    {
      key: "status",
      label: "STATUS",
      render: () => (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
          <CheckCircle2 size={13} /> Success
        </span>
      ),
    },
  ];

  return (
    <>
      <OnSection title="PURCHASE HISTORY">
        <OnTable
          columns={columns}
          rows={rows}
          loading={loading}
          onRowClick={(r) => setSelected(r)}
          defaultSortKey="date"
          defaultSortDir="desc"
        />
      </OnSection>
      {selected && <PurchaseDetailOverlay purchase={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
