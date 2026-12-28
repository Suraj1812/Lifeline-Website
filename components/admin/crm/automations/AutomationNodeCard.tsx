/**
 * Custom React Flow node for the automation canvas. Renders the catalog metadata, a red dot
 * for incomplete config, optional Performance-Mode counters, and the node's handles (one target
 * on top except triggers; one source per output handle on the bottom).
 */
import { Handle, Position, type NodeProps } from "@xyflow/react";
import * as Icons from "lucide-react";
import { NODE_META, HANDLE_LABEL, COMING_SOON_NODE_TYPES, COMING_SOON_TRIGGER_TYPES, type NodeMeta } from "./nodeCatalog";
import type { NodeType, TriggerType } from "@/types/automationGraph";

export interface AutomationNodeData extends Record<string, unknown> {
  nodeType: NodeType;
  config: Record<string, unknown>;
  title?: string;
  /** Performance-Mode counters (optional). */
  hereNow?: number;
  passedThrough?: number;
  converted?: number;
  perfMode?: boolean;
}

const FallbackIcon = Icons.Circle;

export default function AutomationNodeCard({ data, selected }: NodeProps) {
  const d = data as AutomationNodeData;
  const meta: NodeMeta = NODE_META[d.nodeType];
  if (!meta) return null;
  const Icon = (Icons as Record<string, typeof FallbackIcon>)[meta.icon] ?? FallbackIcon;
  const incomplete = !meta.isComplete(d.config || {});
  const isTrigger = meta.group === "trigger";
  // Not live yet (old automations can still hold these): label stays, plus a "soon" chip.
  const soon = !!meta.gated || COMING_SOON_NODE_TYPES.has(d.nodeType)
    || (isTrigger && COMING_SOON_TRIGGER_TYPES.has(d.config?.triggerType as TriggerType));

  return (
    <div
      style={{
        borderColor: selected ? meta.color : "var(--on-border)",
        boxShadow: selected ? `0 0 0 2px ${meta.color}33` : "0 1px 2px rgba(0,0,0,0.06)",
      }}
      className="rounded-lg border bg-[var(--on-surface)] min-w-[190px] max-w-[230px] text-[var(--on-text)]"
    >
      {!isTrigger && <Handle type="target" position={Position.Top} style={{ background: "var(--on-border)" }} />}

      <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--on-border)]">
        <span className="flex items-center justify-center w-6 h-6 rounded" style={{ background: `${meta.color}1a`, color: meta.color }}>
          <Icon size={15} />
        </span>
        <span className="text-[13px] font-semibold flex-1 truncate">{d.title || meta.label}</span>
        {incomplete && !soon && (
          <span title="Needs configuration" className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
        )}
        {soon && (
          <span title="Coming soon: can't be published yet" className="text-[10px] px-1 rounded bg-amber-100 text-amber-700">soon</span>
        )}
      </div>

      <div className="px-3 py-2 text-[11px] text-[var(--on-text-muted)] truncate">{meta.summarize(d.config || {})}</div>

      {d.perfMode && (
        <div className="flex gap-3 px-3 pb-2 text-[10px]" style={{ color: meta.color }}>
          {typeof d.hereNow === "number" && <span title="Here now">● {d.hereNow}</span>}
          {typeof d.passedThrough === "number" && <span title="Passed through">↻ {d.passedThrough}</span>}
          {typeof d.converted === "number" && meta.group === "goal" && <span title="Converted">✓ {d.converted}</span>}
        </div>
      )}

      {/* Source handles: spread evenly across the bottom; labelled for branches. */}
      {meta.handles.map((h, i) => {
        const left = meta.handles.length === 1 ? 0.5 : (i + 1) / (meta.handles.length + 1);
        return (
          <Handle
            key={h}
            id={h}
            type="source"
            position={Position.Bottom}
            style={{ left: `${left * 100}%`, background: meta.color }}
          >
            {HANDLE_LABEL[h] && (
              <span className="absolute top-2 -translate-x-1/2 text-[9px] text-[var(--on-text-muted)] whitespace-nowrap">
                {HANDLE_LABEL[h]}
              </span>
            )}
          </Handle>
        );
      })}
    </div>
  );
}
