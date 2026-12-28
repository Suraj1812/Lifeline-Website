import type { ReactNode } from "react";
import { GraduationCap, TrendingUp, DollarSign, Home, Users } from "lucide-react";
import type { OpsStatus } from "@/types/opsStatus";
import type { Drill } from "./drill";
import { money } from "./opsFormat";

interface Props {
  data: OpsStatus;
  onDrill: (d: Drill) => void;
}

function Tile({ icon, label, value, sub, onClick }: { icon: ReactNode; label: string; value: string; sub?: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="text-left border border-gray-200 dark:border-dark-border rounded-xl p-5 bg-white dark:bg-dark-bgSecondary enabled:hover:border-brand-primary/60 enabled:hover:shadow-sm transition disabled:cursor-default"
    >
      <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 mb-2">
        {icon}
        <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <div className="text-2xl font-bold text-brand-text dark:text-dark-text">{value}</div>
      {sub && <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">{sub}</div>}
    </button>
  );
}

export default function OpsKpiRow({ data, onDrill }: Props) {
  const k = data.kpis;
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
      <Tile icon={<GraduationCap className="w-4 h-4" />} label="Digital Enrollments" value={k.digitalEnrollments.toLocaleString()} sub="KYH · DYH · TYH · SYH"
        onClick={() => onDrill({ title: "Digital Enrollments", predicate: (e) => e.program !== "res" })} />
      <Tile icon={<DollarSign className="w-4 h-4" />} label="Digital Revenue" value={money(data.currency, k.digitalRevenue)}
        onClick={() => onDrill({ title: "Digital Revenue — Enrollments", predicate: (e) => e.program !== "res" })} />
      <Tile icon={<Home className="w-4 h-4" />} label="Residential Revenue" value={money(data.currency, k.residentialRevenue)} sub={`${k.residentialCount} enrollment${k.residentialCount === 1 ? "" : "s"}`}
        onClick={() => onDrill({ title: "Residential — Enrollments", predicate: (e) => e.program === "res" })} />
      <Tile icon={<TrendingUp className="w-4 h-4" />} label="KYH → Program" value={`${k.conversionRate}%`} sub={`${k.converted}/${k.bookers} KYH people`}
        onClick={() => onDrill({ title: "KYH → Program Conversions", predicate: (e) => e.isConversion })} />
      <Tile icon={<Users className="w-4 h-4" />} label="Total Enrollments" value={k.totalEnrollments.toLocaleString()} sub="incl. residential"
        onClick={() => onDrill({ title: "All Enrollments", predicate: () => true })} />
    </div>
  );
}
