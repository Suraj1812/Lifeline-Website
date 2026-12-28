/**
 * Right-side drawer to configure the selected flow node. Per-type editors with Meta
 * char-limit counters, a buttons/rows editor, template + field pickers, and a
 * "Set as start step" control.
 */
import { useEffect, useState } from "react";
import { Trash2, X, Plus, Flag } from "lucide-react";
import { firestoreWhatsAppTemplatesApi } from "@/services/firestoreWhatsAppTemplates";
import { apiRequest } from "@/services/api";
import { useToast } from "@/contexts/ToastContext";
import type { WhatsAppTemplate } from "@/types/whatsappTemplate";
import { isSendableTemplateCategory } from "@/types/whatsappTemplate";
import { CORE_FIELDS, buildFieldRegistry, type FieldDescriptor } from "@/services/groups/fieldRegistry";
import { firestoreCustomFieldsApi } from "@/services/firestoreCustomFields";
import type { FlowNode, WhatsAppFlow, FlowButton, ListConfig } from "@/types/whatsappFlow";
import { FLOW_LIMITS } from "@/types/whatsappFlow";
import { FLOW_NODE_META } from "./flowNodeCatalog";

interface Props {
  node: FlowNode | null;
  flows: WhatsAppFlow[]; // for jump targets (published, not self)
  currentFlowId: string;
  isStart: boolean;
  onChange: (config: Record<string, unknown>) => void;
  onTitleChange: (title: string) => void;
  onSetStart: () => void;
  onDelete: () => void;
  onClose: () => void;
}

const label = "block text-[11px] font-semibold text-[var(--on-text-muted)] uppercase tracking-wide mb-1";
const input = "w-full px-2.5 py-1.5 text-[13px] rounded border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)]";
const newId = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;

function Counter({ value, max }: { value: string | undefined; max: number }) {
  const len = (value || "").length;
  return <span className={`text-[10px] ${len > max ? "text-red-500 font-semibold" : "text-[var(--on-text-muted)]"}`}>{len}/{max}</span>;
}

function LimitedInput({ value, max, onChange, placeholder, textarea }: { value: string; max: number; onChange: (v: string) => void; placeholder?: string; textarea?: boolean }) {
  return (
    <div>
      {textarea ? (
        <textarea className={`${input} min-h-[70px]`} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className={input} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
      <div className="text-right"><Counter value={value} max={max} /></div>
    </div>
  );
}

/** Buttons editor (message-buttons / template-start) — ≤3, 20-char titles. */
function ButtonsEditor({ buttons, onChange, max = FLOW_LIMITS.MAX_BUTTONS }: { buttons: FlowButton[]; onChange: (b: FlowButton[]) => void; max?: number }) {
  return (
    <div className="space-y-2">
      {buttons.map((b, i) => (
        <div key={b.id} className="flex gap-2 items-center">
          <div className="flex-1">
            <input
              className={input}
              value={b.title}
              placeholder={`Button ${i + 1} text…`}
              onChange={(e) => onChange(buttons.map((x, xi) => (xi === i ? { ...x, title: e.target.value } : x)))}
            />
            <div className="text-right"><Counter value={b.title} max={FLOW_LIMITS.BUTTON_TITLE_MAX} /></div>
          </div>
          <button onClick={() => onChange(buttons.filter((_, xi) => xi !== i))} className="text-[var(--on-text-muted)] hover:text-red-500 pb-4">
            <X size={14} />
          </button>
        </div>
      ))}
      {buttons.length < max && (
        <button onClick={() => onChange([...buttons, { id: newId("btn"), title: "" }])} className="flex items-center gap-1 text-[12px] text-[var(--on-blue)] hover:underline">
          <Plus size={13} /> Add button ({buttons.length}/{max})
        </button>
      )}
    </div>
  );
}

export default function FlowNodeDrawer({ node, flows, currentFlowId, isStart, onChange, onTitleChange, onSetStart, onDelete, onClose }: Props) {
  const [templates, setTemplates] = useState<WhatsAppTemplate[] | null>(null);
  const [fields, setFields] = useState<FieldDescriptor[]>(CORE_FIELDS);
  const [submittingTpl, setSubmittingTpl] = useState(false);
  const { success: toastOk, error: toastErr } = useToast();

  useEffect(() => {
    let alive = true;
    // MARKETING templates excluded — Meta doesn't deliver them to US numbers (Apr 2025 pause).
    firestoreWhatsAppTemplatesApi.list().then((t) => alive && setTemplates(t.filter((x) => isSendableTemplateCategory(x.category)))).catch(() => alive && setTemplates([]));
    firestoreCustomFieldsApi.list().then((cf) => alive && setFields(buildFieldRegistry(cf))).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const reloadTemplates = () =>
    firestoreWhatsAppTemplatesApi.list().then((t) => setTemplates(t.filter((x) => isSendableTemplateCategory(x.category)))).catch(() => setTemplates([]));

  // Submit a flow's first-message template to Meta right here — no need to leave the builder.
  const submitTemplateForApproval = async (tplId: string) => {
    setSubmittingTpl(true);
    try {
      await apiRequest(`/whatsapp/templates/${tplId}/submit`, { method: "POST", requireAuth: true });
      toastOk("Submitted for approval", "Meta usually reviews within a few hours — the status here updates automatically.");
      await reloadTemplates();
    } catch (e) {
      toastErr("Couldn't submit", e instanceof Error ? e.message : undefined);
    } finally {
      setSubmittingTpl(false);
    }
  };

  if (!node) return null;
  const meta = FLOW_NODE_META[node.type];
  const c = node.config || {};
  const set = (patch: Record<string, unknown>) => onChange({ ...c, ...patch });
  const stageOptions = fields.find((f) => f.key === "stage")?.options ?? [];
  const publishedFlows = flows.filter((f) => f.status === "published" && f.id !== currentFlowId);

  return (
    <div className="w-[420px] shrink-0 border-l border-[var(--on-border)] bg-[var(--on-page-bg)] h-full overflow-y-auto">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--on-border)] sticky top-0 bg-[var(--on-page-bg)] z-10">
        <span className="text-[13px] font-semibold text-[var(--on-text)]">{meta?.label} settings</span>
        <button onClick={onClose} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]"><X size={16} /></button>
      </div>

      <div className="p-3 space-y-4" key={node.id}>
        <div>
          <span className={label}>Label (internal)</span>
          <input className={input} value={node.title ?? ""} placeholder={meta?.label} onChange={(e) => onTitleChange(e.target.value)} />
        </div>

        {node.type === "template-start" && (() => {
          const selected = (templates || []).find((t) => t.id === String(c.templateId ?? ""));
          const statusMeta: Record<string, { text: string; cls: string }> = {
            APPROVED: { text: "Approved", cls: "text-green-700 bg-green-50 border-green-200" },
            PENDING: { text: "Awaiting Meta review", cls: "text-amber-700 bg-amber-50 border-amber-200" },
            REJECTED: { text: "Rejected by Meta", cls: "text-red-700 bg-red-50 border-red-200" },
            local_draft: { text: "Draft — not submitted", cls: "text-gray-700 bg-gray-50 border-gray-200" },
          };
          return (
          <>
            <div>
              <span className={label}>First message template (a cold contact needs an approved one)</span>
              {templates === null ? (
                <div className={`${input} text-[var(--on-text-muted)]`}>Loading…</div>
              ) : templates.length === 0 ? (
                <div className="text-[12px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                  No templates yet.{" "}
                  <a href="/admin/crm/whatsapp-templates" target="_blank" rel="noopener noreferrer" className="underline font-medium">Create one →</a>
                </div>
              ) : (
                <>
                  <select
                    className={input}
                    value={String(c.templateId ?? "")}
                    onChange={(e) => {
                      const tpl = (templates || []).find((t) => t.id === e.target.value);
                      set({ templateId: e.target.value, templateName: tpl?.name || "" });
                    }}
                  >
                    <option value="">Choose a template…</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {(t.displayName || t.name)}{t.status !== "APPROVED" ? `  •  ${statusMeta[t.status]?.text ?? t.status}` : ""}
                      </option>
                    ))}
                  </select>
                  {selected && (
                    <div className={`mt-2 text-[12px] border rounded p-2 ${statusMeta[selected.status]?.cls ?? "text-gray-700 bg-gray-50 border-gray-200"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{statusMeta[selected.status]?.text ?? selected.status}</span>
                        {(selected.status === "local_draft" || selected.status === "REJECTED") && (
                          <button
                            onClick={() => submitTemplateForApproval(selected.id)}
                            disabled={submittingTpl}
                            className="px-2 py-1 rounded bg-green-500 text-white text-[11px] font-semibold hover:bg-green-600 disabled:opacity-50"
                          >
                            {submittingTpl ? "Submitting…" : "Submit for approval"}
                          </button>
                        )}
                      </div>
                      {selected.status !== "APPROVED" && (
                        <p className="mt-1 opacity-80">Meta must approve this before the flow can open a conversation with a cold contact.</p>
                      )}
                      {selected.status === "REJECTED" && selected.rejectionReason && (
                        <p className="mt-1">Reason: {selected.rejectionReason}</p>
                      )}
                    </div>
                  )}
                  <div className="mt-1.5">
                    <a href="/admin/crm/whatsapp-templates" target="_blank" rel="noopener noreferrer" className="text-[11px] text-[var(--on-blue)] hover:underline">＋ New template</a>
                  </div>
                </>
              )}
            </div>
            <div>
              <span className={label}>Quick-reply buttons (must mirror the template's buttons, in order)</span>
              <ButtonsEditor buttons={(c.buttons as FlowButton[]) || []} onChange={(buttons) => set({ buttons })} />
              <p className="text-[11px] text-[var(--on-text-muted)] mt-1">Each button becomes a branch below. Tapping opens the 24h window and continues the flow.</p>
            </div>
          </>
          );
        })()}

        {node.type === "message-buttons" && (
          <>
            <div>
              <span className={label}>Message</span>
              <LimitedInput value={String(c.bodyText ?? "")} max={FLOW_LIMITS.BODY_MAX} onChange={(v) => set({ bodyText: v })} placeholder="How can we help you today?" textarea />
            </div>
            <div>
              <span className={label}>Header (optional)</span>
              <LimitedInput value={String(c.header ?? "")} max={FLOW_LIMITS.HEADER_MAX} onChange={(v) => set({ header: v })} />
            </div>
            <div>
              <span className={label}>Footer (optional)</span>
              <LimitedInput value={String(c.footer ?? "")} max={FLOW_LIMITS.FOOTER_MAX} onChange={(v) => set({ footer: v })} />
            </div>
            <div>
              <span className={label}>Buttons (each is a branch)</span>
              <ButtonsEditor buttons={(c.buttons as FlowButton[]) || []} onChange={(buttons) => set({ buttons })} />
            </div>
          </>
        )}

        {node.type === "list" && (() => {
          const cfg = c as unknown as ListConfig;
          const rows = (cfg.sections?.[0]?.rows || []);
          const setRows = (r: ListConfig["sections"][0]["rows"]) => set({ sections: [{ ...(cfg.sections?.[0] || {}), rows: r }] });
          return (
            <>
              <div>
                <span className={label}>Message</span>
                <LimitedInput value={String(c.bodyText ?? "")} max={FLOW_LIMITS.BODY_MAX} onChange={(v) => set({ bodyText: v })} textarea />
              </div>
              <div>
                <span className={label}>List button label</span>
                <LimitedInput value={String(c.buttonLabel ?? "")} max={FLOW_LIMITS.LIST_BUTTON_LABEL_MAX} onChange={(v) => set({ buttonLabel: v })} placeholder="View options" />
              </div>
              <div>
                <span className={label}>Options (each is a branch, max {FLOW_LIMITS.LIST_ROWS_MAX})</span>
                <div className="space-y-2">
                  {rows.map((r, i) => (
                    <div key={r.id} className="border border-[var(--on-border)] rounded p-2 space-y-1">
                      <div className="flex gap-2 items-center">
                        <input className={input} value={r.title} placeholder={`Option ${i + 1} title…`}
                          onChange={(e) => setRows(rows.map((x, xi) => (xi === i ? { ...x, title: e.target.value } : x)))} />
                        <button onClick={() => setRows(rows.filter((_, xi) => xi !== i))} className="text-[var(--on-text-muted)] hover:text-red-500"><X size={14} /></button>
                      </div>
                      <div className="flex justify-between items-center">
                        <input className={`${input} text-[11px]`} value={r.description || ""} placeholder="Description (optional)…"
                          onChange={(e) => setRows(rows.map((x, xi) => (xi === i ? { ...x, description: e.target.value } : x)))} />
                      </div>
                      <div className="text-right text-[10px] text-[var(--on-text-muted)]">
                        title <Counter value={r.title} max={FLOW_LIMITS.LIST_ROW_TITLE_MAX} /> · desc <Counter value={r.description} max={FLOW_LIMITS.LIST_ROW_DESC_MAX} />
                      </div>
                    </div>
                  ))}
                  {rows.length < FLOW_LIMITS.LIST_ROWS_MAX && (
                    <button onClick={() => setRows([...rows, { id: newId("row"), title: "" }])} className="flex items-center gap-1 text-[12px] text-[var(--on-blue)] hover:underline">
                      <Plus size={13} /> Add option ({rows.length}/{FLOW_LIMITS.LIST_ROWS_MAX})
                    </button>
                  )}
                </div>
              </div>
            </>
          );
        })()}

        {node.type === "text-capture" && (
          <>
            <div>
              <span className={label}>Question to ask</span>
              <LimitedInput value={String(c.promptText ?? "")} max={FLOW_LIMITS.BODY_MAX} onChange={(v) => set({ promptText: v })} placeholder="What's your name?" textarea />
            </div>
            <div>
              <span className={label}>Save the reply to</span>
              <select className={input} value={String(c.saveToField ?? "")} onChange={(e) => set({ saveToField: e.target.value })}>
                <option value="">Choose a field…</option>
                {fields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
            </div>
          </>
        )}

        {node.type === "send-text" && (
          <div>
            <span className={label}>Message</span>
            <LimitedInput value={String(c.bodyText ?? "")} max={4096} onChange={(v) => set({ bodyText: v })} textarea />
          </div>
        )}

        {node.type === "crm-action" && (
          <>
            <div>
              <span className={label}>Add tags (comma-separated)</span>
              <input className={input} value={((c.addTags as string[]) || []).join(", ")}
                onChange={(e) => set({ addTags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })} />
            </div>
            <div>
              <span className={label}>Remove tags (comma-separated)</span>
              <input className={input} value={((c.removeTags as string[]) || []).join(", ")}
                onChange={(e) => set({ removeTags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })} />
            </div>
            <div>
              <span className={label}>Move to stage</span>
              <select className={input} value={String(c.setStage ?? "")} onChange={(e) => set({ setStage: e.target.value })}>
                <option value="">Don't change</option>
                {stageOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-[13px] text-[var(--on-text)]">
              <input type="checkbox" checked={c.notifyStaff === true} onChange={(e) => set({ notifyStaff: e.target.checked })} />
              Notify the team
            </label>
          </>
        )}

        {node.type === "jump" && (
          <div>
            <span className={label}>Continue in flow</span>
            <select className={input} value={String(c.targetFlowId ?? "")} onChange={(e) => set({ targetFlowId: e.target.value })}>
              <option value="">Choose a published flow…</option>
              {publishedFlows.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
        )}

        {node.type === "handoff" && (
          <p className="text-[12px] text-[var(--on-text-muted)]">The bot stops here, the conversation is flagged for your team, and staff are notified. Staff can re-enable the bot from the inbox.</p>
        )}
        {node.type === "end" && <p className="text-[12px] text-[var(--on-text-muted)]">The flow ends here. Old menus stay tappable — a tap re-enters at that branch.</p>}

        <div className="flex items-center gap-3 pt-2 border-t border-[var(--on-border)]">
          {!isStart && node.type !== "handoff" && node.type !== "end" && (
            <button onClick={onSetStart} className="flex items-center gap-1.5 text-[12px] text-[var(--on-blue)] hover:underline">
              <Flag size={13} /> Set as start step
            </button>
          )}
          <button onClick={onDelete} className="flex items-center gap-1.5 text-[12px] text-red-600 hover:text-red-700 ml-auto">
            <Trash2 size={14} /> Delete step
          </button>
        </div>
      </div>
    </div>
  );
}
