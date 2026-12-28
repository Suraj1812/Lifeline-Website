/**
 * WhatsAppAgentPage — the control room for the WhatsApp AI agent.
 * On/off, persona (system prompt), knowledge pack, reply scope, human-handover rules,
 * office hours, Calendly connector, model settings, a live test console, and an activity log.
 * Everything writes to the single agent-config doc the reply engine reads on each inbound message.
 */
import { useCallback, useEffect, useState } from "react";
import { Bot, Loader2, Send, Plus, X, AlertTriangle, CheckCircle } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { whatsappAgentApi, type WhatsAppAgentConfig, type AgentActivityItem } from "@/services/whatsappAgentApi";

const SCOPES: { id: WhatsAppAgentConfig["scope"]; label: string; hint: string }[] = [
  { id: "all", label: "Everyone", hint: "Reply to every inbound chat" },
  { id: "new", label: "New contacts", hint: "Only first-touch — hand off once engaged" },
  { id: "ads", label: "Ad leads only", hint: "Only click-to-WhatsApp / landing-page leads" },
];

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1">{label}</label>
      {hint && <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{hint}</p>}
      {children}
    </div>
  );
}

const inputCls =
  "w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500/40 text-sm";

export default function WhatsAppAgentPage() {
  const { success, error } = useToast();
  const [cfg, setCfg] = useState<WhatsAppAgentConfig | null>(null);
  const [brainConfigured, setBrainConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingOn, setTogglingOn] = useState(false);
  const [activity, setActivity] = useState<AgentActivityItem[]>([]);
  const [kw, setKw] = useState("");
  const [testMsg, setTestMsg] = useState("");
  const [testReply, setTestReply] = useState<{ reply: string | null; handoff: boolean } | null>(null);
  const [testing, setTesting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, a] = await Promise.all([whatsappAgentApi.getConfig(), whatsappAgentApi.activity().catch(() => ({ items: [] }))]);
      setCfg(c.config);
      setBrainConfigured(c.brainConfigured);
      setActivity(a.items || []);
    } catch (e) {
      error("Couldn't load the agent", e instanceof Error ? e.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => { void load(); }, [load]);

  const patch = (p: Partial<WhatsAppAgentConfig>) => setCfg((c) => (c ? { ...c, ...p } : c));

  const toggleOn = useCallback(async () => {
    if (!cfg || togglingOn) return;
    const next = !cfg.enabled;
    setTogglingOn(true);
    try {
      await whatsappAgentApi.saveConfig({ enabled: next });
      patch({ enabled: next });
      success(next ? "Agent is ON" : "Agent is OFF", next ? "It will reply to eligible inbound WhatsApp chats." : "It won't send any replies.");
    } catch (e) {
      error("Couldn't toggle the agent", e instanceof Error ? e.message : undefined);
    } finally {
      setTogglingOn(false);
    }
  }, [cfg, togglingOn, success, error]);

  const save = useCallback(async () => {
    if (!cfg) return;
    setSaving(true);
    try {
      const { enabled, ...rest } = cfg;
      void enabled; // on/off is toggled separately (instant)
      await whatsappAgentApi.saveConfig(rest);
      success("Saved", "New settings apply to the next inbound message.");
    } catch (e) {
      error("Save failed", e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  }, [cfg, success, error]);

  const runTest = useCallback(async () => {
    if (!cfg || !testMsg.trim() || testing) return;
    setTesting(true);
    setTestReply(null);
    try {
      const r = await whatsappAgentApi.test(testMsg.trim(), cfg);
      setTestReply(r);
    } catch (e) {
      error("Test failed", e instanceof Error ? e.message : undefined);
    } finally {
      setTesting(false);
    }
  }, [cfg, testMsg, testing, error]);

  if (loading || !cfg) {
    return <div className="flex items-center gap-2 justify-center py-24 text-gray-500"><Loader2 className="animate-spin" size={18} /> Loading…</div>;
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      {/* Header + master switch */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center"><Bot className="text-green-600 dark:text-green-400" /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">WhatsApp Agent</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Auto-reply to inbound WhatsApp with your AI assistant.</p>
          </div>
        </div>
        <button
          onClick={() => void toggleOn()}
          disabled={togglingOn}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm ${cfg.enabled ? "bg-green-500 text-white hover:bg-green-600" : "bg-gray-200 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 hover:bg-gray-300"}`}
        >
          <span className={`w-2.5 h-2.5 rounded-full ${cfg.enabled ? "bg-white" : "bg-gray-400"}`} />
          {cfg.enabled ? "Agent ON" : "Agent OFF"}
        </button>
      </div>

      {!brainConfigured && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>No OpenAI key is configured yet, so the agent can't reply. Add <code className="font-mono">openai.api_key</code> to the functions config, then it goes live. You can still write + save all settings now.</span>
        </div>
      )}

      {/* Persona */}
      <section className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-5 space-y-4">
        <Field label="System prompt" hint="The agent's persona + instructions.">
          <textarea value={cfg.systemPrompt} onChange={(e) => patch({ systemPrompt: e.target.value })} rows={4} className={inputCls} />
        </Field>
        <Field label="Knowledge pack" hint="Programs, pricing, FAQ — the agent answers from this.">
          <textarea value={cfg.knowledge} onChange={(e) => patch({ knowledge: e.target.value })} rows={6} className={inputCls} placeholder="e.g. Detox Your Health is a 4-week at-home program, $..., includes..." />
        </Field>
      </section>

      {/* Scope + connectors */}
      <section className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-5 space-y-4">
        <Field label="Who does it reply to?">
          <div className="grid sm:grid-cols-3 gap-2">
            {SCOPES.map((s) => (
              <button key={s.id} onClick={() => patch({ scope: s.id })} className={`text-left px-3 py-2 rounded-lg border text-sm ${cfg.scope === s.id ? "border-green-500 bg-green-50 dark:bg-green-900/20" : "border-gray-200 dark:border-dark-border hover:bg-gray-50 dark:hover:bg-dark-bg"}`}>
                <div className="font-semibold text-gray-800 dark:text-gray-200">{s.label}</div>
                <div className="text-[11px] text-gray-500 dark:text-gray-400">{s.hint}</div>
              </button>
            ))}
          </div>
        </Field>
        <Field label="Book-a-call link (Calendly)" hint="The agent shares this when someone wants to book.">
          <input type="url" value={cfg.calendlyUrl} onChange={(e) => patch({ calendlyUrl: e.target.value })} className={inputCls} placeholder="https://calendly.com/…" />
        </Field>
      </section>

      {/* Handoff */}
      <section className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-5 space-y-4">
        <Field label="Hand off to a human when…" hint="These words route the chat to your inbox (bot pauses) instead of replying. It also hands off if unsure or the person is upset.">
          <div className="flex flex-wrap gap-1.5 mb-2">
            {cfg.handoffKeywords.map((k) => (
              <span key={k} className="inline-flex items-center gap-1 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-full px-2.5 py-1">
                {k}
                <button onClick={() => patch({ handoffKeywords: cfg.handoffKeywords.filter((x) => x !== k) })} className="text-gray-400 hover:text-red-500"><X size={12} /></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={kw} onChange={(e) => setKw(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && kw.trim()) { patch({ handoffKeywords: [...new Set([...cfg.handoffKeywords, kw.trim().toLowerCase()])] }); setKw(""); } }} className={inputCls} placeholder="Add a word + Enter (e.g. refund)" />
            <button onClick={() => { if (kw.trim()) { patch({ handoffKeywords: [...new Set([...cfg.handoffKeywords, kw.trim().toLowerCase()])] }); setKw(""); } }} className="px-3 rounded-lg border border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-300"><Plus size={16} /></button>
          </div>
        </Field>
        <div className="flex items-center gap-3">
          <input id="oh" type="checkbox" checked={cfg.officeHoursOnly} onChange={(e) => patch({ officeHoursOnly: e.target.checked })} className="w-4 h-4 accent-green-500" />
          <label htmlFor="oh" className="text-sm text-gray-800 dark:text-gray-200">Only reply during office hours</label>
          {cfg.officeHoursOnly && (
            <div className="flex items-center gap-2 text-sm">
              <input type="time" value={cfg.officeStart} onChange={(e) => patch({ officeStart: e.target.value })} className="px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg" />
              <span className="text-gray-400">to</span>
              <input type="time" value={cfg.officeEnd} onChange={(e) => patch({ officeEnd: e.target.value })} className="px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg" />
              <input value={cfg.officeTz} onChange={(e) => patch({ officeTz: e.target.value })} className="px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg w-[150px]" placeholder="America/New_York" />
            </div>
          )}
        </div>
      </section>

      {/* Model */}
      <section className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Model" hint="OpenAI model powering replies.">
            <select value={cfg.model} onChange={(e) => patch({ model: e.target.value })} className={inputCls}>
              <option value="gpt-4o-mini">gpt-4o-mini (fast, cheap)</option>
              <option value="gpt-4o">gpt-4o (smartest)</option>
              <option value="gpt-4.1-mini">gpt-4.1-mini</option>
            </select>
          </Field>
          <Field label="Max reply length" hint="Characters per reply.">
            <input type="number" value={cfg.maxReplyChars} min={80} max={4000} onChange={(e) => patch({ maxReplyChars: Number(e.target.value) })} className={inputCls} />
          </Field>
        </div>
      </section>

      {/* Save */}
      <div className="flex justify-end">
        <button onClick={() => void save()} disabled={saving} className="px-5 py-2.5 rounded-lg bg-green-500 text-white font-semibold hover:bg-green-600 disabled:opacity-50 flex items-center gap-2">
          {saving && <Loader2 size={16} className="animate-spin" />} Save settings
        </button>
      </div>

      {/* Test console */}
      <section className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Test the agent (uses your unsaved edits, sends nothing)</h2>
        <div className="flex gap-2">
          <input value={testMsg} onChange={(e) => setTestMsg(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void runTest()} className={inputCls} placeholder="Type what a customer might send…" />
          <button onClick={() => void runTest()} disabled={testing || !testMsg.trim()} className="px-3 rounded-lg bg-gray-800 dark:bg-dark-bgTertiary text-white flex items-center gap-1.5 disabled:opacity-50 text-sm">
            {testing ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Test
          </button>
        </div>
        {testReply && (
          testReply.handoff ? (
            <div className="text-sm rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 px-3 py-2 flex items-center gap-2"><AlertTriangle size={14} /> Would hand off to a human.</div>
          ) : (
            <div className="text-sm rounded-lg bg-green-50 dark:bg-green-900/20 text-gray-800 dark:text-gray-200 px-3 py-2">{testReply.reply || "(no reply)"}</div>
          )
        )}
      </section>

      {/* Activity */}
      <section>
        <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2">Recent activity</h2>
        {activity.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">Nothing yet — replies + handoffs will show here.</p>
        ) : (
          <div className="space-y-2">
            {activity.map((a) => (
              <div key={a.id} className="text-sm bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg px-4 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-gray-500">{a.conversationId}</span>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full ${a.outcome === "replied" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"}`}>
                    {a.outcome === "replied" ? <span className="inline-flex items-center gap-1"><CheckCircle size={11} /> replied</span> : "handed off"}
                  </span>
                </div>
                <div className="text-gray-500 dark:text-gray-400 truncate">“{a.inbound}”</div>
                {a.reply && <div className="text-gray-800 dark:text-gray-200 truncate">→ {a.reply}</div>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
