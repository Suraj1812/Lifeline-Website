import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { dataFixApi, type AuditEntry } from "@/services/dataFixApi";

const ACTION_LABEL: Record<string, string> = {
  cp_reassigned: "Care Partner reassigned",
  enrollment_edited: "Enrollment edited",
  booking_cancelled: "Booking cancelled",
  lead_deleted: "Lead deleted",
};

interface Props {
  targets: string[];
  refreshKey: number;
}

/** Recent data-fix history for this person's records — old→new values visible,
 *  so a wrong fix can be manually reversed through the same console. */
export default function AuditTrailPanel({ targets, refreshKey }: Props) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (targets.length === 0) {
      setEntries([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    dataFixApi
      .auditTrail(targets)
      .then((r) => { if (!cancelled) setEntries(r.entries); })
      .catch(() => { if (!cancelled) setEntries([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [targets.join(","), refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (targets.length === 0) return null;

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100 dark:border-dark-border">
        <History className="w-4 h-4 text-gray-400" />
        <h3 className="text-sm font-semibold text-brand-text dark:text-dark-text">Fix history</h3>
        <span className="text-[11px] text-gray-400">to reverse a fix, apply the opposite fix — old values are shown here</span>
      </div>
      {loading ? (
        <div className="px-4 py-6 text-center text-xs text-gray-400">Loading…</div>
      ) : entries.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-gray-400">No fixes applied to this person yet.</div>
      ) : (
        <ul className="divide-y divide-gray-50 dark:divide-dark-border/40">
          {entries.map((e) => (
            <li key={e.id} className="px-4 py-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-brand-text dark:text-dark-text">{ACTION_LABEL[e.action] || e.action}</span>
                <span className="text-gray-400">{e.timestamp ? new Date(e.timestamp).toLocaleString() : "—"}</span>
              </div>
              <div className="text-gray-500 dark:text-gray-400 mt-0.5">{summarize(e)}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function summarize(e: AuditEntry): string {
  const m = e.metadata || {};
  if (e.action === "cp_reassigned") {
    return `${(m.fromName as string) || m.from || "Direct"} → ${(m.toName as string) || m.to || "Direct"}${m.reason ? ` · ${m.reason}` : ""}`;
  }
  if (e.action === "enrollment_edited") {
    const before = (m.before || {}) as Record<string, unknown>;
    const after = (m.after || {}) as Record<string, unknown>;
    const diff = Object.keys(after).map((k) => `${k}: ${String(before[k] ?? "—")} → ${String(after[k])}`).join("; ");
    return `${diff}${m.reason ? ` · ${m.reason}` : ""}`;
  }
  if (e.action === "booking_cancelled") return (m.reason as string) || "";
  if (e.action === "lead_deleted") return `Lead ${e.target} permanently deleted`;
  return "";
}
