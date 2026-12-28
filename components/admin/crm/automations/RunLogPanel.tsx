/**
 * RunLogPanel — a centered modal listing every run of one automation, with a two-pane
 * layout: the run list on the left, the selected run's detailed RunTimeline on the right.
 * Rendered by the automation builder when the "Runs" toolbar button is pressed.
 */
import { useCallback, useEffect, useState } from "react";
import { Loader2, X, RefreshCw, ScrollText } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { automationsGraphApi } from "@/services/automationsGraphApi";
import RunTimeline from "./RunTimeline";
import { fmtTs, tsToMillis } from "./runTime";

interface Props {
  automationId: string;
  onClose: () => void;
}

type Run = Record<string, unknown>;

const STATUS_STYLES: Record<string, string> = {
  active: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  completed: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  circuit_tripped: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  cancelled: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

/** Compact contact reference (first 8 chars) for the list cell. */
function shortRef(id: unknown): string {
  const s = String(id ?? "");
  return s.length > 10 ? `${s.slice(0, 8)}…` : s || "—";
}

export default function RunLogPanel({ automationId, onClose }: Props) {
  const { error } = useToast();
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await automationsGraphApi.listRuns(automationId, { limit: 100 });
      // Newest run first (the list endpoint returns document-id order, not time order).
      const items = (res.items || [])
        .slice()
        .sort((a, b) => tsToMillis(b.startedAt) - tsToMillis(a.startedAt));
      setRuns(items);
      // Auto-select the first run so the detail pane is never empty on open.
      setSelectedRunId((cur) => cur ?? (items[0] ? String(items[0].id) : null));
    } catch (e) {
      error("Couldn't load runs", e instanceof Error ? e.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [automationId, error]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 on-crm" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-5xl h-[85vh] bg-[var(--on-page-bg)] border border-[var(--on-border)] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--on-border)] shrink-0">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--on-text)]">
            <ScrollText size={15} /> Run log
          </div>
          <div className="flex-1" />
          <button
            onClick={() => void load()}
            className="text-[12px] text-[var(--on-text-muted)] flex items-center gap-1 hover:text-[var(--on-text)]"
          >
            <RefreshCw size={12} /> Refresh
          </button>
          <button onClick={onClose} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* Body: two panes */}
        <div className="flex-1 flex min-h-0">
          {/* Left: run list */}
          <div className="w-72 shrink-0 border-r border-[var(--on-border)] overflow-y-auto bg-[var(--on-surface)]">
            {loading ? (
              <div className="flex items-center gap-2 justify-center py-10 text-[var(--on-text-muted)]">
                <Loader2 className="animate-spin" size={16} /> Loading…
              </div>
            ) : runs.length === 0 ? (
              <div className="py-10 px-4 text-center text-[12px] text-[var(--on-text-muted)]">
                No runs yet. Once contacts enroll, their runs appear here.
              </div>
            ) : (
              <ul>
                {runs.map((r) => {
                  const id = String(r.id);
                  const active = id === selectedRunId;
                  return (
                    <li key={id}>
                      <button
                        onClick={() => setSelectedRunId(id)}
                        className={`w-full text-left px-4 py-3 border-b border-[var(--on-border)] transition-colors ${
                          active ? "bg-[var(--on-row-hover)]" : "hover:bg-[var(--on-row-hover)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium text-[var(--on-text)] truncate">
                            {r.contactName ? String(r.contactName) : `Contact ${shortRef(r.contactId)}`}
                          </span>
                          <span className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-full font-medium ${STATUS_STYLES[String(r.status)] || "bg-gray-100 text-gray-600"}`}>
                            {String(r.status || "—").replace(/_/g, " ")}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--on-text-muted)] mt-0.5 truncate">
                          {fmtTs(r.startedAt)}
                          {typeof r.stepCount === "number" ? ` · ${r.stepCount} steps` : ""}
                          {r.testMode ? " · dry-run" : ""}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right: selected run timeline */}
          <div className="flex-1 overflow-y-auto p-5">
            {selectedRunId ? (
              <RunTimeline automationId={automationId} runId={selectedRunId} />
            ) : (
              <div className="h-full flex items-center justify-center text-[13px] text-[var(--on-text-muted)]">
                {loading ? "" : "Select a run to see its step-by-step timeline."}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
