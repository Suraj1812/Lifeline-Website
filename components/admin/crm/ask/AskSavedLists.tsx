/**
 * Saved Ask lists: open one to see what it was built from, and email its people through the campaign tool.
 */
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mail } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { askApi, type AskSavedList, type AskSavedListDetail } from "@/services/askApi";
import type { Lead } from "@/types/lead";
import { loadLeads } from "@/components/admin/crm/ask/loadLeads";

const BulkEmailModal = lazy(() => import("@/components/admin/crm/BulkEmailModal"));

export default function AskSavedLists() {
  const { user, hasPermission, isSuperAdmin } = useAuth();
  const { error } = useToast();
  const [items, setItems] = useState<AskSavedList[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [open, setOpen] = useState<AskSavedListDetail | null>(null);
  const [emailLeads, setEmailLeads] = useState<Lead[] | null>(null);
  const [busy, setBusy] = useState(false);
  const canSend = isSuperAdmin || hasPermission("email_templates.manage");

  const load = useCallback(async () => {
    setState("loading");
    try {
      setItems((await askApi.lists()).items);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const show = async (id: string) => {
    try {
      setOpen(await askApi.list(id));
    } catch (e: unknown) {
      error("Could not open the list", e instanceof Error ? e.message : undefined);
    }
  };

  const email = async () => {
    if (!open) return;
    setBusy(true);
    try {
      const leads = await loadLeads(open.leadIds);
      if (leads.length) setEmailLeads(leads);
      else error("No one to email", "These contacts no longer exist.");
    } catch (e: unknown) {
      error("Could not load these contacts", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {state === "loading" && <p className="text-xs text-[var(--on-text-muted)]">Loading…</p>}
      {state === "error" && <p className="text-xs text-red-600 dark:text-red-400">Could not load lists. <button type="button" className="underline" onClick={() => void load()}>Retry</button></p>}
      {state === "ready" && items.length === 0 && <p className="text-xs text-[var(--on-text-muted)]">No saved lists yet. Use “Save as list” on an answer.</p>}
      <ul className="flex flex-col gap-1">
        {items.map((l) => (
          <li key={l.id}>
            <button type="button" onClick={() => void show(l.id)} className={`w-full text-left rounded-md px-2 py-1.5 text-sm hover:bg-[var(--on-row-hover)] ${open?.id === l.id ? "bg-[var(--on-blue-soft)]" : ""}`}>
              <span className="block text-[var(--on-text)]">{l.name}</span>
              <span className="text-xs text-[var(--on-text-muted)]">{l.personCount} people · {new Date(l.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <div className="rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] p-3 flex flex-col gap-2 text-sm">
          <p className="font-medium text-[var(--on-text)]">{open.name}</p>
          <p className="text-xs text-[var(--on-text-muted)]">From: {open.question}</p>
          {open.filtersText.length > 0 && <p className="text-xs text-[var(--on-text-muted)]">Filters: {open.filtersText.join(" · ")}</p>}
          <p className="text-xs text-[var(--on-text-muted)]">{open.personCount} people saved{open.leftOut ? `; ${open.leftOut} without a CRM contact were left out` : ""}. The list does not change when records change; ask again for a fresh one.</p>
          <div className="flex flex-wrap gap-2">
            <Link to={`/admin/crm/ask/${open.jobId}`} className="text-xs text-[var(--on-blue-strong)] hover:underline">Open the answer</Link>
            {canSend && (
              <button type="button" disabled={busy} onClick={() => void email()} className="inline-flex items-center gap-1 text-xs text-[var(--on-blue-strong)] hover:underline disabled:opacity-50">
                <Mail className="w-3.5 h-3.5" /> {busy ? "Loading…" : `Send email to these ${open.personCount}`}
              </button>
            )}
          </div>
        </div>
      )}
      <Suspense fallback={null}>
        {emailLeads && (
          <BulkEmailModal isOpen onClose={() => setEmailLeads(null)} onSuccess={() => setEmailLeads(null)} leads={emailLeads}
            userId={user?.uid || ""} userName={user?.displayName || user?.email || "Admin"} />
        )}
      </Suspense>
    </div>
  );
}
