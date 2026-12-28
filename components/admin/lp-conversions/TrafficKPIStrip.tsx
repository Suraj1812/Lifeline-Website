/**
 * TrafficKPIStrip — top-of-funnel metrics for /admin/lp-conversions.
 *
 * 6 cards: Sessions · Unique Visitors · Form Starts · Form Submits · Conv % · Bounce %
 * Bounce % delta is INVERTED (lower is better). All deltas vs previous period.
 */
import {
  ArrowDown, ArrowRight, ArrowUp, Users, UserCheck, MousePointer, ClipboardCheck, Percent, TrendingDown,
} from "lucide-react";
import type { TrafficKPI } from "@/types/lpTraffic";

interface Props {
  data: TrafficKPI | null;
  loading: boolean;
}

interface CardSpec {
  key: string;
  label: string;
  icon: typeof Users;
  value: string;
  delta: number | null;
  deltaUnit: "pct" | "pp";
  goalDirection: "higher" | "lower";
}

function DeltaPill({ pct, unit, goalDirection }: { pct: number | null; unit: "pct" | "pp"; goalDirection: "higher" | "lower" }) {
  if (pct === null) return <span className="text-[11px] text-gray-400 dark:text-gray-500">no prior</span>;
  const Icon = pct === 0 ? ArrowRight : pct > 0 ? ArrowUp : ArrowDown;
  const isGood = pct === 0 ? null : goalDirection === "higher" ? pct > 0 : pct < 0;
  const tone =
    isGood === null
      ? "text-gray-500 bg-gray-100 dark:text-gray-400 dark:bg-gray-800"
      : isGood
        ? "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-900/30"
        : "text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-900/30";
  return (
    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-medium ${tone}`}>
      <Icon className="w-3 h-3" />
      {Math.abs(pct)}{unit === "pct" ? "%" : "pp"}
    </span>
  );
}

function Card({ label, icon: Icon, value, delta, deltaUnit, goalDirection, loading }: CardSpec & { loading: boolean }) {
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
          <DeltaPill pct={delta} unit={deltaUnit} goalDirection={goalDirection} />
        )}
      </div>
    </div>
  );
}

export default function TrafficKPIStrip({ data, loading }: Props) {
  const k = data;
  const fmtPct = (n: number) => `${n.toFixed(1)}%`;
  const cards: CardSpec[] = [
    { key: "sessions", label: "Sessions", icon: Users, value: k ? k.sessions.toString() : "0", delta: k?.deltas.sessionsPct ?? null, deltaUnit: "pct", goalDirection: "higher" },
    { key: "unique", label: "Unique visitors", icon: UserCheck, value: k ? k.uniqueVisitors.toString() : "0", delta: k?.deltas.uniqueVisitorsPct ?? null, deltaUnit: "pct", goalDirection: "higher" },
    { key: "formStarts", label: "Form starts", icon: MousePointer, value: k ? k.formStarts.toString() : "0", delta: k?.deltas.formStartsPct ?? null, deltaUnit: "pct", goalDirection: "higher" },
    { key: "formSubmits", label: "Form fills", icon: ClipboardCheck, value: k ? k.formSubmits.toString() : "0", delta: k?.deltas.formSubmitsPct ?? null, deltaUnit: "pct", goalDirection: "higher" },
    { key: "conv", label: "Conversion %", icon: Percent, value: k ? fmtPct(k.conversionPct) : "0%", delta: k?.deltas.conversionPp ?? null, deltaUnit: "pp", goalDirection: "higher" },
    { key: "bounce", label: "Bounce %", icon: TrendingDown, value: k ? fmtPct(k.bouncePct) : "0%", delta: k?.deltas.bouncePp ?? null, deltaUnit: "pp", goalDirection: "lower" },
  ];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {cards.map((c) => (
          <Card key={c.key} {...c} loading={loading} />
        ))}
      </div>
      <p className="text-[10px] text-gray-400 dark:text-gray-500">
        Sessions = 30-min engagement windows · Unique = distinct cross-session visitors (LLT). Bounce delta is inverted: ↓ is good.
      </p>
    </div>
  );
}
