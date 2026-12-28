/**
 * Automation canvas page — loads one graph automation and hosts the visual builder.
 * Handles save (PUT draft), publish (validate → snapshot), and Performance Mode (load node stats).
 */
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, FlaskConical, CircleStop } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { ReactFlowProvider } from "@xyflow/react";
import AutomationCanvas from "@/components/admin/crm/automations/AutomationCanvas";
import RunLogPanel from "@/components/admin/crm/automations/RunLogPanel";
import EnrollmentSettings from "@/components/admin/crm/automations/EnrollmentSettings";
import ConfirmDialog from "@/components/admin/crm/automations/ConfirmDialog";
import { automationsGraphApi, systemRefusalOf } from "@/services/automationsGraphApi";
import type { AutomationGraph, AutomationNode, AutomationEdge, NodeStats, ValidationResult } from "@/types/automationGraph";

const DRY_RUN_NOTE = "Dry run: emails and texts are not sent; tag and field changes still apply to this contact.";

export default function AutomationCanvasPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const { success, error } = useToast();

  const [graph, setGraph] = useState<AutomationGraph | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [perfMode, setPerfMode] = useState(false);
  const [perfStats, setPerfStats] = useState<NodeStats[]>([]);
  const [showRuns, setShowRuns] = useState(false);

  // Test enroll: run ONE contact through THIS published automation as a dry run (server-side:
  // sends are recorded as would-send; tag/field changes still apply). Starts on the next tick (~1 min).
  const [showTestEnroll, setShowTestEnroll] = useState(false);
  const [testContactId, setTestContactId] = useState("");
  const [enrolling, setEnrolling] = useState(false);

  const testEnroll = useCallback(async () => {
    if (!graph || graph.status !== "published" || !testContactId.trim() || enrolling) return;
    setEnrolling(true);
    try {
      await automationsGraphApi.testEnroll(graph.id, testContactId.trim());
      success("Test enrollment queued", `${DRY_RUN_NOTE} It starts within a minute — open Runs to watch it.`);
      setShowTestEnroll(false);
    } catch (e) {
      error("Test enroll failed", e instanceof Error ? e.message : undefined);
    } finally {
      setEnrolling(false);
    }
  }, [graph, testContactId, enrolling, success, error]);

  // Unpublish (with a confirm; a system automation also quotes what stops).
  const [confirmUnpublish, setConfirmUnpublish] = useState<{ stops: string } | null>(null);
  const [unpublishing, setUnpublishing] = useState(false);
  const unpublish = useCallback(async () => {
    if (!graph || unpublishing) return;
    setUnpublishing(true);
    try {
      await automationsGraphApi.unpublish(graph.id, { confirmSystem: graph.system === true });
      success("Unpublished");
      setConfirmUnpublish(null);
      setGraph(await automationsGraphApi.get(graph.id));
    } catch (e) {
      // The list may not have known it was a system automation: ask again, quoting the server.
      const refusal = systemRefusalOf(e);
      if (refusal) { setGraph({ ...graph, system: true, systemNote: graph.systemNote || refusal.stops }); setConfirmUnpublish({ stops: refusal.stops }); }
      else error("Couldn't unpublish", e instanceof Error ? e.message : undefined);
    } finally {
      setUnpublishing(false);
    }
  }, [graph, unpublishing, success, error]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try { setGraph(await automationsGraphApi.get(id)); }
      catch (e) { error("Couldn't load automation", e instanceof Error ? e.message : undefined); }
      finally { setLoading(false); }
    })();
  }, [id]);

  const save = useCallback(async (nodes: AutomationNode[], edges: AutomationEdge[]) => {
    setSaving(true); setValidation(null);
    try { await automationsGraphApi.update(id, { nodes, edges }); success("Saved"); }
    catch (e) { error("Save failed", e instanceof Error ? e.message : undefined); }
    finally { setSaving(false); }
  }, [id]);

  const publish = useCallback(async (nodes: AutomationNode[], edges: AutomationEdge[]) => {
    setPublishing(true); setValidation(null);
    try {
      await automationsGraphApi.update(id, { nodes, edges });
      const res = await automationsGraphApi.publish(id);
      success("Published");
      // A successful publish still returns soft warnings (e.g. merge tags that will reach
      // the contact as literal text). Surfacing them is the whole point of raising them.
      const warnings = res?.warnings ?? [];
      setValidation(warnings.length ? { ok: true, errors: [], warnings } : null);
      setGraph(await automationsGraphApi.get(id));
    } catch (e) {
      // The publish endpoint returns 400 with { error, errors, warnings } on a gate failure.
      // ApiError carries that body on `.data` (services/api.ts) — reading `.validation` /
      // `.errors` straight off the error object always missed, so the canvas's
      // "Can't publish — fix these:" panel never rendered and the admin saw only a
      // generic toast with no idea which node was at fault.
      type Payload = {
        validation?: ValidationResult;
        errors?: ValidationResult["errors"];
        warnings?: ValidationResult["warnings"];
      };
      const err = e as Payload & { data?: Payload };
      const validation = err?.data?.validation ?? err?.validation;
      const errors = err?.data?.errors ?? err?.errors;
      const warnings = err?.data?.warnings ?? err?.warnings ?? [];
      if (validation) setValidation(validation);
      else if (errors?.length) setValidation({ ok: false, errors, warnings });
      else error("Publish failed", e instanceof Error ? e.message : undefined);
    } finally { setPublishing(false); }
  }, [id]);

  const togglePerf = useCallback(async () => {
    const next = !perfMode;
    setPerfMode(next);
    if (next) {
      try { const res = await automationsGraphApi.getStats(id); setPerfStats(res.items || []); }
      catch { setPerfStats([]); }
    }
  }, [perfMode, id]);

  // Dry-run: when ON, published runs advance + record would-send but never actually send.
  const [togglingTest, setTogglingTest] = useState(false);
  const toggleDryRun = useCallback(async () => {
    if (!graph || togglingTest) return;
    const next = !graph.testMode;
    setTogglingTest(true);
    try {
      await automationsGraphApi.update(id, { testMode: next });
      setGraph({ ...graph, testMode: next });
      success(next ? "Dry-run ON" : "Dry-run OFF", next ? "Runs execute but send nothing (records would-send)." : "This automation will send for real when live.");
    } catch (e) { error("Couldn't toggle dry-run", e instanceof Error ? e.message : undefined); }
    finally { setTogglingTest(false); }
  }, [graph, id, togglingTest, success, error]);

  if (loading) return <div className="flex items-center gap-2 justify-center py-20 text-[var(--on-text-muted)]"><Loader2 className="animate-spin" /> Loading…</div>;
  if (!graph) return <div className="p-6 text-[var(--on-text-muted)]">Automation not found.</div>;

  return (
    <div className="flex flex-col h-[calc(100vh-0px)] on-crm">
      <div className="flex items-center gap-3 px-4 py-2 border-b border-[var(--on-border)] bg-[var(--on-page-bg)] shrink-0">
        <button onClick={() => nav("/admin/crm/automations")} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]"><ArrowLeft size={18} /></button>
        <div className="flex-1">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--on-text)]">
            {graph.name}
            {graph.system && (
              <span title={graph.systemNote || "A system automation the business depends on"}
                className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">System</span>
            )}
          </div>
          <div className="text-[11px] text-[var(--on-text-muted)]">{graph.status}{graph.publishedVersion ? ` · v${graph.publishedVersion}` : ""}</div>
        </div>
        <EnrollmentSettings graph={graph} onChanged={(patch) => setGraph((g) => (g ? { ...g, enrollment: { ...g.enrollment, ...patch } } : g))} />
        <button
          onClick={() => void toggleDryRun()}
          disabled={togglingTest}
          title="Dry run: runs execute end-to-end but send NOTHING (records would-send)"
          className={`flex items-center gap-1 px-2.5 py-1.5 text-[12px] rounded border ${graph.testMode ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-[var(--on-surface)] text-[var(--on-text-muted)] border-[var(--on-border)]"}`}
        >
          <FlaskConical size={13} /> {graph.testMode ? "Dry run: ON" : "Dry run: off"}
        </button>
        {showTestEnroll && graph.status === "published" ? (
          <span className="relative flex items-center gap-1 border border-[var(--on-border)] rounded px-2 py-1 bg-[var(--on-surface)]">
            <input
              autoFocus
              aria-label="Contact ID to test-enroll"
              aria-describedby="test-enroll-note"
              value={testContactId}
              onChange={(e) => setTestContactId(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void testEnroll(); if (e.key === "Escape") setShowTestEnroll(false); }}
              placeholder="Contact/lead ID…"
              className="w-[180px] text-[12px] bg-transparent outline-none text-[var(--on-text)]"
            />
            <button onClick={() => void testEnroll()} disabled={enrolling || !testContactId.trim()} className="text-[12px] text-[var(--on-blue)] disabled:opacity-50">
              {enrolling ? "…" : "Enroll"}
            </button>
            <button onClick={() => setShowTestEnroll(false)} aria-label="Cancel test enroll" className="text-[12px] text-[var(--on-text-muted)]">✕</button>
            <span id="test-enroll-note" className="absolute right-0 top-full mt-1 z-30 w-[300px] text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 shadow">
              {DRY_RUN_NOTE}
            </span>
          </span>
        ) : (
          <button
            onClick={() => setShowTestEnroll(true)}
            disabled={graph.status !== "published"}
            title={graph.status === "published" ? `Test one contact. ${DRY_RUN_NOTE}` : "Publish this automation first to test it"}
            className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded text-[var(--on-text)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FlaskConical size={13} /> Test enroll
          </button>
        )}
        {graph.status === "published" && (
          <button
            onClick={() => setConfirmUnpublish({ stops: graph.systemNote || "" })}
            title="Stop this automation (back to draft)"
            className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded text-[var(--on-text)]"
          >
            <CircleStop size={13} /> Unpublish
          </button>
        )}
      </div>
      <div className="flex-1 min-h-0">
        <ReactFlowProvider>
          <AutomationCanvas
            initialNodes={graph.nodes || []}
            initialEdges={graph.edges || []}
            saving={saving}
            publishing={publishing}
            validation={validation}
            perfMode={perfMode}
            perfStats={perfStats}
            onTogglePerf={togglePerf}
            onOpenRuns={() => setShowRuns(true)}
            onSave={save}
            onPublish={publish}
          />
        </ReactFlowProvider>
      </div>
      {showRuns && <RunLogPanel automationId={id} onClose={() => setShowRuns(false)} />}
      {confirmUnpublish && (
        <ConfirmDialog
          title={graph.system ? "Unpublish a system automation?" : "Unpublish this automation?"}
          confirmLabel="Unpublish"
          tone="danger"
          busy={unpublishing}
          onConfirm={() => void unpublish()}
          onCancel={() => setConfirmUnpublish(null)}
        >
          {graph.system ? (
            <>
              <p>The business depends on this automation.</p>
              <blockquote className="border-l-2 border-amber-400 pl-2 text-[var(--on-text)]">
                {confirmUnpublish.stops || graph.systemNote || "Other parts of the site rely on it."}
              </blockquote>
            </>
          ) : (
            <p>It stops running until you publish it again.</p>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
