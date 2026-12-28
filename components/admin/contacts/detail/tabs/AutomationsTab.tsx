/**
 * AutomationsTab — the Automations panel on the contact detail page.
 * Shows every graph-automation run this contact is in / has been through, and lets an
 * admin test ONE published automation on this contact (POST /:id/test-enroll). The server
 * always runs it as a dry run: emails/texts are not sent, tag and field changes still apply.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Workflow, RefreshCw, ChevronRight, ChevronDown } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { automationsGraphApi } from "@/services/automationsGraphApi";
import RunTimeline from "@/components/admin/crm/automations/RunTimeline";
import type { Lead } from "@/types/lead";
import ConfirmDialog from "@/components/admin/crm/automations/ConfirmDialog";

const DRY_RUN_NOTE = "Dry run: emails and texts are not sent; tag and field changes still apply to this contact.";

interface Props {
  lead: Lead;
}

type Run = Record<string, unknown> & { automationName: string };

const STATUS_STYLES: Record<string, string> = {
  active: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  completed: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  circuit_tripped: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  cancelled: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

function fmt(ts: unknown): string {
  const anyTs = ts as { toMillis?: () => number; _seconds?: number; seconds?: number } | null;
  const ms =
    anyTs && typeof anyTs.toMillis === "function" ? anyTs.toMillis()
      : anyTs && typeof anyTs._seconds === "number" ? anyTs._seconds * 1000
      : anyTs && typeof anyTs.seconds === "number" ? anyTs.seconds * 1000
      : null;
  return ms ? new Date(ms).toLocaleString() : "—";
}

export default function AutomationsTab({ lead }: Props) {
  const { success, error } = useToast();
  const [runs, setRuns] = useState<Run[]>([]);
  const [published, setPublished] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [confirmAdd, setConfirmAdd] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r, p] = await Promise.all([
        automationsGraphApi.listContactRuns(lead.id),
        automationsGraphApi.list("published").catch(() => ({ items: [], total: 0 })),
      ]);
      setRuns(r.items || []);
      setPublished((p.items || []).map((x) => ({ id: x.id, name: x.name })));
    } catch (e) {
      error("Couldn't load automations", e instanceof Error ? e.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [lead.id]);

  useEffect(() => { void load(); }, [load]);

  // Runs ONLY the chosen automation for this contact. `real` = Ontraport's "add to campaign"
  // (real emails/texts); otherwise a dry run on the server.
  const enroll = useCallback(async (real: boolean) => {
    if (!selected || enrolling) return;
    setEnrolling(true);
    try {
      if (real) {
        await automationsGraphApi.addContact(selected, lead.id);
        success("Added to the automation", "Its emails and texts will go out as the steps run. The run appears within a minute.");
      } else {
        await automationsGraphApi.testEnroll(selected, lead.id);
        success("Test queued", `${DRY_RUN_NOTE} The run appears within a minute.`);
      }
      setSelected("");
      setConfirmAdd(false);
      window.setTimeout(() => void load(), 4000);
    } catch (e) {
      error(real ? "Couldn't add to the automation" : "Test failed", e instanceof Error ? e.message : undefined);
    } finally {
      setEnrolling(false);
    }
  }, [selected, enrolling, lead.id, load, success, error]);
  const selectedName = published.find((a) => a.id === selected)?.name ?? "";

  return (
    <div className="space-y-6">
      {/* Enroll */}
      <div className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4">
        <div className="text-[13px] font-semibold text-[var(--on-text)] mb-2 flex items-center gap-2">
          <Workflow size={15} /> Add to an automation
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Published automation"
            aria-describedby="automation-test-note"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="text-[13px] px-3 py-2 rounded border border-[var(--on-border)] bg-[var(--on-page-bg)] text-[var(--on-text)] min-w-[220px]"
          >
            <option value="">Choose a published automation…</option>
            {published.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button
            onClick={() => setConfirmAdd(true)}
            disabled={!selected || enrolling}
            className="text-[13px] px-3 py-2 rounded bg-brand-primary text-white font-medium disabled:opacity-50"
          >
            Add to automation
          </button>
          <button
            onClick={() => void enroll(false)}
            disabled={!selected || enrolling}
            className="text-[13px] px-3 py-2 rounded border border-[var(--on-border)] text-[var(--on-text)] disabled:opacity-50"
          >
            {enrolling ? "Starting…" : "Test (dry run)"}
          </button>
          {published.length === 0 && (
            <span className="text-[12px] text-[var(--on-text-muted)]">
              No published automations yet — <Link to="/admin/crm/automations" className="underline">create one</Link>.
            </span>
          )}
        </div>
        <p id="automation-test-note" className="mt-2 text-[12px] text-[var(--on-text-muted)]">
          "Add to automation" sends its real emails and texts. "Test (dry run)": {DRY_RUN_NOTE.replace(/^Dry run: /, "")}
        </p>
      </div>
      {confirmAdd && (
        <ConfirmDialog
          title="Add this contact to the automation?"
          confirmLabel="Add and start"
          busy={enrolling}
          onConfirm={() => void enroll(true)}
          onCancel={() => setConfirmAdd(false)}
        >
          {`${selectedName || "This automation"} will run for this contact now, and its emails and texts will really be sent. Only this automation runs.`}
        </ConfirmDialog>
      )}

      {/* Runs */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-[13px] font-semibold text-[var(--on-text)]">Automation runs</div>
          <button onClick={() => void load()} className="text-[12px] text-[var(--on-text-muted)] flex items-center gap-1 hover:text-[var(--on-text)]">
            <RefreshCw size={12} /> Refresh
          </button>
        </div>
        {loading ? (
          <div className="flex items-center gap-2 py-10 justify-center text-[var(--on-text-muted)]"><Loader2 className="animate-spin" size={16} /> Loading…</div>
        ) : runs.length === 0 ? (
          <div className="py-10 text-center text-[13px] text-[var(--on-text-muted)]">This contact isn't in any automation yet.</div>
        ) : (
          <div className="space-y-2">
            {runs.map((r) => {
              const runId = String(r.id);
              const automationId = String(r.automationId);
              const isOpen = expandedId === runId;
              return (
                <div key={runId} className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3">
                    <button
                      onClick={() => setExpandedId(isOpen ? null : runId)}
                      className="flex items-center gap-2 min-w-0 text-left"
                    >
                      {isOpen ? <ChevronDown size={14} className="shrink-0 text-[var(--on-text-muted)]" /> : <ChevronRight size={14} className="shrink-0 text-[var(--on-text-muted)]" />}
                      <div className="min-w-0">
                        <Link
                          to={`/admin/crm/automations/${automationId}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[13px] font-medium text-[var(--on-text)] hover:underline truncate block"
                        >
                          {r.automationName}
                        </Link>
                        <div className="text-[11px] text-[var(--on-text-muted)]">
                          Started {fmt(r.startedAt)}{typeof r.stepCount === "number" ? ` · ${r.stepCount} steps` : ""}{r.testMode ? " · dry-run" : ""}
                        </div>
                      </div>
                    </button>
                    <span className={`shrink-0 text-[11px] px-2 py-0.5 rounded-full font-medium ${STATUS_STYLES[String(r.status)] || "bg-gray-100 text-gray-600"}`}>
                      {String(r.status || "—").replace(/_/g, " ")}
                    </span>
                  </div>
                  {isOpen && (
                    <div className="border-t border-[var(--on-border)] bg-[var(--on-page-bg)] p-4">
                      <RunTimeline automationId={automationId} runId={runId} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
