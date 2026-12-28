import type { OpsStatus, ProgramSlug, PaymentType } from "@/types/opsStatus";
import type { Drill } from "./drill";
import { money } from "./opsFormat";

interface Props {
  data: OpsStatus;
  onDrill: (d: Drill) => void;
}

const PROGRAM_LABEL: Record<ProgramSlug, string> = {
  kyh: "Know Your Health (KYH)",
  dyh: "Detox (DYH)",
  tyh: "Transform (TYH)",
  syh: "Sustain (SYH)",
  res: "Residential",
};
const PROGRAMS: ProgramSlug[] = ["kyh", "dyh", "tyh", "syh", "res"];

export default function ProgramTotalsRow({ data, onDrill }: Props) {
  const { currency } = data;
  return (
    <div className="space-y-4">
      {/* Program cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {PROGRAMS.map((p) => {
          const t = data.programTotals[p];
          const isRes = p === "res";
          return (
            <button
              key={p}
              type="button"
              onClick={() => onDrill({ title: `${PROGRAM_LABEL[p]} — Enrollments`, predicate: (e) => e.program === p })}
              className={`text-left border rounded-xl p-5 transition ${isRes
                ? "border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10 hover:border-amber-400"
                : "border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary hover:border-brand-primary/60"}`}
            >
              <div className={`text-xs font-semibold uppercase tracking-wide ${isRes ? "text-amber-600 dark:text-amber-400" : "text-gray-500 dark:text-gray-400"}`}>{PROGRAM_LABEL[p]}</div>
              <div className="text-2xl font-bold text-brand-text dark:text-dark-text mt-1">{t.count.toLocaleString()}</div>
              <div className={`text-sm font-medium ${isRes ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>{money(currency, t.revenue)}</div>
              {isRes && <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">separate from digital</div>}
            </button>
          );
        })}
      </div>

      {/* Payment transparency (all programs) */}
      <div className="grid grid-cols-3 gap-4">
        {(["online", "cash", "free"] as PaymentType[]).map((k) => {
          const b = data.paymentBreakdown[k];
          const label = k === "online" ? "Online (Stripe)" : k === "cash" ? "Cash / CP-logged" : "Free / $0";
          return (
            <button
              key={k}
              type="button"
              onClick={() => onDrill({ title: `${label} — Enrollments`, predicate: (e) => e.paymentType === k })}
              className="border border-gray-200 dark:border-dark-border rounded-xl p-4 bg-white dark:bg-dark-bgSecondary text-center hover:border-brand-primary/60 transition"
            >
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</div>
              <div className="text-lg font-bold text-brand-text dark:text-dark-text mt-1">{money(currency, b.revenue)}</div>
              <div className="text-xs text-gray-400 dark:text-gray-500">{b.count} enrollment{b.count === 1 ? "" : "s"}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
