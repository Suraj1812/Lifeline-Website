/**
 * Store order history (shown only when the person has paid store orders): date, items, total, where; the usual gap
 * between orders, the next due date and top products. Data starts Feb 2026 until the Ontraport import.
 */
import { forwardRef } from "react";
import type { StoreHistory } from "@/types/contactRecord";
import { fmtDay, money } from "./format";

interface Props {
  store: StoreHistory;
}

const StoreHistoryCard = forwardRef<HTMLElement, Props>(function StoreHistoryCard({ store }, ref) {
  return (
    <section ref={ref} tabIndex={-1} aria-labelledby="store-h" className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4 outline-none">
      <h2 id="store-h" className="text-sm font-semibold mb-2">Store · order history <span className="font-normal text-xs text-[var(--on-text-muted)]">· since Feb 2026</span></h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-[var(--on-text-muted)]">
              <th scope="col" className="py-1 pr-3 font-medium">Date</th>
              <th scope="col" className="py-1 pr-3 font-medium">Items</th>
              <th scope="col" className="py-1 pr-3 font-medium text-right">Total</th>
              <th scope="col" className="py-1 font-medium">Source</th>
            </tr>
          </thead>
          <tbody>
            {store.orders.map((o) => (
              <tr key={o.id} className="border-t border-[var(--on-border)]">
                <td className="py-1.5 pr-3 whitespace-nowrap">{fmtDay(o.at) || "—"}</td>
                <td className="py-1.5 pr-3">{o.items || "—"}</td>
                <td className="py-1.5 pr-3 text-right whitespace-nowrap">{money(o.totalCents)}</td>
                <td className="py-1.5 whitespace-nowrap">{o.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <div><dt className="text-xs text-[var(--on-text-muted)]">Orders</dt><dd>{store.orderCount} · {money(store.spendCents)}</dd></div>
        <div><dt className="text-xs text-[var(--on-text-muted)]">Usual gap</dt><dd>{store.usualGapDays ? `every ${store.usualGapDays} days` : "—"}</dd></div>
        <div><dt className="text-xs text-[var(--on-text-muted)]">Next due</dt><dd>{fmtDay(store.nextDueAt) || "—"}</dd></div>
        <div><dt className="text-xs text-[var(--on-text-muted)]">Top products</dt><dd>{store.topProducts.join(" · ") || "—"}</dd></div>
      </dl>
    </section>
  );
});

export default StoreHistoryCard;
