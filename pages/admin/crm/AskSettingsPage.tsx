/**
 * CRM › Ask › Settings (superadmin): which AI company answers first and the backups, models, spend limits,
 * effort, blood-pressure limits and the rollout list. Changes apply to the next question; no deploy needed.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Loader2 } from "lucide-react";
import "@/styles/ontraport.css";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { askApi, type AskStatusInfo } from "@/services/askApi";
import type { AskConfig, ProviderId } from "@/types/ask";

const NAMES: Record<ProviderId, string> = { gemini: "Google Gemini", claude: "Anthropic Claude", openai: "OpenAI" };
const input = "w-full rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] px-2.5 py-1.5 text-sm text-[var(--on-text)] focus:outline-none focus:ring-2 focus:ring-[var(--on-blue)]/40";
const card = "rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4 flex flex-col gap-3";

function when(iso?: string): string {
  return iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "never";
}

export default function AskSettingsPage() {
  const { success, error } = useToast();
  const { isSuperAdmin } = useAuth();
  const [cfg, setCfg] = useState<AskConfig | null>(null);
  const [status, setStatus] = useState<AskStatusInfo | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<ProviderId | null>(null);
  const [uids, setUids] = useState("");

  const load = useCallback(async () => {
    try {
      const [s, st] = await Promise.all([askApi.settings(), askApi.status()]);
      setCfg(s.config);
      setUids(s.config.rolloutUids.join(", "));
      setStatus(st);
    } catch (e: unknown) {
      error("Could not load Ask Welly settings", e instanceof Error ? e.message : undefined);
    }
  }, [error]);
  useEffect(() => { if (isSuperAdmin) void load(); }, [load, isSuperAdmin]);

  if (!isSuperAdmin) return <div className="on-crm p-6 text-sm text-[var(--on-text-muted)]">Only a superadmin can change Ask Welly settings.</div>;
  if (!cfg) return <div className="on-crm p-6 text-sm text-[var(--on-text-muted)]">Loading…</div>;

  const patch = (p: Partial<AskConfig>) => setCfg((c) => (c ? { ...c, ...p } : c));
  const move = (i: number, d: -1 | 1) => {
    const order = [...cfg.providers];
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    patch({ providers: order });
  };

  const save = async () => {
    setSaving(true);
    try {
      const rolloutUids = uids.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
      const r = await askApi.saveSettings({
        providers: cfg.providers, models: cfg.models, enabled: cfg.enabled, effort: cfg.effort,
        dailyLimitUsdLive: cfg.dailyLimitUsdLive, dailyLimitUsdStaging: cfg.dailyLimitUsdStaging,
        bpHigh: cfg.bpHigh, bpLow: cfg.bpLow, rolloutUids, threadUsd: cfg.threadUsd,
        metaAdAccountId: cfg.metaAdAccountId ?? "", googleAdsCustomerId: cfg.googleAdsCustomerId ?? "", googleAdsLoginCustomerId: cfg.googleAdsLoginCustomerId ?? "",
      });
      setCfg(r.config);
      success("Ask Welly settings saved", "They apply to the next question.");
    } catch (e: unknown) {
      error("Could not save", e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const test = async (p: ProviderId) => {
    setTesting(p);
    try {
      const { jobId } = await askApi.test(p);
      for (let i = 0; i < 45; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const j = await askApi.get(jobId);
        if (j.status === "done") { success(`${NAMES[p]} works`, j.summary); break; }
        if (j.status === "failed" || j.status === "refused") { error(`${NAMES[p]} did not answer`, j.error); break; }
      }
      setStatus(await askApi.status());
    } catch (e: unknown) {
      error("Test failed to start", e instanceof Error ? e.message : undefined);
    } finally {
      setTesting(null);
    }
  };

  const num = (v: string) => (v === "" ? 0 : Number(v));

  return (
    <div className="on-crm min-h-full -m-4 sm:-m-6 p-4 sm:p-6">
      <div className="mx-auto max-w-3xl flex flex-col gap-5">
        <Link to="/admin/crm/ask" className="inline-flex items-center gap-1 text-sm text-[var(--on-blue-strong)] hover:underline"><ArrowLeft className="w-4 h-4" /> Back to Ask Welly</Link>
        <h1 className="text-xl font-semibold text-[var(--on-text)]">Ask Welly settings</h1>

        {status && (
          <section className={card} aria-label="Today's spend">
            <h2 className="text-sm font-semibold text-[var(--on-text)]">Today's spend (US Eastern day)</h2>
            <p className="text-sm text-[var(--on-text)]">Live: ${status.spend.live.toFixed(2)} of ${status.spend.limitLive.toFixed(2)} · Staging: ${status.spend.staging.toFixed(2)} of ${status.spend.limitStaging.toFixed(2)}</p>
          </section>
        )}

        <section className={card} aria-label="AI companies">
          <h2 className="text-sm font-semibold text-[var(--on-text)]">AI companies, in the order they are tried</h2>
          <p className="text-xs text-[var(--on-text-muted)]">If the first one fails or is busy, the same question moves to the next one automatically.</p>
          <ol className="flex flex-col gap-2">
            {cfg.providers.map((p, i) => {
              const st = status?.providers[p];
              return (
                <li key={p} className="grid gap-2 sm:grid-cols-[2rem_minmax(0,1fr)_12rem_auto] items-center rounded-md border border-[var(--on-border)] p-2">
                  <span className="text-sm font-semibold text-[var(--on-text-muted)]">{i + 1}</span>
                  <div className="min-w-0">
                    <label className="flex items-center gap-2 text-sm text-[var(--on-text)]">
                      <input type="checkbox" checked={cfg.enabled[p]} onChange={(e) => patch({ enabled: { ...cfg.enabled, [p]: e.target.checked } })} />
                      {NAMES[p]}
                    </label>
                    <p className="text-xs text-[var(--on-text-muted)]">Last worked {when(st?.lastOkAt)}{st?.lastErrorAt ? ` · last error ${when(st.lastErrorAt)} (${st.lastErrorKind})` : ""}</p>
                  </div>
                  <input aria-label={`${NAMES[p]} model`} className={input} value={cfg.models[p]} onChange={(e) => patch({ models: { ...cfg.models, [p]: e.target.value } })} />
                  <div className="flex gap-1">
                    <button type="button" aria-label="Move up" onClick={() => move(i, -1)} className="p-1.5 rounded hover:bg-[var(--on-row-hover)]"><ArrowUp className="w-4 h-4" /></button>
                    <button type="button" aria-label="Move down" onClick={() => move(i, 1)} className="p-1.5 rounded hover:bg-[var(--on-row-hover)]"><ArrowDown className="w-4 h-4" /></button>
                    <button type="button" disabled={!!testing} onClick={() => void test(p)} className="px-2 py-1 rounded text-xs border border-[var(--on-border)] hover:bg-[var(--on-row-hover)] disabled:opacity-50">
                      {testing === p ? <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" /> : "Test"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className={`${card} sm:grid sm:grid-cols-2`} aria-label="Limits">
          <label className="flex flex-col gap-1 text-sm text-[var(--on-text)]">Daily limit, live ($, at most 50)
            <input type="number" min={0} max={50} step={1} className={input} value={cfg.dailyLimitUsdLive} onChange={(e) => patch({ dailyLimitUsdLive: num(e.target.value) })} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-[var(--on-text)]">Daily limit, staging ($, at most 10)
            <input type="number" min={0} max={10} step={1} className={input} value={cfg.dailyLimitUsdStaging} onChange={(e) => patch({ dailyLimitUsdStaging: num(e.target.value) })} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-[var(--on-text)]">Limit per conversation ($, at most 20)
            <input type="number" min={0} max={20} step={1} className={input} value={cfg.threadUsd} onChange={(e) => patch({ threadUsd: num(e.target.value) })} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-[var(--on-text)]">How hard the AI thinks
            <select className={input} value={cfg.effort} onChange={(e) => patch({ effort: e.target.value as AskConfig["effort"] })}>
              <option value="low">Low (fastest)</option><option value="medium">Medium</option><option value="high">High (slowest)</option>
            </select>
          </label>
          <div className="flex flex-col gap-1 text-sm text-[var(--on-text)]">Blood pressure flags (systolic / diastolic)
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--on-text-muted)]">
              High at or above
              <input aria-label="High systolic" type="number" className={`${input} w-16`} value={cfg.bpHigh.sys} onChange={(e) => patch({ bpHigh: { ...cfg.bpHigh, sys: num(e.target.value) } })} />/
              <input aria-label="High diastolic" type="number" className={`${input} w-16`} value={cfg.bpHigh.dia} onChange={(e) => patch({ bpHigh: { ...cfg.bpHigh, dia: num(e.target.value) } })} />
              Low below
              <input aria-label="Low systolic" type="number" className={`${input} w-16`} value={cfg.bpLow.sys} onChange={(e) => patch({ bpLow: { ...cfg.bpLow, sys: num(e.target.value) } })} />/
              <input aria-label="Low diastolic" type="number" className={`${input} w-16`} value={cfg.bpLow.dia} onChange={(e) => patch({ bpLow: { ...cfg.bpLow, dia: num(e.target.value) } })} />
            </div>
          </div>
        </section>

        <section className={`${card} sm:grid sm:grid-cols-3`} aria-label="Ad accounts">
          <h2 className="text-sm font-semibold text-[var(--on-text)] sm:col-span-3">Ad accounts (numbers only; the tokens stay in the server's secrets)</h2>
          <label className="flex flex-col gap-1 text-sm text-[var(--on-text)]">Meta ad account
            <input inputMode="numeric" className={input} value={cfg.metaAdAccountId ?? ""} onChange={(e) => patch({ metaAdAccountId: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-[var(--on-text)]">Google Ads customer
            <input inputMode="numeric" className={input} value={cfg.googleAdsCustomerId ?? ""} onChange={(e) => patch({ googleAdsCustomerId: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-[var(--on-text)]">Google Ads manager (if any)
            <input inputMode="numeric" className={input} value={cfg.googleAdsLoginCustomerId ?? ""} onChange={(e) => patch({ googleAdsLoginCustomerId: e.target.value })} />
          </label>
        </section>

        <section className={card} aria-label="Rollout">
          <label htmlFor="ask-rollout" className="text-sm font-semibold text-[var(--on-text)]">Who can use Ask during rollout</label>
          <p className="text-xs text-[var(--on-text-muted)]">User ids, separated by commas. Leave empty to open Ask Welly to everyone with CRM access.</p>
          <textarea id="ask-rollout" rows={2} className={input} value={uids} onChange={(e) => setUids(e.target.value)} />
        </section>

        <div>
          <button type="button" onClick={() => void save()} disabled={saving} className="rounded-md bg-[var(--on-blue)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {saving ? "Saving…" : "Save settings"}
          </button>
        </div>
      </div>
    </div>
  );
}
