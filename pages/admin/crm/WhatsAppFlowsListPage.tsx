/**
 * WhatsApp flows — list page. Create/open/publish/pause/delete conversation flows.
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Loader2, Workflow, Pause, Play, Trash2, Inbox, ChevronDown, ChevronRight, X } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { whatsappFlowsApi } from "@/services/whatsappFlowsApi";
import type { WhatsAppFlow, WhatsAppInboundConfig } from "@/types/whatsappFlow";

const input = "px-2.5 py-1.5 text-[13px] rounded border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)]";

/** Inbound routing card — the content team wires what happens when a contact messages in. */
function InboundRoutingCard({ flows }: { flows: WhatsAppFlow[] }) {
  const { success, error } = useToast();
  const [open, setOpen] = useState(false);
  const [cfg, setCfg] = useState<WhatsAppInboundConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const published = flows.filter((f) => f.status === "published");

  useEffect(() => {
    if (!open || cfg !== null) return;
    whatsappFlowsApi
      .getInboundConfig()
      .then((c) => setCfg({ enabled: false, keywordMap: [], ...c }))
      .catch(() => setCfg({ enabled: false, keywordMap: [] }));
  }, [open, cfg]);

  const save = async () => {
    if (!cfg) return;
    setSaving(true);
    try {
      await whatsappFlowsApi.saveInboundConfig(cfg);
      success("Inbound routing saved");
    } catch (e) {
      error("Save failed", e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mb-5 border border-[var(--on-border)] rounded bg-[var(--on-surface)]">
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-2 px-4 py-3 text-left">
        <Inbox size={16} className="text-[var(--on-blue)]" />
        <span className="text-[13px] font-semibold flex-1">Inbound routing — what happens when a contact messages in</span>
        {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-4">
          {cfg === null ? (
            <div className="text-[12px] text-[var(--on-text-muted)]">Loading…</div>
          ) : (
            <>
              <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} />
                Auto-respond to inbound messages (when no flow is already active)
              </label>

              <div>
                <span className="block text-[11px] font-semibold text-[var(--on-text-muted)] uppercase tracking-wide mb-1">Keywords → flows</span>
                <div className="space-y-2">
                  {(cfg.keywordMap || []).map((k, i) => (
                    <div key={i} className="flex gap-2 items-center">
                      <input className={`${input} w-[140px]`} value={k.keyword} placeholder="MENU"
                        onChange={(e) => setCfg({ ...cfg, keywordMap: cfg.keywordMap.map((x, xi) => (xi === i ? { ...x, keyword: e.target.value } : x)) })} />
                      <span className="text-[12px] text-[var(--on-text-muted)]">starts</span>
                      <select className={`${input} flex-1`} value={k.flowId || ""}
                        onChange={(e) => setCfg({ ...cfg, keywordMap: cfg.keywordMap.map((x, xi) => (xi === i ? { ...x, flowId: e.target.value || undefined } : x)) })}>
                        <option value="">Choose a flow…</option>
                        {published.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                      <button onClick={() => setCfg({ ...cfg, keywordMap: cfg.keywordMap.filter((_, xi) => xi !== i) })}
                        className="text-[var(--on-text-muted)] hover:text-red-500"><X size={14} /></button>
                    </div>
                  ))}
                  <button onClick={() => setCfg({ ...cfg, keywordMap: [...(cfg.keywordMap || []), { keyword: "" }] })}
                    className="flex items-center gap-1 text-[12px] text-[var(--on-blue)] hover:underline">
                    <Plus size={13} /> Add keyword
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-[11px] font-semibold text-[var(--on-text-muted)] uppercase tracking-wide mb-1">Otherwise start this flow</span>
                  <select className={`${input} w-full`} value={cfg.defaultFlowId || ""}
                    onChange={(e) => setCfg({ ...cfg, defaultFlowId: e.target.value || null })}>
                    <option value="">— none —</option>
                    {published.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-[var(--on-text-muted)] uppercase tracking-wide mb-1">…or send this message</span>
                  <input className={`${input} w-full`} value={cfg.defaultMessage || ""} placeholder="Thanks! A team member will reply soon."
                    onChange={(e) => setCfg({ ...cfg, defaultMessage: e.target.value || null })} />
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-[var(--on-text-muted)] uppercase tracking-wide mb-1">Escalation message (when a contact types twice instead of tapping)</span>
                <input className={`${input} w-full`} value={cfg.escalationCopy || ""} placeholder="Would you like to talk to our team?"
                  onChange={(e) => setCfg({ ...cfg, escalationCopy: e.target.value })} />
              </div>

              <button onClick={save} disabled={saving}
                className="flex items-center gap-1 px-3 py-1.5 text-[13px] bg-[var(--on-blue)] text-white rounded disabled:opacity-60">
                {saving ? <Loader2 size={13} className="animate-spin" /> : null} Save routing
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-600",
  published: "bg-green-100 text-green-700",
  paused: "bg-amber-100 text-amber-700",
};

export default function WhatsAppFlowsListPage() {
  const nav = useNavigate();
  const { success, error } = useToast();
  const [items, setItems] = useState<WhatsAppFlow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await whatsappFlowsApi.list();
      setItems(Array.isArray(res?.items) ? res.items : []);
    } catch (e) {
      error("Couldn't load flows", e instanceof Error ? e.message : undefined);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const create = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const menuId = crypto.randomUUID();
      const res = await whatsappFlowsApi.create({
        name: newName.trim(),
        nodes: [{
          id: menuId,
          type: "message-buttons",
          position: { x: 260, y: 60 },
          config: { bodyText: "", buttons: [{ id: "btn_1", title: "" }] },
        }],
        edges: [],
        startNodeId: menuId,
      });
      success("Flow created");
      nav(`/admin/crm/whatsapp-flows/${res.id}`);
    } catch (e) {
      error("Couldn't create flow", e instanceof Error ? e.message : undefined);
    } finally {
      setCreating(false);
    }
  };

  const toggle = async (f: WhatsAppFlow) => {
    try {
      if (f.status === "published") { await whatsappFlowsApi.pause(f.id); success("Paused"); }
      else { await whatsappFlowsApi.publish(f.id); success("Published"); }
      void load();
    } catch (e) { error("Action failed", e instanceof Error ? e.message : undefined); }
  };

  const remove = async (f: WhatsAppFlow) => {
    try { await whatsappFlowsApi.remove(f.id); success("Deleted"); void load(); }
    catch (e) { error("Couldn't delete", e instanceof Error ? e.message : undefined); }
  };

  return (
    <div className="on-crm p-6 max-w-[1100px] mx-auto text-[var(--on-text)]">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Workflow size={20} className="text-[var(--on-blue)]" />
          <h1 className="text-[18px] font-semibold">WhatsApp Flows</h1>
        </div>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] bg-[var(--on-blue)] text-white rounded">
          <Plus size={15} /> New flow
        </button>
      </div>
      <p className="text-[12px] text-[var(--on-text-muted)] mb-5">
        Branching conversations: send a message with buttons, contacts tap to choose their path. Start flows from the inbox, campaigns, automations, or inbound keywords.
      </p>

      <InboundRoutingCard flows={items} />

      {showCreate && (
        <div className="mb-4 flex items-center gap-2 p-3 border border-[var(--on-border)] rounded bg-[var(--on-surface)]">
          <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()}
            placeholder="Flow name (e.g. Main menu)…" className="flex-1 px-2.5 py-1.5 text-[13px] rounded border border-[var(--on-border)] bg-[var(--on-page-bg)]" />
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
          No flows yet. Create your first branching WhatsApp conversation.
        </div>
      ) : (
        <div className="border border-[var(--on-border)] rounded overflow-hidden">
          {items.map((f) => (
            <div key={f.id} className="flex items-center gap-3 px-4 py-3 border-b border-[var(--on-border)] last:border-b-0 hover:bg-[var(--on-row-hover)]">
              <button onClick={() => nav(`/admin/crm/whatsapp-flows/${f.id}`)} className="flex-1 text-left">
                <div className="text-[14px] font-medium">{f.name}</div>
                <div className="text-[11px] text-[var(--on-text-muted)]">
                  {(f.nodes || []).length} steps{f.publishedVersion ? ` · v${f.publishedVersion}` : ""}
                </div>
              </button>
              <span className={`text-[11px] px-2 py-0.5 rounded ${STATUS_STYLE[f.status] || ""}`}>{f.status}</span>
              <button onClick={() => toggle(f)} title={f.status === "published" ? "Pause" : "Publish"} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]">
                {f.status === "published" ? <Pause size={15} /> : <Play size={15} />}
              </button>
              {f.status === "draft" && (
                <button onClick={() => remove(f)} title="Delete draft" className="text-[var(--on-text-muted)] hover:text-red-600"><Trash2 size={15} /></button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
