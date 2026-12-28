/**
 * Automations list — the entry point for the visual builder. Lists graph automations with
 * status, lets an admin create a new one (then opens the canvas), pause/resume, and archive.
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Loader2, Workflow, Pause, Play, Trash2 } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { automationsGraphApi, systemRefusalOf, type AutomationGraphListItem } from "@/services/automationsGraphApi";
import ConfirmDialog from "@/components/admin/crm/automations/ConfirmDialog";

/** A pause or archive of a system automation waiting for the admin's confirm. */
interface SystemConfirm {
  action: "pause" | "archive";
  item: AutomationGraphListItem;
  stops: string;
}

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-600",
  published: "bg-green-100 text-green-700",
  paused: "bg-amber-100 text-amber-700",
  archived: "bg-slate-100 text-slate-400",
};

/** Format a Firestore Timestamp ({_seconds}), millis, or ISO string as a short date. */
const fmtDate = (v: unknown): string => {
  const o = v as { _seconds?: number; toMillis?: () => number } | null;
  const ms = o && typeof o === "object" && typeof o._seconds === "number" ? o._seconds * 1000
    : o && typeof o?.toMillis === "function" ? o.toMillis()
    : new Date(v as string).getTime() || 0;
  return ms ? new Date(ms).toLocaleDateString() : "";
};

export default function AutomationsListPage() {
  const nav = useNavigate();
  const { success, error } = useToast();
  const [items, setItems] = useState<AutomationGraphListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [systemConfirm, setSystemConfirm] = useState<SystemConfirm | null>(null);
  const [confirming, setConfirming] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await automationsGraphApi.list();
      const toMs = (v: any): number => {
        if (v && typeof v === "object" && "_seconds" in v) return v._seconds * 1000;
        if (v && typeof v.toMillis === "function") return v.toMillis();
        return new Date(v).getTime() || 0;
      };
      setItems(
        (res.items || [])
          .filter((a) => a.status !== "archived")
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      );
    } catch (e) {
      error("Couldn't load automations", e instanceof Error ? e.message : undefined);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const create = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = await automationsGraphApi.create({
        name: newName.trim(),
        nodes: [{ id: crypto.randomUUID(), type: "trigger", position: { x: 250, y: 40 }, config: { triggerType: "", criteria: null } }],
        edges: [],
      });
      success("Automation created");
      nav(`/admin/crm/automations/${res.id}`);
    } catch (e) {
      error("Couldn't create automation", e instanceof Error ? e.message : undefined);
    } finally {
      setCreating(false);
    }
  };

  const toggle = async (a: AutomationGraphListItem) => {
    if (a.status === "published" && a.system) { setSystemConfirm({ action: "pause", item: a, stops: a.systemNote || "" }); return; }
    try {
      if (a.status === "published") { await automationsGraphApi.pause(a.id); success("Paused"); }
      else { await automationsGraphApi.publish(a.id); success("Published"); }
      void load();
    } catch (e) {
      // The server knows it is a system automation even if this list did not: confirm, quoting it.
      const refusal = systemRefusalOf(e);
      if (refusal) setSystemConfirm({ action: "pause", item: a, stops: refusal.stops });
      else error("Action failed", e instanceof Error ? e.message : undefined);
    }
  };

  const remove = async (a: AutomationGraphListItem) => {
    if (a.system) { setSystemConfirm({ action: "archive", item: a, stops: a.systemNote || "" }); return; }
    try { await automationsGraphApi.remove(a.id); success("Archived"); void load(); }
    catch (e) {
      const refusal = systemRefusalOf(e);
      if (refusal) setSystemConfirm({ action: "archive", item: a, stops: refusal.stops });
      else error("Couldn't archive", e instanceof Error ? e.message : undefined);
    }
  };

  const confirmSystemAction = async () => {
    if (!systemConfirm || confirming) return;
    const { action, item } = systemConfirm;
    setConfirming(true);
    try {
      if (action === "pause") { await automationsGraphApi.pause(item.id, { confirmSystem: true }); success("Paused"); }
      else { await automationsGraphApi.remove(item.id, { confirmSystem: true }); success("Archived"); }
      setSystemConfirm(null);
      void load();
    } catch (e) {
      error(action === "pause" ? "Couldn't pause" : "Couldn't archive", e instanceof Error ? e.message : undefined);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="on-crm p-6 max-w-[1100px] mx-auto text-[var(--on-text)]">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <Workflow size={20} className="text-[var(--on-blue)]" />
          <h1 className="text-[18px] font-semibold">Automations</h1>
        </div>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] bg-[var(--on-blue)] text-white rounded">
          <Plus size={15} /> New automation
        </button>
      </div>

      {showCreate && (
        <div className="mb-4 flex items-center gap-2 p-3 border border-[var(--on-border)] rounded bg-[var(--on-surface)]">
          <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()}
            placeholder="Automation name…" className="flex-1 px-2.5 py-1.5 text-[13px] rounded border border-[var(--on-border)] bg-[var(--on-page-bg)]" />
          <button onClick={create} disabled={creating || !newName.trim()} className="flex items-center gap-1 px-3 py-1.5 text-[13px] bg-[var(--on-blue)] text-white rounded disabled:opacity-60">
            {creating ? <Loader2 size={13} className="animate-spin" /> : null} Create
          </button>
          <button onClick={() => { setShowCreate(false); setNewName(""); }} className="px-2 text-[13px] text-[var(--on-text-muted)]">Cancel</button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-[var(--on-text-muted)] py-10 justify-center"><Loader2 className="animate-spin" size={18} /> Loading…</div>
      ) : items.length === 0 ? (
        <div className="text-center text-[var(--on-text-muted)] py-16 border border-dashed border-[var(--on-border)] rounded">
          No automations yet. Create your first visual automation.
        </div>
      ) : (
        <div className="border border-[var(--on-border)] rounded overflow-hidden">
          {items.map((a) => (
            <div key={a.id} className="flex items-center gap-3 px-4 py-3 border-b border-[var(--on-border)] last:border-b-0 hover:bg-[var(--on-row-hover)]">
              <button onClick={() => nav(`/admin/crm/automations/${a.id}`)} className="flex-1 text-left">
                <div className="flex items-center gap-2 text-[14px] font-medium">
                  {a.name}
                  {a.system && (
                    <span title={a.systemNote || "A system automation the business depends on"}
                      className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">System</span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--on-text-muted)]">{(a.activeTriggers || []).join(", ") || "No trigger set"}</div>
                <div className="text-[11px] text-[var(--on-text-muted)]">
                  {a.createdAt ? `Created ${fmtDate(a.createdAt)}` : ""}
                  {(a as { createdByLabel?: string }).createdByLabel ? ` by ${(a as { createdByLabel?: string }).createdByLabel}` : ""}
                </div>
              </button>
              <span className={`text-[11px] px-2 py-0.5 rounded ${STATUS_STYLE[a.status] || ""}`}>{a.status}</span>
              <button onClick={() => toggle(a)} title={a.status === "published" ? "Pause" : "Publish"} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]">
                {a.status === "published" ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <button onClick={() => remove(a)} title="Archive" className="text-[var(--on-text-muted)] hover:text-red-600"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      )}

      {systemConfirm && (
        <ConfirmDialog
          title={`${systemConfirm.action === "pause" ? "Pause" : "Archive"} a system automation?`}
          confirmLabel={systemConfirm.action === "pause" ? "Pause" : "Archive"}
          tone="danger"
          busy={confirming}
          onConfirm={() => void confirmSystemAction()}
          onCancel={() => setSystemConfirm(null)}
        >
          <p>“{systemConfirm.item.name}” is a system automation the business depends on.</p>
          <blockquote className="border-l-2 border-amber-400 pl-2">
            {systemConfirm.stops || "Other parts of the site rely on it."}
          </blockquote>
        </ConfirmDialog>
      )}
    </div>
  );
}
