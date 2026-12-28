/**
 * WhatsApp flow canvas — React Flow board forked from the automations canvas.
 * Key differences: output handles are config-driven (buttons/rows), a start-step flag,
 * choice-labelled edges, and deleting a button prunes its edges. Save/Publish/Test are
 * delegated to the page.
 */
import { useCallback, useMemo, useState } from "react";
import {
  ReactFlow, Background, Controls, MiniMap, Panel,
  useNodesState, useEdgesState, addEdge, MarkerType, useUpdateNodeInternals,
  type Node, type Edge, type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import dagre from "@dagrejs/dagre";
import { Plus, LayoutGrid, Save, Rocket, Loader2, Activity, Pencil, Smartphone } from "lucide-react";
import FlowNodeCard, { type FlowNodeData } from "./FlowNodeCard";
import { FLOW_NODE_META, FLOW_PALETTE, handlesFor } from "./flowNodeCatalog";
import type { FlowNode, FlowEdge, FlowNodeType, WhatsAppFlow, FlowNodeStats, FlowValidationResult } from "@/types/whatsappFlow";

const nodeTypes = { flowNode: FlowNodeCard };
const NODE_W = 220, NODE_H = 100;
const newId = () => (crypto?.randomUUID ? crypto.randomUUID() : `n_${Date.now()}_${Math.floor(Math.random() * 1e6)}`);

function layout(nodes: Node[], edges: Edge[]): Node[] {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "TB", nodesep: 70, ranksep: 80 });
  g.setDefaultEdgeLabel(() => ({}));
  nodes.forEach((n) => g.setNode(n.id, { width: NODE_W, height: NODE_H }));
  edges.forEach((e) => g.setEdge(e.source, e.target));
  dagre.layout(g);
  return nodes.map((n) => {
    const p = g.node(n.id);
    return { ...n, position: { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 } };
  });
}

interface Props {
  initialNodes: FlowNode[];
  initialEdges: FlowEdge[];
  startNodeId: string;
  flows: WhatsAppFlow[];
  currentFlowId: string;
  saving?: boolean;
  publishing?: boolean;
  testing?: boolean;
  validation?: FlowValidationResult | null;
  perfMode?: boolean;
  perfStats?: FlowNodeStats[];
  onTogglePerf?: () => void;
  onSave: (nodes: FlowNode[], edges: FlowEdge[], startNodeId: string) => void;
  onPublish: (nodes: FlowNode[], edges: FlowEdge[], startNodeId: string) => void;
  onTest: (phone: string) => void;
  DrawerComponent: React.ComponentType<{
    node: FlowNode | null;
    flows: WhatsAppFlow[];
    currentFlowId: string;
    isStart: boolean;
    onChange: (config: Record<string, unknown>) => void;
    onTitleChange: (title: string) => void;
    onSetStart: () => void;
    onDelete: () => void;
    onClose: () => void;
  }>;
}

export default function FlowCanvas(p: Props) {
  const updateNodeInternals = useUpdateNodeInternals();
  const [startNodeId, setStartNodeId] = useState(p.startNodeId);
  const statsByNode = useMemo(() => {
    const m: Record<string, FlowNodeStats> = {};
    (p.perfStats || []).forEach((s) => { m[s.nodeId] = s; });
    return m;
  }, [p.perfStats]);

  const toRfNode = useCallback((n: FlowNode): Node => ({
    id: n.id,
    type: "flowNode",
    position: n.position || { x: 0, y: 0 },
    data: {
      nodeType: n.type, config: n.config || {}, title: n.title,
      isStart: n.id === p.startNodeId,
      perfMode: p.perfMode, stats: statsByNode[n.id],
    } as FlowNodeData,
  }), [p.perfMode, statsByNode, p.startNodeId]);

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<Node>(
    p.initialNodes.length
      ? p.initialNodes.some((n) => n.position?.x || n.position?.y)
        ? p.initialNodes.map(toRfNode)
        : layout(p.initialNodes.map(toRfNode), p.initialEdges.map((e) => ({ id: e.id, source: e.source, target: e.target })))
      : []
  );
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>(
    p.initialEdges.map((e) => ({
      id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle,
      markerEnd: { type: MarkerType.ArrowClosed },
    }))
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [testPhone, setTestPhone] = useState("");
  const [showTest, setShowTest] = useState(false);

  const onConnect = useCallback((c: Connection) =>
    setRfEdges((eds) => addEdge({ ...c, markerEnd: { type: MarkerType.ArrowClosed } }, eds)), [setRfEdges]);

  const addNode = useCallback((type: FlowNodeType) => {
    const meta = FLOW_NODE_META[type];
    const id = newId();
    const node: Node = {
      id, type: "flowNode",
      position: { x: 140 + Math.random() * 80, y: 140 + Math.random() * 80 },
      data: { nodeType: type, config: JSON.parse(JSON.stringify(meta.defaultConfig)), isStart: false, perfMode: p.perfMode } as FlowNodeData,
    };
    setRfNodes((ns) => [...ns, node]);
    setSelectedId(id);
  }, [setRfNodes, p.perfMode]);

  const selectedNode: FlowNode | null = useMemo(() => {
    const n = rfNodes.find((x) => x.id === selectedId);
    if (!n) return null;
    const d = n.data as FlowNodeData;
    return { id: n.id, type: d.nodeType, position: n.position, config: d.config, title: d.title };
  }, [rfNodes, selectedId]);

  /** Patch the selected node; prune edges whose button/row handle no longer exists. */
  const patchSelected = useCallback((patch: Partial<FlowNodeData>) => {
    if (!selectedId) return;
    setRfNodes((ns) => ns.map((n) => (n.id === selectedId ? { ...n, data: { ...n.data, ...patch } } : n)));
    if (patch.config) {
      const d = rfNodes.find((n) => n.id === selectedId)?.data as FlowNodeData | undefined;
      if (d) {
        const valid = new Set(handlesFor({ type: d.nodeType, config: patch.config as Record<string, unknown> }).map((h) => h.id));
        setRfEdges((es) => es.filter((e) => e.source !== selectedId || valid.has(e.sourceHandle ?? "default")));
      }
      updateNodeInternals(selectedId);
    }
  }, [selectedId, setRfNodes, setRfEdges, rfNodes, updateNodeInternals]);

  const deleteSelected = useCallback(() => {
    setRfNodes((ns) => ns.filter((n) => n.id !== selectedId));
    setRfEdges((es) => es.filter((e) => e.source !== selectedId && e.target !== selectedId));
    setSelectedId(null);
  }, [selectedId, setRfNodes, setRfEdges]);

  const setAsStart = useCallback(() => {
    if (!selectedId) return;
    setStartNodeId(selectedId);
    setRfNodes((ns) => ns.map((n) => ({ ...n, data: { ...n.data, isStart: n.id === selectedId } })));
  }, [selectedId, setRfNodes]);

  const toGraph = useCallback((): [FlowNode[], FlowEdge[]] => {
    const nodes: FlowNode[] = rfNodes.map((n) => {
      const d = n.data as FlowNodeData;
      return { id: n.id, type: d.nodeType, position: n.position, config: d.config, ...(d.title ? { title: d.title } : {}) };
    });
    const edges: FlowEdge[] = rfEdges.map((e) => ({
      id: e.id, source: e.source, target: e.target,
      ...(e.sourceHandle ? { sourceHandle: e.sourceHandle } : {}),
    }));
    return [nodes, edges];
  }, [rfNodes, rfEdges]);

  const autoLayout = useCallback(() => setRfNodes((ns) => layout(ns, rfEdges)), [rfEdges, setRfNodes]);
  const Drawer = p.DrawerComponent;

  return (
    <div className="flex h-full on-crm">
      {paletteOpen && (
        <div className="w-[190px] shrink-0 border-r border-[var(--on-border)] bg-[var(--on-page-bg)] overflow-y-auto p-2">
          {FLOW_PALETTE.map((grp) => (
            <div key={grp.group} className="mb-3">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--on-text-muted)] px-1 mb-1">{grp.label}</div>
              {grp.types.map((t) => {
                const meta = FLOW_NODE_META[t];
                return (
                  <button key={t} onClick={() => addNode(t)}
                    className="w-full flex items-center gap-2 px-2 py-1.5 text-[12px] text-[var(--on-text)] rounded hover:bg-[var(--on-row-hover)]">
                    <span className="w-2 h-2 rounded-full" style={{ background: meta.color }} />
                    <span className="flex-1 text-left truncate">{meta.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      <div className="flex-1 relative">
        <ReactFlow
          nodes={rfNodes} edges={rfEdges}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
          nodeTypes={nodeTypes}
          onNodeClick={(_, n) => setSelectedId(n.id)}
          onPaneClick={() => setSelectedId(null)}
          fitView fitViewOptions={{ maxZoom: 1, padding: 0.35 }}
          minZoom={0.2} maxZoom={1.5}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="var(--on-border)" gap={18} />
          <Controls />
          <MiniMap pannable zoomable nodeColor={(n) => FLOW_NODE_META[(n.data as FlowNodeData).nodeType]?.color || "#ccc"} />
          <Panel position="top-left">
            <button onClick={() => setPaletteOpen((o) => !o)}
              className="flex items-center gap-1 px-2 py-1 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-sm text-[var(--on-text)]">
              <Plus size={13} /> Steps
            </button>
          </Panel>
          <Panel position="top-right">
            <div className="flex items-center gap-2">
              {p.onTogglePerf && (
                <button onClick={p.onTogglePerf}
                  className={`flex items-center gap-1 px-2.5 py-1.5 text-[12px] rounded border shadow-sm ${p.perfMode ? "bg-[var(--on-blue)] text-white border-[var(--on-blue)]" : "bg-[var(--on-surface)] text-[var(--on-text)] border-[var(--on-border)]"}`}>
                  {p.perfMode ? <Pencil size={13} /> : <Activity size={13} />} {p.perfMode ? "Edit" : "Stats"}
                </button>
              )}
              <button onClick={autoLayout} className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-sm text-[var(--on-text)]">
                <LayoutGrid size={13} /> Tidy
              </button>
              {showTest ? (
                <span className="flex items-center gap-1 bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-sm px-2 py-1">
                  <input autoFocus value={testPhone} onChange={(e) => setTestPhone(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && testPhone.trim()) { p.onTest(testPhone.trim()); setShowTest(false); } }}
                    placeholder="+1 555 000 1111" className="w-[130px] text-[12px] bg-transparent outline-none text-[var(--on-text)]" />
                  <button onClick={() => { if (testPhone.trim()) { p.onTest(testPhone.trim()); setShowTest(false); } }}
                    className="text-[12px] text-[var(--on-blue)]">Send</button>
                </span>
              ) : (
                <button onClick={() => setShowTest(true)} disabled={p.testing}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-sm text-[var(--on-text)] disabled:opacity-60">
                  {p.testing ? <Loader2 size={13} className="animate-spin" /> : <Smartphone size={13} />} Test
                </button>
              )}
              <button onClick={() => { const [n, e] = toGraph(); p.onSave(n, e, startNodeId); }} disabled={p.saving}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-sm text-[var(--on-text)] disabled:opacity-60">
                {p.saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Save
              </button>
              <button onClick={() => { const [n, e] = toGraph(); p.onPublish(n, e, startNodeId); }} disabled={p.publishing}
                className="flex items-center gap-1 px-3 py-1.5 text-[12px] bg-[var(--on-blue)] text-white rounded shadow-sm disabled:opacity-60">
                {p.publishing ? <Loader2 size={13} className="animate-spin" /> : <Rocket size={13} />} Publish
              </button>
            </div>
          </Panel>
          {p.validation && !p.validation.ok && (
            <Panel position="bottom-center">
              <div className="bg-red-50 border border-red-200 text-red-700 text-[12px] rounded px-3 py-2 max-w-[560px] shadow">
                <div className="font-semibold mb-1">Can't publish — fix these:</div>
                <ul className="list-disc ml-4 space-y-0.5">
                  {p.validation.errors.slice(0, 6).map((e, i) => <li key={i}>{e.message}</li>)}
                </ul>
              </div>
            </Panel>
          )}
        </ReactFlow>
      </div>

      <Drawer
        node={selectedNode}
        flows={p.flows}
        currentFlowId={p.currentFlowId}
        isStart={selectedId === startNodeId}
        onChange={(config) => patchSelected({ config })}
        onTitleChange={(title) => patchSelected({ title })}
        onSetStart={setAsStart}
        onDelete={deleteSelected}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}
