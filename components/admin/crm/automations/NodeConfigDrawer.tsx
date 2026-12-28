/**
 * Right-side drawer to configure the selected automation node. Plain-English UX — triggers use
 * explicit From→To / field / tag / form dropdowns; filters and if/then steps use the full nested
 * ALL/ANY condition editor (CriteriaEditor), which keeps every stored condition. Send-email
 * picks a real template.
 *
 * The field list (`fields`) is the FULL registry (curated core + the workspace's custom fields),
 * passed down from the canvas so custom fields like "Health Condition" / custom statuses appear.
 */
import { useEffect, useState, type ReactNode } from "react";
import type { FieldDescriptor } from "@/services/groups/fieldRegistry";
import { firestoreEmailTemplatesApi } from "@/services/firestoreEmailTemplates";
import type { EmailTemplate } from "@/types/emailTemplate";
import type { AutomationNode, TriggerType } from "@/types/automationGraph";
import {
  NODE_META, TRIGGER_TYPES, COMING_SOON_NODE_TYPES, COMING_SOON_TRIGGER_TYPES, FIELD_UPDATED_BLACKLIST, triggerOptions,
} from "./nodeCatalog";
import CriteriaEditor from "./CriteriaEditor";
import FormTriggerPicker from "./FormTriggerPicker";
import { NotifyStaffConfig, SendSmsConfig } from "./MessageActionConfigs";
import { asGroup } from "./criteria";
import { triggerTypesOf, withTriggerFields } from "./triggerFields";
import { Trash2, X, Eye, Send } from "lucide-react";
import EmailTemplatePreview from "@/components/admin/email/EmailTemplatePreview";
import { sendTestEmail } from "@/services/emailService";
import { sendWhatsAppTest } from "@/services/whatsappService";

/** Sample merge values used when previewing/test-sending from the builder. */
const SAMPLE_VARS: Record<string, string> = { firstName: "Aditya", lastName: "Sankhla", email: "test@example.com" };

/** Small centered modal used for message previews. */
function PreviewModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
      <div className="relative z-10 w-full max-w-2xl max-h-[85vh] overflow-auto bg-[var(--on-page-bg)] rounded-xl border border-[var(--on-border)] shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--on-border)] sticky top-0 bg-[var(--on-page-bg)]">
          <span className="text-[13px] font-semibold text-[var(--on-text)]">{title}</span>
          <button onClick={onClose} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]" aria-label="Close"><X size={16} /></button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

const smallBtn = "inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] rounded border border-[var(--on-border)] text-[var(--on-text)] hover:bg-[var(--on-row-hover)] disabled:opacity-50 disabled:cursor-default";

interface Props {
  node: AutomationNode | null;
  allNodes: AutomationNode[];
  fields: FieldDescriptor[];
  onChange: (config: Record<string, unknown>) => void;
  onTitleChange: (title: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

const label = "block text-[11px] font-semibold text-[var(--on-text-muted)] uppercase tracking-wide mb-1";
const input = "w-full px-2.5 py-1.5 text-[13px] rounded border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)]";

const fieldByKey = (fields: FieldDescriptor[], key: string) => fields.find((f) => f.key === key);

/** Fields whose change can fire "Field updated": not server-blacklisted and not a list/array. */
const fieldsThatCanFire = (fields: FieldDescriptor[]) =>
  fields.filter((f) => !FIELD_UPDATED_BLACKLIST.has(f.key) && f.type !== "tags" && f.type !== "multiselect");

/** Field picker grouped by section (so "Custom Fields" cluster at the bottom). */
function FieldSelect({ fields, value, onChange, placeholder, id }: { fields: FieldDescriptor[]; value: string; onChange: (v: string) => void; placeholder: string; id?: string; }) {
  const sections: { section: string; items: FieldDescriptor[] }[] = [];
  for (const f of fields) {
    let s = sections.find((x) => x.section === f.section);
    if (!s) { s = { section: f.section, items: [] }; sections.push(s); }
    s.items.push(f);
  }
  return (
    <select id={id} className={input} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {sections.map((s) => (
        <optgroup key={s.section} label={s.section}>
          {s.items.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

/** A value editor that renders a dropdown for select fields, else a text input. */
function ValueInput({ fields, fieldKey, value, onChange, placeholder = "value…", anyLabel }: { fields: FieldDescriptor[]; fieldKey: string; value: string; onChange: (v: string) => void; placeholder?: string; anyLabel?: string; }) {
  const f = fieldByKey(fields, fieldKey);
  if (f?.options && f.options.length > 0) {
    return (
      <select className={input} value={value} onChange={(e) => onChange(e.target.value)}>
        {anyLabel !== undefined && <option value="">{anyLabel}</option>}
        {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  return <input className={input} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

/** Send-email config: pick a real email template from a dropdown (loads once). */
function SendEmailConfig({ config, set }: { config: Record<string, unknown>; set: (patch: Record<string, unknown>) => void; }) {
  const [templates, setTemplates] = useState<EmailTemplate[] | null>(null);
  // Custom mode = inline subject/body (how automations migrated from the legacy builder store
  // their emails). Template mode references the shared email-templates library.
  const isCustom = !config.templateId && (!!config.subject || !!config.body);
  const [mode, setMode] = useState<"template" | "custom">(isCustom ? "custom" : "template");
  const [preview, setPreview] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    firestoreEmailTemplatesApi.list().then((t) => { if (alive) setTemplates(t); }).catch(() => { if (alive) setTemplates([]); });
    return () => { alive = false; };
  }, []);

  // Resolve the subject/body to preview or test-send (custom = inline; template = the chosen template).
  const tpl = mode === "template" ? (templates || []).find((t) => t.id === config.templateId) : null;
  const subject = mode === "custom" ? String(config.subject ?? "") : (tpl?.subject ?? "");
  const body = mode === "custom" ? String(config.body ?? "") : (tpl?.htmlBody || tpl?.body || "");
  const canSend = !!(subject || body);

  const doTest = async () => {
    if (!testEmail.trim() || !canSend) return;
    setSending(true); setTestMsg(null);
    try {
      const res = await sendTestEmail({ to: testEmail.trim(), subject, body });
      setTestMsg(res.success ? "✓ Test email sent" : `Failed: ${res.error || "unknown error"}`);
    } catch (e) {
      setTestMsg(`Failed: ${e instanceof Error ? e.message : "error"}`);
    } finally { setSending(false); }
  };

  return (
    <div className="space-y-3">
      <div>
        <span className={label}>Email type</span>
        <select className={input} value={String(config.category ?? "marketing")} onChange={(e) => set({ category: e.target.value })}>
          <option value="marketing">Marketing (stops if they unsubscribe)</option>
          <option value="program">Program (for a program they joined)</option>
        </select>
      </div>
      <div>
        <span className={label}>Email content</span>
        <select className={input} value={mode} onChange={(e) => {
          const m = e.target.value as "template" | "custom";
          setMode(m);
          if (m === "custom") set({ templateId: "" });
        }}>
          <option value="template">Use a saved template</option>
          <option value="custom">Write a custom message</option>
        </select>
      </div>
      {mode === "template" ? (
        templates === null ? (
          <div className={`${input} text-[var(--on-text-muted)]`}>Loading templates…</div>
        ) : templates.length === 0 ? (
          <div className="text-[12px] text-[var(--on-text-muted)]">No email templates found. Create one under CRM → Email templates first.</div>
        ) : (
          <select className={input} value={String(config.templateId ?? "")} onChange={(e) => set({ templateId: e.target.value, subject: "", body: "" })}>
            <option value="">Choose a template…</option>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subject ? ` — ${t.subject}` : ""}</option>)}
          </select>
        )
      ) : (
        <>
          <div>
            <span className={label}>Subject</span>
            <input className={input} value={String(config.subject ?? "")} placeholder="✨ Welcome, {{firstName}}!"
              onChange={(e) => set({ subject: e.target.value })} />
          </div>
          <div>
            <span className={label}>Body (HTML or text; {"{{firstName}}"} etc. supported)</span>
            <textarea className={`${input} min-h-[140px] font-mono text-[12px]`} value={String(config.body ?? "")}
              onChange={(e) => set({ body: e.target.value })} />
          </div>
        </>
      )}

      {/* Preview + Test send */}
      <div className="pt-3 border-t border-[var(--on-border)] space-y-2">
        <div className="flex items-center gap-2">
          <button type="button" className={smallBtn} disabled={!canSend} onClick={() => setPreview(true)}>
            <Eye size={13} /> Preview
          </button>
        </div>
        <div className="flex items-center gap-2">
          <input className={input} type="email" placeholder="you@example.com" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} />
          <button type="button" className={smallBtn} disabled={!canSend || sending || !testEmail.trim()} onClick={doTest}>
            <Send size={13} /> {sending ? "Sending…" : "Test send"}
          </button>
        </div>
        {testMsg && <p className={`text-[11px] ${testMsg.startsWith("✓") ? "text-green-600" : "text-red-600"}`}>{testMsg}</p>}
      </div>

      {preview && (
        <PreviewModal title="Email preview" onClose={() => setPreview(false)}>
          <div className="mb-2 text-[13px] font-semibold text-[var(--on-text)]">
            {subject.replace(/\{\{\s*firstName\s*\}\}/gi, SAMPLE_VARS.firstName) || "(no subject)"}
          </div>
          <EmailTemplatePreview subject={subject} body={body} htmlBody={body} isHtml testValues={SAMPLE_VARS} />
        </PreviewModal>
      )}
    </div>
  );
}

/** Send-WhatsApp config: an APPROVED template or a published conversation flow. */
function SendWhatsAppConfig({ config, set }: { config: Record<string, unknown>; set: (patch: Record<string, unknown>) => void; }) {
  const [templates, setTemplates] = useState<Array<{ id: string; name: string; displayName?: string; status: string; category?: string; bodyText?: string; headerText?: string; footerText?: string }> | null>(null);
  const [flows, setFlows] = useState<Array<{ id: string; name: string; status: string }> | null>(null);
  const mode = config.mode === "flow" ? "flow" : "template";
  const [preview, setPreview] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    import("@/services/firestoreWhatsAppTemplates").then(({ firestoreWhatsAppTemplatesApi }) =>
      firestoreWhatsAppTemplatesApi.list().then((t) => alive && setTemplates(t as never)).catch(() => alive && setTemplates([]))
    );
    import("@/services/whatsappFlowsApi").then(({ whatsappFlowsApi }) =>
      whatsappFlowsApi.list().then((r) => alive && setFlows((r.items || []) as never)).catch(() => alive && setFlows([]))
    );
    return () => { alive = false; };
  }, []);

  // MARKETING excluded — Meta doesn't deliver marketing templates to US numbers (Apr 2025 pause).
  const approved = (templates || []).filter((t) => t.status === "APPROVED" && t.category !== "MARKETING");
  const published = (flows || []).filter((f) => f.status === "published");
  const selectedTpl = approved.find((t) => t.id === config.templateId);
  const sub = (s: string) => s.replace(/\{\{\s*firstName\s*\}\}/gi, SAMPLE_VARS.firstName);
  const canTest = mode === "template" ? !!config.templateId : !!config.flowId;

  const doTest = async () => {
    if (!testPhone.trim() || !canTest) return;
    setSending(true); setTestMsg(null);
    try {
      if (mode === "flow") {
        const { whatsappFlowsApi } = await import("@/services/whatsappFlowsApi");
        const r = await whatsappFlowsApi.test(String(config.flowId), testPhone.trim());
        setTestMsg(r.success ? "✓ Test flow sent" : `Failed: ${r.message || "unknown error"}`);
      } else {
        const r = await sendWhatsAppTest({ phone: testPhone.trim(), templateId: String(config.templateId), parameters: SAMPLE_VARS });
        setTestMsg(r.success ? "✓ Test message sent" : `Failed: ${r.error || "unknown error"}`);
      }
    } catch (e) {
      setTestMsg(`Failed: ${e instanceof Error ? e.message : "error"}`);
    } finally { setSending(false); }
  };

  return (
    <div className="space-y-3">
      <div>
        <span className={label}>Send</span>
        <select className={input} value={mode} onChange={(e) => set({ mode: e.target.value })}>
          <option value="template">A single template message</option>
          <option value="flow">A conversation flow (branching buttons)</option>
        </select>
      </div>
      {mode === "template" ? (
        <div>
          <span className={label}>Approved template</span>
          {templates === null ? (
            <div className={`${input} text-[var(--on-text-muted)]`}>Loading…</div>
          ) : (
            <select className={input} value={String(config.templateId ?? "")} onChange={(e) => set({ templateId: e.target.value })}>
              <option value="">Choose a template…</option>
              {approved.map((t) => <option key={t.id} value={t.id}>{t.displayName || t.name}</option>)}
            </select>
          )}
          {!config.templateId && <p className="text-[11px] text-red-600 mt-1">Choose a template. This step needs one.</p>}
        </div>
      ) : (
        <div>
          <span className={label}>Published flow</span>
          {flows === null ? (
            <div className={`${input} text-[var(--on-text-muted)]`}>Loading…</div>
          ) : (
            <select className={input} value={String(config.flowId ?? "")} onChange={(e) => set({ flowId: e.target.value })}>
              <option value="">Choose a flow…</option>
              {published.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          )}
          {!config.flowId && <p className="text-[11px] text-red-600 mt-1">Choose a flow. This step needs one.</p>}
          <p className="text-[11px] text-[var(--on-text-muted)] mt-1">Cold contacts require the flow to start with a Template start step.</p>
        </div>
      )}

      {/* Preview + Test send */}
      <div className="pt-3 border-t border-[var(--on-border)] space-y-2">
        {mode === "template" && (
          <button type="button" className={smallBtn} disabled={!selectedTpl} onClick={() => setPreview(true)}>
            <Eye size={13} /> Preview
          </button>
        )}
        <div className="flex items-center gap-2">
          <input className={input} type="tel" placeholder="+1 309 555 0100" value={testPhone} onChange={(e) => setTestPhone(e.target.value)} />
          <button type="button" className={smallBtn} disabled={!canTest || sending || !testPhone.trim()} onClick={doTest}>
            <Send size={13} /> {sending ? "Sending…" : "Test send"}
          </button>
        </div>
        <p className="text-[11px] text-[var(--on-text-muted)]">Sends to the test number now (a 24-hour window must be open for flows).</p>
        {testMsg && <p className={`text-[11px] ${testMsg.startsWith("✓") ? "text-green-600" : "text-red-600"}`}>{testMsg}</p>}
      </div>

      {preview && selectedTpl && (
        <PreviewModal title="WhatsApp preview" onClose={() => setPreview(false)}>
          <div className="max-w-sm mx-auto rounded-lg bg-[#e5ddd5] p-3">
            <div className="rounded-lg bg-white shadow px-3 py-2 text-[13px] text-gray-900 whitespace-pre-wrap break-words">
              {selectedTpl.headerText && <div className="font-semibold mb-1">{sub(selectedTpl.headerText)}</div>}
              <div>{sub(selectedTpl.bodyText || "(no body)")}</div>
              {selectedTpl.footerText && <div className="text-[11px] text-gray-500 mt-1">{sub(selectedTpl.footerText)}</div>}
            </div>
          </div>
        </PreviewModal>
      )}
    </div>
  );
}

/** Natural-language config for the chosen trigger. */
function TriggerConfig({ fields, config, set }: { fields: FieldDescriptor[]; config: Record<string, unknown>; set: (patch: Record<string, unknown>) => void; }) {
  const tt = String(config.triggerType ?? "");
  const c = config;
  const fieldKey = String(c.fieldKey ?? "");
  const stageOptions = fieldByKey(fields, "stage")?.options ?? [];

  return (
    <div className="space-y-3">
      {tt === "stage-changed" && (
        <div>
          <span className={label}>Stage changes…</span>
          <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
            <select className={input} value={String(c.fromStage ?? "")} onChange={(e) => set({ fromStage: e.target.value })}>
              <option value="">Any stage</option>
              {stageOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <span className="text-[12px] text-[var(--on-text-muted)]">→</span>
            <select className={input} value={String(c.toStage ?? "")} onChange={(e) => set({ toStage: e.target.value })}>
              <option value="">Any stage</option>
              {stageOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <p className="text-[11px] text-[var(--on-text-muted)] mt-1">From → To. Leave a side on <b>Any</b> to ignore it.</p>
        </div>
      )}

      {tt === "field-updated" && (
        <div className="space-y-2">
          <div>
            <label htmlFor="trigger-field-updated-key" className={label}>When this field changes</label>
            <FieldSelect
              id="trigger-field-updated-key"
              fields={(() => {
                const canFire = fieldsThatCanFire(fields);
                // An old trigger on a field that can't fire still shows, so the admin sees why.
                if (!fieldKey || canFire.some((f) => f.key === fieldKey)) return canFire;
                const cur = fieldByKey(fields, fieldKey);
                return [{ key: fieldKey, label: `${cur?.label ?? fieldKey} (never fires, pick another)`, type: "text" as const, section: "Current" }, ...canFire];
              })()}
              value={fieldKey}
              onChange={(v) => set({ fieldKey: v, fromValue: "", toValue: "" })}
              placeholder="Choose a field… (Health Condition, …)"
            />
            {!fieldKey && <p className="text-[11px] text-red-600 mt-1">Choose a field. This trigger needs one before you can save or publish.</p>}
          </div>
          {fieldKey && (
            <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
              <ValueInput fields={fields} fieldKey={fieldKey} value={String(c.fromValue ?? "")} onChange={(v) => set({ fromValue: v })} placeholder="Any" anyLabel="Any" />
              <span className="text-[12px] text-[var(--on-text-muted)]">→</span>
              <ValueInput fields={fields} fieldKey={fieldKey} value={String(c.toValue ?? "")} onChange={(v) => set({ toValue: v })} placeholder="Any" anyLabel="Any" />
            </div>
          )}
          <p className="text-[11px] text-[var(--on-text-muted)] mt-1">From → To. For Stage, use the “Stage changed” trigger.</p>
        </div>
      )}

      {(tt === "tag-added" || tt === "tag-removed") && (
        <div>
          <span className={label}>{tt === "tag-added" ? "When this tag is added" : "When this tag is removed"}</span>
          <input className={input} value={String(c.tag ?? "")} placeholder="any tag…" onChange={(e) => set({ tag: e.target.value })} />
        </div>
      )}

      {tt === "page-visited" && (
        <div>
          <span className={label}>When the page URL contains</span>
          <input className={input} value={String(c.urlContains ?? "")} placeholder="/pricing" onChange={(e) => set({ urlContains: e.target.value })} />
        </div>
      )}

      {["lead-created", "booking-created"].includes(tt) && (
        <p className="text-[12px] text-[var(--on-text-muted)]">Fires for every {TRIGGER_TYPES.find((t) => t.value === tt)?.label.toLowerCase()}.</p>
      )}

      {tt === "form-submitted" && (c.criteria == null || asGroup(c.criteria)) ? (
        <FormTriggerPicker fields={fields} criteria={asGroup(c.criteria)} onChange={(crit) => set({ criteria: crit })} />
      ) : (
        <div>
          <span className={label}>And only if</span>
          <CriteriaEditor fields={withTriggerFields(fields, [tt])} criteria={c.criteria} onChange={(crit) => set({ criteria: crit })} />
        </div>
      )}
    </div>
  );
}

export default function NodeConfigDrawer({ node, allNodes, fields, onChange, onTitleChange, onDelete, onClose }: Props) {
  if (!node) return null;
  const meta = NODE_META[node.type];
  const c = node.config || {};
  const set = (patch: Record<string, unknown>) => onChange({ ...c, ...patch });
  const stageOptions = fieldByKey(fields, "stage")?.options ?? [];
  // Condition rows need room for field / operator / value side by side.
  const wide = node.type === "trigger" || node.type === "condition" || node.type === "goal";
  const triggerComingSoon = node.type === "trigger" && COMING_SOON_TRIGGER_TYPES.has(c.triggerType as TriggerType);

  return (
    <div className={`${wide ? "w-[560px]" : "w-[440px]"} shrink-0 border-l border-[var(--on-border)] bg-[var(--on-page-bg)] h-full overflow-y-auto`}>
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--on-border)] sticky top-0 bg-[var(--on-page-bg)] z-10">
        <span className="text-[13px] font-semibold text-[var(--on-text)]">{meta?.label} settings</span>
        <button onClick={onClose} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]"><X size={16} /></button>
      </div>

      <div className="p-3 space-y-4" key={node.id}>
        <div>
          <span className={label}>Label</span>
          <input className={input} value={node.title ?? ""} placeholder={meta?.label} onChange={(e) => onTitleChange(e.target.value)} />
        </div>

        {meta?.gated && !COMING_SOON_NODE_TYPES.has(node.type) && (
          <div className="text-[12px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
            This channel isn't live yet. The node will block publishing until it ships.
          </div>
        )}

        {(COMING_SOON_NODE_TYPES.has(node.type) || triggerComingSoon) && (
          <div className="text-[12px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
            Coming soon. This {node.type === "trigger" ? "trigger" : "step"} is not available yet, so the automation can't be published while it is here.
          </div>
        )}

        {node.type === "trigger" && (
          <>
            <div>
              <span className={label}>Start this automation when</span>
              <select className={input} value={String(c.triggerType ?? "")} onChange={(e) => set({ triggerType: e.target.value })}>
                <option value="">Choose a trigger…</option>
                {triggerOptions(String(c.triggerType ?? "")).map((t) => (
                  <option key={t.value} value={t.value} disabled={t.comingSoon}>{t.label}{t.comingSoon ? " (coming soon)" : ""}</option>
                ))}
              </select>
            </div>
            {c.triggerType ? <TriggerConfig fields={fields} config={c} set={set} /> : null}
          </>
        )}

        {node.type === "goal" && (
          <>
            <div>
              <span className={label}>Watch for</span>
              <select className={input} value={String(c.watchTrigger ?? "")} onChange={(e) => set({ watchTrigger: e.target.value })}>
                <option value="">Choose an event…</option>
                {triggerOptions(String(c.watchTrigger ?? "")).map((t) => (
                  <option key={t.value} value={t.value} disabled={t.comingSoon}>{t.label}{t.comingSoon ? " (coming soon)" : ""}</option>
                ))}
              </select>
            </div>
            <div>
              <span className={label}>When achieved</span>
              <select className={input} value={String(c.move ?? "move")} onChange={(e) => set({ move: e.target.value })}>
                <option value="move">Move here (skip ahead)</option>
                <option value="add-again">Add here again (keep existing)</option>
                <option value="ignore">Ignore</option>
              </select>
            </div>
            <div>
              <span className={label}>Who can achieve this</span>
              <select className={input} value={String(c.scope ?? "this-map")} onChange={(e) => set({ scope: e.target.value })}>
                <option value="this-map">Contacts on this automation</option>
                <option value="any-contact">Any contact (entry point)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-[13px] text-[var(--on-text)]">
              <input type="checkbox" checked={c.achieveOnce !== false} onChange={(e) => set({ achieveOnce: e.target.checked })} />
              Achieve only once
            </label>
            <div>
              <span className={label}>Only when the contact matches</span>
              <CriteriaEditor fields={fields} criteria={c.criteria} onChange={(crit) => set({ criteria: crit })} />
            </div>
          </>
        )}

        {node.type === "send-email" && <SendEmailConfig config={c} set={set} />}

        {node.type === "send-whatsapp" && <SendWhatsAppConfig config={c} set={set} />}

        {node.type === "send-sms" && <SendSmsConfig config={c} set={set} />}

        {node.type === "notify-staff" && <NotifyStaffConfig config={c} set={set} />}

        {(node.type === "add-tag" || node.type === "remove-tag") && (
          <div>
            <span className={label}>Tag</span>
            <input className={input} value={String(c.tag ?? "")} onChange={(e) => set({ tag: e.target.value })} />
          </div>
        )}

        {node.type === "change-stage" && (
          <div>
            <span className={label}>Move to stage</span>
            <select className={input} value={String(c.stage ?? "")} onChange={(e) => set({ stage: e.target.value })}>
              <option value="">Choose a stage…</option>
              {stageOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        )}

        {node.type === "change-field" && (
          <>
            <div>
              <span className={label}>Field to change</span>
              <FieldSelect fields={fields} value={String(c.fieldKey ?? "")} onChange={(v) => set({ fieldKey: v, value: "" })} placeholder="Choose a field…" />
            </div>
            {c.fieldKey ? (
              <div>
                <span className={label}>Set value to</span>
                <ValueInput fields={fields} fieldKey={String(c.fieldKey)} value={String(c.value ?? "")} onChange={(v) => set({ value: v })} />
              </div>
            ) : null}
          </>
        )}

        {node.type === "assign-to" && (
          <div>
            <span className={label}>Assignee (admin UID)</span>
            <input className={input} value={String(c.assigneeUid ?? "")} onChange={(e) => set({ assigneeUid: e.target.value })} />
          </div>
        )}

        {node.type === "wait" && (
          <>
            <div>
              <span className={label}>Wait mode</span>
              <select className={input} value={String(c.mode ?? "duration")} onChange={(e) => set(e.target.value === "relative-to-field"
                // Save the defaults the form shows (07:00, contact's timezone), so the engine never falls back to midnight.
                ? { mode: e.target.value, timeOfDayMinutes: c.timeOfDayMinutes ?? 420, offsetDays: c.offsetDays ?? 0, timezone: c.timezone ?? "contact", ifPast: c.ifPast ?? "skip" }
                : e.target.value === "until-date"
                  ? { mode: e.target.value, timeOfDayMinutes: c.timeOfDayMinutes ?? 420 }
                  : { mode: e.target.value })}>
                <option value="duration">For a duration</option>
                <option value="until-date">Until a date</option>
                <option value="relative-to-field">Days from a date on the contact</option>
              </select>
            </div>
            {(c.mode ?? "duration") === "duration" ? (
              <div>
                <span className={label}>Minutes</span>
                <input type="number" min={1} className={input} value={Number(c.minutes ?? 60)} onChange={(e) => set({ minutes: parseInt(e.target.value, 10) || 0 })} />
              </div>
            ) : c.mode === "relative-to-field" ? (
              <>
                <div>
                  <span className={label}>Date field</span>
                  <FieldSelect fields={fields} value={String(c.fieldName ?? "")} onChange={(v) => set({ fieldName: v })} placeholder="Choose a date field… (e.g. Program start date)" />
                </div>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <span className={label}>Days after (− before)</span>
                    <input type="number" className={input} value={Number(c.offsetDays ?? 0)} onChange={(e) => set({ offsetDays: parseInt(e.target.value, 10) || 0 })} />
                  </div>
                  <div className="flex-1">
                    <span className={label}>At (contact's time)</span>
                    <input
                      type="time"
                      className={input}
                      value={(() => { const m = Number(c.timeOfDayMinutes ?? 420); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; })()}
                      onChange={(e) => { const [h, mi] = e.target.value.split(":").map((x) => parseInt(x, 10)); set({ timeOfDayMinutes: (h || 0) * 60 + (mi || 0) }); }}
                    />
                  </div>
                </div>
                <div>
                  <span className={label}>Timezone</span>
                  <select className={input} value={String(c.timezone ?? "contact")} onChange={(e) => set({ timezone: e.target.value })}>
                    <option value="contact">Contact's timezone (default Chicago)</option>
                    <option value="America/Chicago">Chicago</option>
                    <option value="America/New_York">New York</option>
                    <option value="America/Los_Angeles">Los Angeles</option>
                    <option value="Asia/Kolkata">India</option>
                  </select>
                </div>
                <div>
                  <span className={label}>If that time has already passed</span>
                  <select className={input} value={String(c.ifPast ?? "skip")} onChange={(e) => set({ ifPast: e.target.value })}>
                    <option value="skip">Skip the next email</option>
                    <option value="now">Send it now</option>
                  </select>
                </div>
                <div>
                  <span className={label}>If that time is still ahead</span>
                  <select className={input} value={String(c.ifFuture ?? "wait")} onChange={(e) => set({ ifFuture: e.target.value })}>
                    <option value="wait">Wait until then</option>
                    <option value="continue">Don't wait (only check it hasn't passed)</option>
                  </select>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label htmlFor="wait-until-date" className={label}>Until (date)</label>
                    <input id="wait-until-date" type="date" className={input} value={String(c.untilDate ?? "")} onChange={(e) => set({ untilDate: e.target.value })} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="wait-until-time" className={label}>At</label>
                    <input
                      id="wait-until-time"
                      type="time"
                      className={input}
                      value={(() => { const m = Number(c.timeOfDayMinutes ?? 420); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; })()}
                      onChange={(e) => { const [h, mi] = e.target.value.split(":").map((x) => parseInt(x, 10)); set({ timeOfDayMinutes: (h || 0) * 60 + (mi || 0) }); }}
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[var(--on-text-muted)]">In the contact's time zone (Chicago if unknown).</p>
              </div>
            )}
          </>
        )}

        {node.type === "webhook" && (
          <>
            <div>
              <span className={label}>URL</span>
              <input className={input} value={String(c.url ?? "")} onChange={(e) => set({ url: e.target.value })} placeholder="https://…" />
            </div>
            <div>
              <span className={label}>Method</span>
              <select className={input} value={String(c.method ?? "POST")} onChange={(e) => set({ method: e.target.value })}>
                <option>POST</option><option>PUT</option>
              </select>
            </div>
          </>
        )}

        {node.type === "condition" && (
          <div>
            <span className={label}>Continue only if</span>
            <CriteriaEditor
              fields={withTriggerFields(fields, triggerTypesOf(allNodes))}
              criteria={c.criteria}
              onChange={(crit) => set({ criteria: crit })}
              addLabel="Add a condition"
            />
          </div>
        )}

        {node.type === "split" && (
          <div>
            <span className={label}>Percent down path A</span>
            <input type="number" min={0} max={100} className={input} value={Number(c.percentA ?? 50)} onChange={(e) => set({ percentA: parseInt(e.target.value, 10) || 0 })} />
          </div>
        )}

        {node.type === "go-to" && (
          <div>
            <span className={label}>Jump to node</span>
            <select className={input} value={String(c.targetNodeId ?? "")} onChange={(e) => set({ targetNodeId: e.target.value })}>
              <option value="">Choose a node…</option>
              {allNodes.filter((n) => n.id !== node.id).map((n) => (
                <option key={n.id} value={n.id}>{n.title || NODE_META[n.type]?.label || n.id}</option>
              ))}
            </select>
          </div>
        )}

        {node.type === "end" && (
          <label className="flex items-center gap-2 text-[13px] text-[var(--on-text)]">
            <input type="checkbox" checked={c.removeFromAutomation === true} onChange={(e) => set({ removeFromAutomation: e.target.checked })} />
            Remove the contact from this automation (Exit)
          </label>
        )}

        <button onClick={onDelete} className="flex items-center gap-1.5 text-[12px] text-red-600 hover:text-red-700 pt-2">
          <Trash2 size={14} /> Delete node
        </button>
      </div>
    </div>
  );
}
