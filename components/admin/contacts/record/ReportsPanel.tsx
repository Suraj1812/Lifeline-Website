/**
 * Reports tab on the contact record: the guest's reports, each with a Download button. The PDF is built fresh on
 * download (the journey deletes its files). The server writes who downloaded what; nothing health-related is logged.
 */
import { useCallback, useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { contactRecordApi } from "@/services/contactRecordApi";
import { useToast } from "@/contexts/ToastContext";
import { FOCUS, fmtDay } from "./format";

type ReportRow = { id: string; type: string; label: string; completedAt: string };

function saveBase64Pdf(filename: string, base64: string): void {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function ReportsPanel({ leadId }: { leadId: string }) {
  const { error } = useToast();
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    setRows(null);
    try {
      setRows((await contactRecordApi.reports(leadId)).reports);
    } catch {
      setFailed(true);
    }
  }, [leadId]);
  useEffect(() => {
    void load();
  }, [load]);

  const download = async (row: ReportRow) => {
    setBusy(row.id);
    try {
      const { filename, pdfBase64 } = await contactRecordApi.reportPdf(leadId, row.id);
      saveBase64Pdf(filename, pdfBase64);
    } catch (e: unknown) {
      error("Could not download the report", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3 max-w-3xl">
      <h3 className="text-sm font-semibold">Reports</h3>
      {failed && (
        <p className="text-sm text-[var(--on-warning)]">
          Couldn&rsquo;t load the reports. <button type="button" onClick={() => void load()} className="underline">Retry</button>
        </p>
      )}
      {!rows && !failed && <p className="text-sm text-[var(--on-text-muted)]">Loading…</p>}
      {rows && rows.length === 0 && <p className="text-sm text-[var(--on-text-muted)]">No reports yet. A report appears once the guest finishes a full set of assessments.</p>}
      {rows && rows.length > 0 && (
        <ul className="divide-y divide-[var(--on-border)] border border-[var(--on-border)] rounded-lg">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium">{r.label}</p>
                <p className="text-xs text-[var(--on-text-muted)]">Completed {fmtDay(r.completedAt)}</p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void download(r)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded border border-[var(--on-border)] hover:bg-[var(--on-row-hover)] disabled:opacity-60 ${FOCUS}`}
              >
                {busy === r.id ? <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Download className="w-4 h-4" aria-hidden="true" />}
                {busy === r.id ? "Building…" : "Download"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
