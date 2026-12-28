/**
 * WhatsApp flow builder page — loads one flow, hosts the canvas, and handles
 * save (PUT draft), publish (validate → snapshot), test-send (draft at a staff number),
 * and the per-node stats overlay.
 */
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { ReactFlowProvider } from "@xyflow/react";
import { useToast } from "@/contexts/ToastContext";
import FlowCanvas from "@/components/admin/crm/whatsapp/flow/FlowCanvas";
import FlowNodeDrawer from "@/components/admin/crm/whatsapp/flow/FlowNodeDrawer";
import { whatsappFlowsApi } from "@/services/whatsappFlowsApi";
import type { WhatsAppFlow, FlowNode, FlowEdge, FlowNodeStats, FlowValidationResult } from "@/types/whatsappFlow";

export default function WhatsAppFlowBuilderPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const { success, error } = useToast();

  const [flow, setFlow] = useState<WhatsAppFlow | null>(null);
  const [flows, setFlows] = useState<WhatsAppFlow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [validation, setValidation] = useState<FlowValidationResult | null>(null);
  const [perfMode, setPerfMode] = useState(false);
  const [perfStats, setPerfStats] = useState<FlowNodeStats[]>([]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [f, all] = await Promise.all([whatsappFlowsApi.get(id), whatsappFlowsApi.list()]);
        setFlow(f);
        setFlows(all.items || []);
      } catch (e) {
        error("Couldn't load flow", e instanceof Error ? e.message : undefined);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const save = useCallback(async (nodes: FlowNode[], edges: FlowEdge[], startNodeId: string) => {
    setSaving(true); setValidation(null);
    try { await whatsappFlowsApi.update(id, { nodes, edges, startNodeId }); success("Saved"); }
    catch (e) { error("Save failed", e instanceof Error ? e.message : undefined); }
    finally { setSaving(false); }
  }, [id]);

  const publish = useCallback(async (nodes: FlowNode[], edges: FlowEdge[], startNodeId: string) => {
    setPublishing(true); setValidation(null);
    try {
      await whatsappFlowsApi.update(id, { nodes, edges, startNodeId });
      const res = await whatsappFlowsApi.publish(id);
      success(`Published v${res.version}`);
      setFlow(await whatsappFlowsApi.get(id));
    } catch (e) {
      const anyErr = e as { errors?: FlowValidationResult["errors"]; warnings?: FlowValidationResult["warnings"] };
      if (anyErr?.errors) setValidation({ ok: false, errors: anyErr.errors, warnings: anyErr.warnings || [] });
      else error("Publish failed", e instanceof Error ? e.message : undefined);
    } finally { setPublishing(false); }
  }, [id]);

  const test = useCallback(async (phone: string) => {
    setTesting(true);
    try {
      await whatsappFlowsApi.test(id, phone);
      success("Test sent — check the phone", "Tip: the number must have messaged us in the last 24h (or start it by texting the business number first).");
    } catch (e) {
      error("Test failed", e instanceof Error ? e.message : undefined);
    } finally { setTesting(false); }
  }, [id]);

  const togglePerf = useCallback(async () => {
    const next = !perfMode;
    setPerfMode(next);
    if (next) {
      try { const res = await whatsappFlowsApi.getStats(id); setPerfStats(res.items || []); }
      catch { setPerfStats([]); }
    }
  }, [perfMode, id]);

  if (loading) return <div className="flex items-center gap-2 justify-center py-20 text-[var(--on-text-muted)]"><Loader2 className="animate-spin" /> Loading…</div>;
  if (!flow) return <div className="p-6 text-[var(--on-text-muted)]">Flow not found.</div>;

  return (
    <div className="flex flex-col h-[calc(100vh-0px)] on-crm">
      <div className="flex items-center gap-3 px-4 py-2 border-b border-[var(--on-border)] bg-[var(--on-page-bg)] shrink-0">
        <button onClick={() => nav("/admin/crm/whatsapp-flows")} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]"><ArrowLeft size={18} /></button>
        <div className="flex-1">
          <div className="text-[14px] font-semibold text-[var(--on-text)]">{flow.name}</div>
          <div className="text-[11px] text-[var(--on-text-muted)]">{flow.status}{flow.publishedVersion ? ` · v${flow.publishedVersion}` : ""}</div>
        </div>
      </div>
      <div className="flex-1 min-h-0">
        <ReactFlowProvider>
          <FlowCanvas
            initialNodes={flow.nodes || []}
            initialEdges={flow.edges || []}
            startNodeId={flow.startNodeId}
            flows={flows}
            currentFlowId={id}
            saving={saving}
            publishing={publishing}
            testing={testing}
            validation={validation}
            perfMode={perfMode}
            perfStats={perfStats}
            onTogglePerf={togglePerf}
            onSave={save}
            onPublish={publish}
            onTest={test}
            DrawerComponent={FlowNodeDrawer}
          />
        </ReactFlowProvider>
      </div>
    </div>
  );
}
