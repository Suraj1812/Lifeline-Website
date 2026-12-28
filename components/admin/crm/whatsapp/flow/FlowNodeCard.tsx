/**
 * Custom React Flow node for the WhatsApp flow canvas. Fork of the automations node card
 * with one key evolution: output handles are CONFIG-DRIVEN (one per button/list row),
 * labelled with the button title, so edges read "tap this choice → go there".
 */
import { Handle, Position, type NodeProps } from "@xyflow/react";
import * as Icons from "lucide-react";
import { FLOW_NODE_META, handlesFor, type FlowNodeMeta } from "./flowNodeCatalog";
import type { FlowNodeType, FlowNodeStats } from "@/types/whatsappFlow";

export interface FlowNodeData extends Record<string, unknown> {
  nodeType: FlowNodeType;
  config: Record<string, unknown>;
  title?: string;
  isStart?: boolean;
  perfMode?: boolean;
  stats?: FlowNodeStats;
}

const FallbackIcon = Icons.Circle;

export default function FlowNodeCard({ data, selected }: NodeProps) {
  const d = data as FlowNodeData;
  const meta: FlowNodeMeta = FLOW_NODE_META[d.nodeType];
  if (!meta) return null;
  const Icon = (Icons as Record<string, typeof FallbackIcon>)[meta.icon] ?? FallbackIcon;
  const incomplete = !meta.isComplete(d.config || {});
  const handles = handlesFor({ type: d.nodeType, config: d.config || {} });
  const isEntry = d.nodeType === "template-start";
  const tappedTotal = d.stats?.tapped ? Object.values(d.stats.tapped).reduce((a, b) => a + b, 0) : 0;

  return (
    <div
      style={{
        borderColor: selected ? meta.color : d.isStart ? `${meta.color}88` : "var(--on-border)",
        boxShadow: selected ? `0 0 0 2px ${meta.color}33` : "0 1px 2px rgba(0,0,0,0.06)",
      }}
      className="rounded-lg border bg-[var(--on-surface)] min-w-[200px] max-w-[240px] text-[var(--on-text)]"
    >
      {!isEntry && <Handle type="target" position={Position.Top} style={{ background: "var(--on-border)" }} />}

      <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--on-border)]">
        <span className="flex items-center justify-center w-6 h-6 rounded" style={{ background: `${meta.color}1a`, color: meta.color }}>
          <Icon size={15} />
        </span>
        <span className="text-[13px] font-semibold flex-1 truncate">{d.title || meta.label}</span>
        {d.isStart && <span className="text-[9px] px-1 rounded bg-[var(--on-blue-soft)] text-[var(--on-blue)]">START</span>}
        {incomplete && <span title="Needs configuration" className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />}
      </div>

      <div className="px-3 py-2 text-[11px] text-[var(--on-text-muted)] break-words">{meta.summarize(d.config || {})}</div>

      {d.perfMode && d.stats && (
        <div className="flex gap-3 px-3 pb-1.5 text-[10px]" style={{ color: meta.color }}>
          {typeof d.stats.reached === "number" && <span title="Reached">● {d.stats.reached}</span>}
          {tappedTotal > 0 && <span title="Taps">👆 {tappedTotal}</span>}
          {typeof d.stats.typed === "number" && d.stats.typed > 0 && <span title="Typed instead of tapping">⌨ {d.stats.typed}</span>}
        </div>
      )}

      {/* Choice labels row — one per handle so staff can see which button leads where. */}
      {handles.length > 1 && (
        <div className="flex justify-between px-2 pb-1 gap-1">
          {handles.map((h) => (
            <span key={h.id} className="text-[9px] text-[var(--on-text-muted)] truncate max-w-[70px]" title={h.label}>
              {h.label}
              {d.perfMode && d.stats?.tapped?.[h.id] != null && (
                <b style={{ color: meta.color }}> {d.stats.tapped[h.id]}</b>
              )}
            </span>
          ))}
        </div>
      )}

      {handles.map((h, i) => {
        const left = handles.length === 1 ? 0.5 : (i + 1) / (handles.length + 1);
        return (
          <Handle
            key={h.id}
            id={h.id}
            type="source"
            position={Position.Bottom}
            style={{ left: `${left * 100}%`, background: meta.color }}
          />
        );
      })}
    </div>
  );
}
