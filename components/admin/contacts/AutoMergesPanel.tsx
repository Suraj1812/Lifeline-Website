import { useEffect, useState } from "react";
import { AlertTriangle, Bot, Loader2, RefreshCw, Undo2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { invalidateContactsCache } from "@/contexts/ContactsDataContext";
import {
  contactMergeApi,
  type AutoMergeItem,
  type AutoMergeStatus,
  type AutoMergesResponse,
} from "@/services/contactMergeApi";

/**
 * "Automatic merges" on the Duplicates page (W7): what the nightly job merged, and Undo.
 *
 * The job merges only groups where nothing disagrees (functions/src/contactAutoMerge/rules.ts).
 * This list shows record ids, counts and dates — never a name, email or phone. Undo needs the
 * same permission as merging (`leads.delete`); others see the list without the button.
 */

/** Plain words for the job's skip reasons (rules.ts SkipReason). */
const SKIP_LABELS: Record<string, string> = {
  "emails-differ": "emails differ",
  "phones-differ": "phones differ",
  "names-differ": "first names differ",
  "two-app-accounts": "two app accounts",
  "too-many-records": "too many records",
  "too-new": "a record is under a day old",
  "no-created-date": "a record has no created date",
  "undone-before": "undone before",
  "in-progress": "busy at the time",
  "changed-since-scan": "changed during the run",
  "stripe-customer-on-loser": "saved card on an extra record",
  "signed-records-on-loser": "tasks or check-ups on an extra record",
  "loser-in-automation": "extra record is in an automation",
};

const STATUS_LABELS: Record<AutoMergeStatus, string> = {
  running: "Running",
  done: "Merged",
  failed: "Stopped part-way",
  undoing: "Undoing",
  undone: "Undone",
  "undo-failed": "Undo stopped part-way",
};

function when(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

interface Props {
  /** Called after an undo, so the duplicates list below can show the restored records. */
  onUndone: () => void;
}

export default function AutoMergesPanel({ onUndone }: Props) {
  const { hasPermission } = useAuth();
  const canUndo = hasPermission("leads.delete");
  const { success, error } = useToast();
  const [data, setData] = useState<AutoMergesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      setData(await contactMergeApi.autoMerges());
    } catch {
      // Shown inline; a failed load must not read as "nothing was merged".
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const undo = async (item: AutoMergeItem) => {
    setBusyId(item.id);
    try {
      const r = await contactMergeApi.undoAutoMerge(item.id);
      invalidateContactsCache();
      const changed = r.referencesChangedSince
        ? ` ${r.referencesChangedSince} changed since the merge and were left as they are.`
        : "";
      success("Merge undone", `${r.restored.length} contact(s) restored, ${r.referencesReverted} records moved back.${changed}`);
      setConfirmId(null);
      await load();
      onUndone();
    } catch (e) {
      error("Undo failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const settings = data?.settings ?? null;
  const lastRun = data?.lastRun ?? null;
  const skipped = lastRun ? Object.entries(lastRun.skipped).filter(([, n]) => n > 0) : [];

  return (
    <section className="mb-6 rounded-lg border border-gray-200 p-4 dark:border-dark-border">
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white">
          <Bot className="h-4 w-4" /> Automatic merges
        </h2>
        {settings && (
          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-700 dark:bg-gray-800 dark:text-gray-300">
            {!settings.enabled ? "Off" : settings.dryRun ? "Dry run: reports only" : "On"}
          </span>
        )}
        <button type="button" onClick={() => void load()} disabled={loading} aria-label="Reload automatic merges"
          className="ml-auto rounded p-1 text-gray-500 hover:text-gray-800 disabled:opacity-50 dark:hover:text-gray-200">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </header>
      <p className="mt-1 text-xs text-gray-500">
        Each night, contacts that are clearly the same person are merged: same email and first name,
        or same phone and full name, with at most one app account. Anything unclear stays below for
        you to decide.
      </p>

      {failed && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle className="h-3.5 w-3.5" /> Couldn't load automatic merges.
        </p>
      )}

      {lastRun && (
        <p className="mt-2 text-xs text-gray-700 dark:text-gray-300">
          Last run {when(lastRun.finishedAt)}{lastRun.mode === "dry-run" ? " (dry run, nothing changed)" : ""}:{" "}
          {lastRun.groupsFound} duplicate groups, {lastRun.mergeableGroups} safe to merge ({lastRun.recordsToMerge} extra records)
          {lastRun.mode === "live" && `, ${lastRun.merged} merged${lastRun.failed ? `, ${lastRun.failed} stopped part-way` : ""}`}
          {lastRun.leftForNextRun > 0 && lastRun.mode === "live" && `, ${lastRun.leftForNextRun} left for the next run`}.
          {skipped.length > 0 && (
            <span className="text-gray-500">
              {" "}Left for you: {skipped.map(([r, n]) => `${n} ${SKIP_LABELS[r] ?? r}`).join(", ")}.
            </span>
          )}
        </p>
      )}

      {loading && !data && (
        <p className="mt-2 flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…
        </p>
      )}

      {data && data.merges.length === 0 && (
        <p className="mt-2 text-xs text-gray-500">No automatic merges yet.</p>
      )}

      {data && data.merges.length > 0 && (
        <ul className="mt-3 divide-y divide-gray-100 text-xs dark:divide-dark-border">
          {data.merges.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
              <span className="w-28 shrink-0 text-gray-500">{when(m.createdAt)}</span>
              <span className="text-gray-800 dark:text-gray-200">
                {m.loserIds.length} merged into{" "}
                <Link to={`/admin/crm/contacts/${m.survivorId}`} className="font-mono text-brand-primary hover:underline">
                  {m.survivorId}
                </Link>
              </span>
              <span className="text-gray-500">{m.totalRepointed} records moved</span>
              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                {STATUS_LABELS[m.status] ?? m.status}
                {m.status === "undone" && m.undoneAt ? ` ${when(m.undoneAt)}` : ""}
              </span>
              {canUndo && m.canUndo && (
                <span className="ml-auto flex items-center gap-2">
                  {confirmId === m.id ? (
                    <>
                      <button type="button" disabled={busyId === m.id} onClick={() => void undo(m)}
                        className="flex items-center gap-1 rounded bg-red-600 px-2 py-1 text-white disabled:opacity-50">
                        {busyId === m.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Undo2 className="h-3 w-3" />}
                        Confirm undo
                      </button>
                      <button type="button" disabled={busyId === m.id} onClick={() => setConfirmId(null)}
                        className="rounded border border-gray-300 px-2 py-1 dark:border-dark-border">
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirmId(m.id)}
                      className="flex items-center gap-1 rounded border border-gray-300 px-2 py-1 hover:border-gray-500 dark:border-dark-border">
                      <Undo2 className="h-3 w-3" /> Undo
                    </button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
