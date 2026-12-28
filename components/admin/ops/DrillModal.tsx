import { X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { OpsStatus, EnrollmentDrillRow } from "@/types/opsStatus";
import type { Drill } from "./drill";
import { money, fmtDate } from "./opsFormat";

/** Row click → open this person in the Data Fix console, pre-searched. */
function useOpenInDataFix() {
  const navigate = useNavigate();
  return (email: string) => {
    if (email) navigate(`/admin/data-fix?q=${encodeURIComponent(email)}`);
  };
}

const clickableRow =
  "border-b border-gray-50 dark:border-dark-border/40 cursor-pointer hover:bg-gray-50 dark:hover:bg-dark-bg/60 transition-colors";

interface Props {
  drill: Drill | null;
  data: OpsStatus;
  onClose: () => void;
}

const PROGRAM_LABEL: Record<string, string> = { kyh: "KYH", dyh: "DYH", tyh: "TYH", syh: "SYH", res: "Residential" };

function EnrollmentsTable({ rows, currency }: { rows: EnrollmentDrillRow[]; currency: string }) {
  const openInDataFix = useOpenInDataFix();
  if (rows.length === 0) return <Empty />;
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-white dark:bg-dark-bgSecondary">
        <tr className="text-left text-xs uppercase tracking-wide text-gray-400 border-b border-gray-100 dark:border-dark-border">
          <th className="px-4 py-2 font-medium">Name</th>
          <th className="px-3 py-2 font-medium">Email</th>
          <th className="px-3 py-2 font-medium">Program</th>
          <th className="px-3 py-2 font-medium">Care Partner</th>
          <th className="px-3 py-2 font-medium">Payment</th>
          <th className="px-3 py-2 font-medium">Month</th>
          <th className="px-4 py-2 font-medium text-right">Revenue</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const discrepancy = r.logged > 0 && Math.round(r.logged) !== Math.round(r.amount);
          return (
            <tr key={i} className={r.email ? clickableRow : "border-b border-gray-50 dark:border-dark-border/40"}
              title={r.email ? "Open in Data Fix" : undefined} onClick={() => openInDataFix(r.email)}>
              <td className="px-4 py-2 font-medium text-brand-text dark:text-dark-text">{r.name}{r.isConversion && <span className="ml-1 text-[10px] text-emerald-600 dark:text-emerald-400">↑KYH</span>}</td>
              <td className="px-3 py-2 text-gray-500 dark:text-gray-400">{r.email || "—"}</td>
              <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{PROGRAM_LABEL[r.program] || r.program}</td>
              <td className={`px-3 py-2 ${r.cpId ? "text-gray-600 dark:text-gray-300" : "text-gray-400 italic"}`}>{r.cpName}</td>
              <td className="px-3 py-2 text-gray-500 capitalize">{r.paymentType}</td>
              <td className="px-3 py-2 text-gray-500 dark:text-gray-400">{r.period || (r.date ? fmtDate(r.date.slice(0, 10)) : "—")}</td>
              <td className="px-4 py-2 text-right font-medium text-emerald-600 dark:text-emerald-400">
                {money(currency, r.amount)}
                {discrepancy && <span className="ml-1 text-[10px] text-amber-500" title={`Logged ${money(currency, r.logged)}`}>logged {money(currency, r.logged)}</span>}
                {r.revenueOverride && <span className="ml-1 text-[10px] text-brand-primary" title="Revenue set during audit">✎</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr className="border-t border-gray-200 dark:border-dark-border font-semibold">
          <td className="px-4 py-2 text-gray-500" colSpan={6}>{rows.length} record{rows.length === 1 ? "" : "s"}</td>
          <td className="px-4 py-2 text-right text-emerald-600 dark:text-emerald-400">{money(currency, total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function Empty() {
  return <div className="px-4 py-10 text-center text-sm text-gray-400">No records.</div>;
}

export default function DrillModal({ drill, data, onClose }: Props) {
  if (!drill) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="bg-white dark:bg-dark-bgSecondary rounded-xl w-full max-w-4xl max-h-[80vh] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-dark-border shrink-0">
          <h3 className="font-semibold text-brand-text dark:text-dark-text">{drill.title}</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-brand-text dark:hover:text-dark-text">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-auto">
          <EnrollmentsTable rows={data.enrollmentRows.filter(drill.predicate)} currency={data.currency} />
        </div>
      </div>
    </div>
  );
}
