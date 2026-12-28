/**
 * KPIStrip — the 5-card row at the top of /admin/lp-conversions.
 *
 * Form Fills · Calls Done · Notes Added · Programs Enrolled · Revenue
 * Each card shows the absolute number + previous-period delta.
 */
import { ArrowDown, ArrowRight, ArrowUp, FileText, PhoneCall, ShoppingBag, TrendingUp, UserPlus } from "lucide-react";
import type { KPIData } from "@/types/lpConversions";

interface Props {
  data: KPIData | null;
  loading: boolean;
}

interface CardSpec {
  key: keyof KPIData["deltas"] | "form" | "revenueCard";
  label: string;
  icon: typeof PhoneCall;
  value: string;
  deltaPct: number | null;
}

function formatRevenue(items: Array<{ currency: string; amount: number }>): string {
  if (items.length === 0) return "$0";
  // Sort by amount desc, show top one prominently, rest in title.
  const sorted = [...items].sort((a, b) => b.amount - a.amount);
  const top = sorted[0];
  const sym = top.currency === "USD" ? "$" : top.currency === "INR" ? "₹" : "";
  const num = top.amount >= 1000
    ? `${(top.amount / 1000).toFixed(top.amount >= 10000 ? 0 : 1)}K`
    : top.amount.toFixed(0);
  const primary = `${sym}${num}${sym ? "" : ` ${top.currency}`}`;
  if (sorted.length === 1) return primary;
  return `${primary} +${sorted.length - 1}`;
}

function DeltaPill({ pct }: { pct: number | null }) {
  if (pct === null) return <span className="text-[11px] text-gray-400 dark:text-gray-500">no prior</span>;
  const Icon = pct === 0 ? ArrowRight : pct > 0 ? ArrowUp : ArrowDown;
  const tone =
    pct === 0
      ? "text-gray-500 bg-gray-100 dark:text-gray-400 dark:bg-gray-800"
      : pct > 0
        ? "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-900/30"
        : "text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-900/30";
  return (
    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-medium ${tone}`}>
      <Icon className="w-3 h-3" />
      {Math.abs(pct)}%
    </span>
  );
}

function Card({ label, icon: Icon, value, deltaPct, loading }: CardSpec & { loading: boolean }) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-4 sm:p-5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {label}
        </span>
        <Icon className="w-4 h-4 text-gray-400 dark:text-gray-500" />
      </div>
      {loading ? (
        <div className="h-8 w-20 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
      ) : (
        <div className="text-2xl sm:text-3xl font-semibold text-gray-900 dark:text-white tabular-nums">{value}</div>
      )}
      <div className="mt-2">
        {loading ? (
          <div className="h-4 w-12 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
        ) : (
          <DeltaPill pct={deltaPct} />
        )}
      </div>
    </div>
  );
}

export default function KPIStrip({ data, loading }: Props) {
  const k = data;
  const cards: CardSpec[] = [
    { key: "form", label: "Form Fills", icon: UserPlus, value: k ? k.formFills.toString() : "0", deltaPct: k?.deltas.formFillsPct ?? null },
    { key: "callsDonePct", label: "Calls Done", icon: PhoneCall, value: k ? k.callsDone.toString() : "0", deltaPct: k?.deltas.callsDonePct ?? null },
    { key: "notesAddedPct", label: "Notes Added", icon: FileText, value: k ? k.notesAdded.toString() : "0", deltaPct: k?.deltas.notesAddedPct ?? null },
    { key: "enrolledPct", label: "Programs Enrolled", icon: ShoppingBag, value: k ? k.enrolled.toString() : "0", deltaPct: k?.deltas.enrolledPct ?? null },
    { key: "revenueCard", label: "Revenue", icon: TrendingUp, value: k ? formatRevenue(k.revenue) : "$0", deltaPct: k?.deltas.revenuePct ?? null },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
      {cards.map((c) => (
        <Card key={String(c.key)} {...c} loading={loading} />
      ))}
    </div>
  );
}
