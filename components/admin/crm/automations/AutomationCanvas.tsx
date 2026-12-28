/**
 * The visual automation canvas (React Flow). Owns the editing experience: a node palette,
 * the flow board with custom nodes + branch handles, a node config drawer, dagre auto-layout,
 * and a save/validate/publish bar. Converts to/from the AutomationGraph node/edge shape.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { buildFieldRegistry, CORE_FIELDS, type FieldDescriptor } from "@/services/groups/fieldRegistry";
import { firestoreCustomFieldsApi } from "@/services/firestoreCustomFields";
import {
  ReactFlow, Background, Controls, MiniMap, Panel,
  useNodesState, useEdgesState, addEdge, MarkerType,
  type Node, type Edge, type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import dagre from "@dagrejs/dagre";
import { Plus, LayoutGrid, Save, Rocket, Loader2, Activity, Pencil, ScrollText } from "lucide-react";
import AutomationNodeCard, { type AutomationNodeData } from "./AutomationNodeCard";
import NodeConfigDrawer from "./NodeConfigDrawer";
import { NODE_META, PALETTE, COMING_SOON_NODE_TYPES, clientBlockers, type NodeMeta } from "./nodeCatalog";
import type { AutomationNode, AutomationEdge, NodeType, NodeStats, ValidationResult } from "@/types/automationGraph";

const nodeTypes = { automationNode: AutomationNodeCard };
const NODE_W = 210, NODE_H = 86;
const newId = () => (crypto?.randomUUID ? crypto.randomUUID() : `n_${Date.now()}_${Math.floor(Math.random() * 1e6)}`);

function layout(nodes: Node[], edges: Edge[]): Node[] {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "TB", nodesep: 60, ranksep: 70 });
  g.setDefaultEdgeLabel(() => ({}));
  nodes.forEach((n) => g.setNode(n.id, { width: NODE_W, height: NODE_H }));
  edges.forEach((e) => g.setEdge(e.source, e.target));
  dagre.layout(g);
  return nodes.map((n) => {
    const p = g.node(n.id);
    return { ...n, position: { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 } };
  });
}

/** "Cost of Program" / "CostOfProgram" / "Balance_Due" → "cost_of_program" / "balance_due". */
function slugifyTag(raw: string): string {
  return raw
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2") // split camelCase before collapsing
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .toLowerCase();
}

/**
 * Best-guess custom field for a merge tag that won't resolve, matched against the loaded
 * field registry. A SUGGESTION only — never auto-applied. The engine deliberately
 * resolves exact names only, because these emails quote prices and balances owed and a
 * wrong bind would tell a contact the wrong amount.
 */
function suggestFieldForTag(tag: string, fields: FieldDescriptor[]): string | null {
  const slug = slugifyTag(tag);
  if (!slug) return null;
  const PREFIX = "customFields.";
  const custom = fields.filter((f) => f.key.startsWith(PREFIX));
  const exact = custom.find(
    (f) => f.key.slice(PREFIX.length) === slug || slugifyTag(f.label) === slug
  );
  if (exact) return exact.key;
  // Fall back to ignoring word boundaries, so {{Balance_Due}} still finds `balancedue`.
  const compact = slug.replace(/_/g, "");
  const loose = custom.find((f) => {
    const key = f.key.slice(PREFIX.length);
    return key.replace(/_/g, "") === compact || slugifyTag(f.label).replace(/_/g, "") === compact;
  });
  return loose ? loose.key : null;
}

interface Props {
  initialNodes: AutomationNode[];
  initialEdges: AutomationEdge[];
  saving?: boolean;
  publishing?: boolean;
  validation?: ValidationResult | null;
  perfMode?: boolean;
  perfStats?: NodeStats[];
  onTogglePerf?: () => void;
  onOpenRuns?: () => void;
  onSave: (nodes: AutomationNode[], edges: AutomationEdge[]) => void;
  onPublish: (nodes: AutomationNode[], edges: AutomationEdge[]) => void;
}

export default function AutomationCanvas(p: Props) {
  const statByNode = useMemo(() => {
    const m: Record<string, NodeStats> = {};
    (p.perfStats || []).forEach((s) => { m[s.nodeId] = s; });
    return m;
  }, [p.perfStats]);

  const toRfNode = useCallback((n: AutomationNode): Node => ({
    id: n.id,
    type: "automationNode",
    position: n.position || { x: 0, y: 0 },
    data: {
      nodeType: n.type, config: n.config || {}, title: n.title,
      perfMode: p.perfMode,
      hereNow: statByNode[n.id]?.hereNow, passedThrough: statByNode[n.id]?.passedThrough, converted: statByNode[n.id]?.converted,
    } as AutomationNodeData,
  }), [p.perfMode, statByNode]);

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<Node>(
    layout(p.initialNodes.map(toRfNode), p.initialEdges.map((e) => ({ id: e.id, source: e.source, target: e.target })))
  );
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>(
    p.initialEdges.map((e) => ({ id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle, markerEnd: { type: MarkerType.ArrowClosed }, animated: false }))
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(true);

  // Full field registry (curated core + the workspace's custom fields), loaded once.
  const [fields, setFields] = useState<FieldDescriptor[]>(CORE_FIELDS);
  useEffect(() => {
    let alive = true;
    firestoreCustomFieldsApi.list().then((cf) => { if (alive) setFields(buildFieldRegistry(cf)); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const onConnect = useCallback((c: Connection) => setRfEdges((eds) => addEdge({ ...c, markerEnd: { type: MarkerType.ArrowClosed } }, eds)), [setRfEdges]);

  const addNode = useCallback((type: NodeType) => {
    if (COMING_SOON_NODE_TYPES.has(type)) return; // shown in the palette, but can't be added yet
    const meta: NodeMeta = NODE_META[type];
    const id = newId();
    const node: Node = {
      id, type: "automationNode",
      position: { x: 120 + Math.random() * 80, y: 120 + Math.random() * 80 },
      data: { nodeType: type, config: { ...meta.defaultConfig }, title: undefined, perfMode: p.perfMode } as AutomationNodeData,
    };
    setRfNodes((ns) => [...ns, node]);
    setSelectedId(id);
  }, [setRfNodes, p.perfMode]);

  const selectedNode: AutomationNode | null = useMemo(() => {
    const n = rfNodes.find((x) => x.id === selectedId);
    if (!n) return null;
    const d = n.data as AutomationNodeData;
    return { id: n.id, type: d.nodeType, position: n.position, config: d.config, title: d.title };
  }, [rfNodes, selectedId]);

  const patchSelected = useCallback((patch: Partial<AutomationNodeData>) => {
    setRfNodes((ns) => ns.map((n) => (n.id === selectedId ? { ...n, data: { ...n.data, ...patch } } : n)));
  }, [selectedId, setRfNodes]);

  const deleteSelected = useCallback(() => {
    setRfNodes((ns) => ns.filter((n) => n.id !== selectedId));
    setRfEdges((es) => es.filter((e) => e.source !== selectedId && e.target !== selectedId));
    setSelectedId(null);
  }, [selectedId, setRfNodes, setRfEdges]);

  const toGraph = useCallback((): [AutomationNode[], AutomationEdge[]] => {
    const nodes: AutomationNode[] = rfNodes.map((n) => {
      const d = n.data as AutomationNodeData;
      return { id: n.id, type: d.nodeType, position: n.position, config: d.config, title: d.title };
    });
    const edges: AutomationEdge[] = rfEdges.map((e) => ({ id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle ?? undefined }));
    return [nodes, edges];
  }, [rfNodes, rfEdges]);

  const autoLayout = useCallback(() => setRfNodes((ns) => layout(ns, rfEdges)), [rfEdges, setRfNodes]);

  const allGraphNodes: AutomationNode[] = useMemo(() => rfNodes.map((n) => {
    const d = n.data as AutomationNodeData;
    return { id: n.id, type: d.nodeType, position: n.position, config: d.config, title: d.title };
  }), [rfNodes]);

  // Must-fix problems that block Save and Publish (e.g. a "Field updated" trigger with no field).
  const blockers = useMemo(() => clientBlockers(allGraphNodes), [allGraphNodes]);
  const blockedTitle = blockers.length ? `Fix first: ${blockers.join(" ")}` : undefined;

  return (
    <div className="flex h-full on-crm">
      {/* Palette */}
      {paletteOpen && (
        <div className="w-[180px] shrink-0 border-r border-[var(--on-border)] bg-[var(--on-page-bg)] overflow-y-auto p-2">
          {PALETTE.map((grp) => (
            <div key={grp.group} className="mb-3">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--on-text-muted)] px-1 mb-1">{grp.label}</div>
              {grp.types.map((t) => {
                const meta = NODE_META[t];
                const soon = COMING_SOON_NODE_TYPES.has(t);
                return (
                  <button key={t} onClick={() => addNode(t)} disabled={soon}
                    title={soon ? `${meta.label}: coming soon` : undefined}
                    className="w-full flex items-center gap-2 px-2 py-1.5 text-[12px] text-[var(--on-text)] rounded hover:bg-[var(--on-row-hover)] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-transparent">
                    <span className="w-2 h-2 rounded-full" style={{ background: meta.color }} />
                    <span className="flex-1 text-left truncate">{meta.label}</span>
                    {soon ? (
                      <span className="text-[9px] px-1 rounded bg-amber-100 text-amber-700 whitespace-nowrap">coming soon</span>
                    ) : meta.gated && <span className="text-[9px] text-amber-600">soon</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* Canvas */}
      <div className="flex-1 relative">
        <ReactFlow
          nodes={rfNodes} edges={rfEdges}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
          nodeTypes={nodeTypes}
          onNodeClick={(_, n) => setSelectedId(n.id)}
          onEdgeClick={(_, edge) => {
            if (window.confirm("Delete this connection?")) {
              setRfEdges((es) => es.filter((e) => e.id !== edge.id));
            }
          }}
          edgesFocusable
          onPaneClick={() => setSelectedId(null)}
          fitView fitViewOptions={{ maxZoom: 1, padding: 0.35 }}
          minZoom={0.2} maxZoom={1.5} defaultViewport={{ x: 0, y: 0, zoom: 1 }}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="var(--on-border)" gap={18} />
          <Controls />
          <MiniMap pannable zoomable nodeColor={(n) => NODE_META[(n.data as AutomationNodeData).nodeType]?.color || "#ccc"} />
          <Panel position="top-left">
            <button onClick={() => setPaletteOpen((o) => !o)} title="Toggle palette"
              className="flex items-center gap-1 px-2 py-1 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-sm text-[var(--on-text)]">
              <Plus size={13} /> Nodes
            </button>
          </Panel>
          <Panel position="top-right">
            <div className="flex items-center gap-2">
              {p.onTogglePerf && (
                <button onClick={p.onTogglePerf}
                  className={`flex items-center gap-1 px-2.5 py-1.5 text-[12px] rounded border shadow-sm ${p.perfMode ? "bg-[var(--on-blue)] text-white border-[var(--on-blue)]" : "bg-[var(--on-surface)] text-[var(--on-text)] border-[var(--on-border)]"}`}>
                  {p.perfMode ? <Pencil size={13} /> : <Activity size={13} />} {p.perfMode ? "Edit" : "Performance"}
                </button>
              )}
              {p.onOpenRuns && (
                <button onClick={p.onOpenRuns} title="View the detailed run log"
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-sm text-[var(--on-text)]">
                  <ScrollText size={13} /> Runs
                </button>
              )}
              <button onClick={autoLayout} title="Auto-layout"
                className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-sm text-[var(--on-text)]">
                <LayoutGrid size={13} /> Tidy
              </button>
              <button onClick={() => { const [n, e] = toGraph(); p.onSave(n, e); }} disabled={p.saving || blockers.length > 0} title={blockedTitle}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-sm text-[var(--on-text)] disabled:opacity-60">
                {p.saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Save
              </button>
              <button onClick={() => { const [n, e] = toGraph(); p.onPublish(n, e); }} disabled={p.publishing || blockers.length > 0} title={blockedTitle}
                className="flex items-center gap-1 px-3 py-1.5 text-[12px] bg-[var(--on-blue)] text-white rounded shadow-sm disabled:opacity-60">
                {p.publishing ? <Loader2 size={13} className="animate-spin" /> : <Rocket size={13} />} Publish
              </button>
            </div>
          </Panel>
          {blockers.length > 0 && (
            <Panel position="top-center">
              <div role="alert" className="mt-10 bg-red-50 border border-red-200 text-red-700 text-[12px] rounded px-3 py-1.5 shadow">
                Can't save yet: {blockers.join(" ")}
              </div>
            </Panel>
          )}
          {p.validation && (!p.validation.ok || (p.validation.warnings?.length ?? 0) > 0) && (
            <Panel position="bottom-center">
              <div className="space-y-2 max-w-[560px]">
                {!p.validation.ok && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-[12px] rounded px-3 py-2 shadow">
                    <div className="font-semibold mb-1">Can't publish — fix these:</div>
                    <ul className="list-disc ml-4 space-y-0.5">
                      {p.validation.errors.slice(0, 6).map((e, i) => <li key={i}>{e.message}</li>)}
                    </ul>
                  </div>
                )}
                {(p.validation.warnings?.length ?? 0) > 0 && (
                  <div className="bg-amber-50 border border-amber-200 text-amber-800 text-[12px] rounded px-3 py-2 shadow">
                    <div className="font-semibold mb-1">
                      {p.validation.ok ? "Published — but check these:" : "Also worth checking:"}
                    </div>
                    <ul className="list-disc ml-4 space-y-0.5">
                      {p.validation.warnings.slice(0, 6).map((w, i) => {
                        // The backend stays dependency-free, so it can't know the field
                        // keys — we resolve the "did you mean" here from the registry.
                        const tag = /^Merge tag \{\{(.+?)\}\}/.exec(w.message)?.[1];
                        const suggestion = tag ? suggestFieldForTag(tag, fields) : null;
                        return (
                          <li key={i}>
                            {w.message}
                            {suggestion && (
                              <> Did you mean <code className="font-mono">{`{{${suggestion}}}`}</code>?</>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </Panel>
          )}
        </ReactFlow>
      </div>

      {/* Config drawer */}
      <NodeConfigDrawer
        node={selectedNode}
        allNodes={allGraphNodes}
        fields={fields}
        onChange={(config) => patchSelected({ config })}
        onTitleChange={(title) => patchSelected({ title })}
        onDelete={deleteSelected}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}
