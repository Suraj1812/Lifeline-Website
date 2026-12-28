import type { OpsStatus, ProgramSlug } from "@/types/opsStatus";
import type { Drill } from "./drill";

interface Props {
  data: OpsStatus;
  onDrill: (d: Drill) => void;
}

const TARGETS: { key: "dyh" | "tyh" | "syh" | "res"; label: string }[] = [
  { key: "dyh", label: "KYH → Detox (DYH)" },
  { key: "tyh", label: "KYH → Transform (TYH)" },
  { key: "syh", label: "KYH → Sustain (SYH)" },
  { key: "res", label: "KYH → Residential" },
];

export default function ConversionsRow({ data, onDrill }: Props) {
  const { bookers, converted, conversionRate } = data.kpis;
  const max = Math.max(1, ...TARGETS.map((t) => data.conversions[t.key]));
  return (
    <div className="border border-gray-200 dark:border-dark-border rounded-xl bg-white dark:bg-dark-bgSecondary p-4 space-y-3">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-brand-text dark:text-dark-text">KYH → Program Conversions</h3>
        <span className="text-xs text-gray-400 dark:text-gray-500">{converted}/{bookers} KYH people converted · {conversionRate}%</span>
      </div>
      <div className="space-y-2">
        {TARGETS.map((t) => {
          const n = data.conversions[t.key];
          const pct = Math.round((n / max) * 100);
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onDrill({ title: t.label, predicate: (e) => e.isConversion && e.program === (t.key as ProgramSlug) })}
              className="w-full flex items-center gap-3 text-left group"
            >
              <span className="w-44 shrink-0 text-xs text-gray-500 dark:text-gray-400 group-hover:text-brand-text dark:group-hover:text-dark-text">{t.label}</span>
              <span className="flex-1 h-3 rounded-full bg-gray-100 dark:bg-dark-bg/60 overflow-hidden">
                <span className="block h-full rounded-full bg-brand-primary/80 group-hover:bg-brand-primary transition-all" style={{ width: `${pct}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right text-sm font-medium text-brand-text dark:text-dark-text tabular-nums">{n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
