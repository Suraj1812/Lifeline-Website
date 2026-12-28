/**
 * Flow node catalog — display metadata + config defaults + completeness per node type.
 * Drives the palette, node cards, config drawer, and red-dot validation hints.
 *
 * Unlike the automations catalog, output handles are PER-NODE (a menu's buttons/rows),
 * resolved by `handlesFor(node)` — not a static list per type.
 */
import type { FlowNode, FlowNodeType, MessageButtonsConfig, ListConfig, TemplateStartConfig } from "@/types/whatsappFlow";

export type FlowNodeGroup = "start" | "message" | "action" | "flow";

export interface FlowNodeMeta {
  type: FlowNodeType;
  label: string;
  group: FlowNodeGroup;
  icon: string; // lucide name
  color: string;
  summarize: (config: Record<string, unknown>) => string;
  isComplete: (config: Record<string, unknown>) => boolean;
  defaultConfig: Record<string, unknown>;
}

const s = (v: unknown): string => (typeof v === "string" ? v : "");

export const FLOW_NODE_META: Record<FlowNodeType, FlowNodeMeta> = {
  "template-start": {
    type: "template-start", label: "Template start", group: "start", icon: "Rocket", color: "#7c5cff",
    summarize: (c) => (c.templateName ? `Template: ${s(c.templateName)}` : c.templateId ? "Template chosen" : "Choose an approved template"),
    isComplete: (c) => !!c.templateId,
    defaultConfig: { templateId: "", templateName: "", buttons: [] },
  },
  "message-buttons": {
    type: "message-buttons", label: "Message + buttons", group: "message", icon: "MessageSquare", color: "#22a06b",
    summarize: (c) => {
      const cfg = c as unknown as MessageButtonsConfig;
      const btns = (cfg.buttons || []).map((b) => b.title).filter(Boolean).join(" | ");
      return cfg.bodyText ? `${cfg.bodyText.slice(0, 40)}${btns ? ` [${btns}]` : ""}` : "Write the message + buttons";
    },
    isComplete: (c) => {
      const cfg = c as unknown as MessageButtonsConfig;
      return !!cfg.bodyText && (cfg.buttons || []).length > 0 && (cfg.buttons || []).every((b) => !!b.title.trim());
    },
    defaultConfig: { bodyText: "", buttons: [{ id: "btn_1", title: "" }] },
  },
  list: {
    type: "list", label: "List menu", group: "message", icon: "List", color: "#22a06b",
    summarize: (c) => {
      const cfg = c as unknown as ListConfig;
      const rows = (cfg.sections || []).flatMap((x) => x.rows || []);
      return cfg.bodyText ? `${cfg.bodyText.slice(0, 40)} (${rows.length} options)` : "Write the message + options";
    },
    isComplete: (c) => {
      const cfg = c as unknown as ListConfig;
      const rows = (cfg.sections || []).flatMap((x) => x.rows || []);
      return !!cfg.bodyText && !!cfg.buttonLabel && rows.length > 0 && rows.every((r) => !!r.title.trim());
    },
    defaultConfig: { bodyText: "", buttonLabel: "View options", sections: [{ rows: [{ id: "row_1", title: "" }] }] },
  },
  "text-capture": {
    type: "text-capture", label: "Ask a question", group: "message", icon: "MessageCircleQuestion", color: "#2d8cff",
    summarize: (c) => (c.promptText ? `${s(c.promptText).slice(0, 40)} → ${s(c.saveToField) || "?"}` : "Ask + save the reply"),
    isComplete: (c) => !!c.promptText && !!c.saveToField,
    defaultConfig: { promptText: "", saveToField: "" },
  },
  "send-text": {
    type: "send-text", label: "Send text", group: "message", icon: "Type", color: "#22a06b",
    summarize: (c) => (c.bodyText ? s(c.bodyText).slice(0, 50) : "Write the message"),
    isComplete: (c) => !!c.bodyText,
    defaultConfig: { bodyText: "" },
  },
  "crm-action": {
    type: "crm-action", label: "CRM action", group: "action", icon: "Database", color: "#d4a017",
    summarize: (c) => {
      const parts: string[] = [];
      const cfg = c as { addTags?: string[]; removeTags?: string[]; setStage?: string; notifyStaff?: boolean };
      if (cfg.addTags?.length) parts.push(`+${cfg.addTags.join(",")}`);
      if (cfg.removeTags?.length) parts.push(`−${cfg.removeTags.join(",")}`);
      if (cfg.setStage) parts.push(`→ ${cfg.setStage}`);
      if (cfg.notifyStaff) parts.push("notify staff");
      return parts.join(" · ") || "Choose the CRM actions";
    },
    isComplete: (c) => {
      const cfg = c as { addTags?: string[]; removeTags?: string[]; setStage?: string; setFields?: Record<string, string>; notifyStaff?: boolean };
      return !!(cfg.addTags?.length || cfg.removeTags?.length || cfg.setStage || Object.keys(cfg.setFields || {}).length || cfg.notifyStaff);
    },
    defaultConfig: { addTags: [], removeTags: [], setStage: "", notifyStaff: false },
  },
  jump: {
    type: "jump", label: "Jump to flow", group: "flow", icon: "CornerUpRight", color: "#2d8cff",
    summarize: (c) => (c.targetFlowId ? "→ another flow" : "Choose the flow"),
    isComplete: (c) => !!c.targetFlowId,
    defaultConfig: { targetFlowId: "" },
  },
  handoff: {
    type: "handoff", label: "Hand off to team", group: "flow", icon: "Headset", color: "#e5484d",
    summarize: () => "Stop the bot + notify staff",
    isComplete: () => true,
    defaultConfig: {},
  },
  end: {
    type: "end", label: "End", group: "flow", icon: "Square", color: "#64748b",
    summarize: () => "Flow ends here",
    isComplete: () => true,
    defaultConfig: {},
  },
};

/** Per-node output handles: menu buttons / list rows / template buttons / default / none. */
export function handlesFor(node: Pick<FlowNode, "type" | "config">): Array<{ id: string; label: string }> {
  const c = node.config as Record<string, unknown>;
  switch (node.type) {
    case "message-buttons": {
      const buttons = ((c.buttons as Array<{ id: string; title: string }>) || []);
      return buttons.map((b, i) => ({ id: b.id, label: b.title || `Button ${i + 1}` }));
    }
    case "template-start": {
      const buttons = ((c.buttons as Array<{ id: string; title: string }>) || []);
      return buttons.map((b, i) => ({ id: b.id, label: b.title || `Button ${i + 1}` }));
    }
    case "list": {
      const cfg = c as unknown as ListConfig;
      return (cfg.sections || []).flatMap((sec) => (sec.rows || []).map((r, i) => ({ id: r.id, label: r.title || `Option ${i + 1}` })));
    }
    case "text-capture":
    case "send-text":
    case "crm-action":
      return [{ id: "default", label: "" }];
    default:
      return [];
  }
}

export const FLOW_PALETTE: { group: FlowNodeGroup; label: string; types: FlowNodeType[] }[] = [
  { group: "start", label: "Start (cold contacts)", types: ["template-start"] },
  { group: "message", label: "Messages", types: ["message-buttons", "list", "text-capture", "send-text"] },
  { group: "action", label: "Actions", types: ["crm-action"] },
  { group: "flow", label: "Flow", types: ["jump", "handoff", "end"] },
];
