/**
 * One answer: summary, the filters used, what was missing, the table, and the actions
 * (download, save as list, email through the campaign tool, run again, report a wrong answer).
 */
import { lazy, Suspense, useState } from "react";
import { AlertTriangle, Download, Flag, ListPlus, Mail, RefreshCw } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/contexts/AuthContext";
import { askApi } from "@/services/askApi";
import { downloadCSV, toCSV, todayISO } from "@/services/csvExport";
import type { Lead } from "@/types/lead";
import type { AskJobView } from "@/types/ask";
import AskTable from "@/components/admin/crm/ask/AskTable";
import AskTextDialog from "@/components/admin/crm/ask/AskTextDialog";
import { loadLeads } from "@/components/admin/crm/ask/loadLeads";

const BulkEmailModal = lazy(() => import("@/components/admin/crm/BulkEmailModal"));

interface Props {
  job: AskJobView;
  /** Absent on replies: re-running a reply alone ("Yes, DYH") would lose its conversation. */
  onRerun?: (newJobId: string) => void;
}

const btn =
  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] text-sm text-[var(--on-text)] hover:bg-[var(--on-row-hover)] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--on-blue)]";

export default function AskAnswer({ job, onRerun }: Props) {
  const { success, error } = useToast();
  const { user, hasPermission, isSuperAdmin } = useAuth();
  const [dialog, setDialog] = useState<"save" | "report" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [emailLeads, setEmailLeads] = useState<Lead[] | null>(null);
  const table = job.table;
  const leadIds = Array.from(new Set((table?.rows ?? []).map((r) => r.leadId).filter((x): x is string => !!x)));
  const leftOut = (table?.rows.length ?? 0) - leadIds.length;
  const canSend = isSuperAdmin || hasPermission("email_templates.manage");

  const download = () => {
    if (!table) return;
    const headers = table.columns.map((c) => c.label);
    const rows = table.rows.map((r) => table.columns.map((c) => {
      const cell = r.cells[c.key];
      return cell ? (cell.from ? `${cell.text} (${cell.from})` : cell.text) : "";
    }));
    downloadCSV(`ask-${todayISO()}-${job.id.slice(0, 6)}.csv`, toCSV(headers, rows));
  };

  const rerun = async () => {
    setBusy("rerun");
    try {
      const r = await askApi.rerun(job.id);
      onRerun?.(r.jobId);
    } catch (e: unknown) {
      error("Could not run it again", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  };

  const openEmail = async () => {
    setBusy("email");
    try {
      const leads = await loadLeads(leadIds);
      if (!leads.length) {
        error("No one to email", "None of these people has a CRM contact.");
        return;
      }
      setEmailLeads(leads);
    } catch (e: unknown) {
      error("Could not load these contacts", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-label="Answer" className="flex flex-col gap-4">
      {job.summary && <p className="whitespace-pre-line text-[15px] leading-relaxed text-[var(--on-text)] max-w-3xl">{job.summary}</p>}
      {job.filtersText && job.filtersText.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--on-text-muted)]">Filters used:</span>
          {job.filtersText.map((f) => (
            <span key={f} className="px-2 py-0.5 rounded-full border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)]">{f}</span>
          ))}
        </div>
      )}
      {job.notes && job.notes.length > 0 && (
        <ul className="rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-sm px-3 py-2 list-disc list-inside max-w-3xl">
          {job.notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}
      {job.unchecked && job.unchecked.length > 0 && (
        <p className="flex items-start gap-2 text-xs text-[var(--on-text-muted)] max-w-3xl">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" aria-hidden="true" />
          These numbers in the summary did not come from a lookup, so check them: {job.unchecked.join(", ")}.
        </p>
      )}
      {table && table.rows.length > 0 && <AskTable table={table} />}
      {table && table.rows.length === 0 && <p className="text-sm text-[var(--on-text-muted)]">No one matched these filters.</p>}

      <div className="flex flex-wrap gap-2">
        {table && table.rows.length > 0 && (
          <button type="button" className={btn} onClick={download}><Download className="w-4 h-4" /> Download spreadsheet</button>
        )}
        {leadIds.length > 0 && (
          <button type="button" className={btn} onClick={() => setDialog("save")}><ListPlus className="w-4 h-4" /> Save as list</button>
        )}
        {leadIds.length > 0 && canSend && (
          <button type="button" className={btn} disabled={busy === "email"} onClick={() => void openEmail()}>
            <Mail className="w-4 h-4" /> {busy === "email" ? "Loading contacts…" : `Send email to these ${leadIds.length}`}
          </button>
        )}
        {onRerun && <button type="button" className={btn} disabled={busy === "rerun"} onClick={() => void rerun()}><RefreshCw className="w-4 h-4" /> Run again</button>}
        <button type="button" className={btn} onClick={() => setDialog("report")}><Flag className="w-4 h-4" /> Report wrong answer</button>
      </div>
      {leftOut > 0 && (leadIds.length > 0) && (
        <p className="text-xs text-[var(--on-text-muted)]">{leftOut} {leftOut === 1 ? "person has" : "people have"} no CRM contact (app account only), so saving and email leave them out.</p>
      )}

      {dialog === "save" && (
        <AskTextDialog
          title="Save as list"
          label="List name"
          initial={job.question.slice(0, 80)}
          action="Save list"
          onClose={() => setDialog(null)}
          onSubmit={async (name) => {
            const r = await askApi.saveList(job.id, name);
            success("List saved", `${r.saved} people${r.leftOut ? ` (${r.leftOut} without a CRM contact left out)` : ""}`);
          }}
        />
      )}
      {dialog === "report" && (
        <AskTextDialog
          title="Report wrong answer"
          label="What is wrong?"
          multiline
          action="Send report"
          onClose={() => setDialog(null)}
          onSubmit={async (note) => {
            await askApi.report(job.id, note);
            success("Thanks — report saved");
          }}
        />
      )}
      <Suspense fallback={null}>
        {emailLeads && (
          <BulkEmailModal
            isOpen
            onClose={() => setEmailLeads(null)}
            onSuccess={() => setEmailLeads(null)}
            leads={emailLeads}
            userId={user?.uid || ""}
            userName={user?.displayName || user?.email || "Admin"}
          />
        )}
      </Suspense>
    </section>
  );
}
