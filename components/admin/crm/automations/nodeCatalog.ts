/**
 * Node catalog — display metadata + config schema for every automation node type.
 * Drives the palette, the node cards, the config drawer, and client-side completeness checks.
 */
import type { AutomationNode, NodeType, TriggerType } from "@/types/automationGraph";

export type NodeGroup = "trigger" | "action" | "flow" | "goal";

export interface NodeMeta {
  type: NodeType;
  label: string;
  group: NodeGroup;
  /** Lucide icon name (resolved in the card). */
  icon: string;
  /** Accent color (Ontraport-style: actions green, flow blue, goals gold, triggers purple). */
  color: string;
  /** Gated channels render but cannot be published. */
  gated?: boolean;
  /** Output handles this node emits (default 'default'). Branch nodes emit multiple. */
  handles: string[];
  /** Short human summary of the node's config, for the card body. */
  summarize: (config: Record<string, unknown>) => string;
  /** Returns true if config is complete enough to publish (drives the red dot). */
  isComplete: (config: Record<string, unknown>) => boolean;
  defaultConfig: Record<string, unknown>;
}

const s = (v: unknown): string => (typeof v === "string" ? v : "");

export const TRIGGER_TYPES: { value: TriggerType; label: string }[] = [
  { value: "lead-created", label: "Lead created" },
  { value: "stage-changed", label: "Stage changed" },
  { value: "tag-added", label: "Tag added" },
  { value: "tag-removed", label: "Tag removed" },
  { value: "field-updated", label: "Field updated" },
  { value: "form-submitted", label: "Form submitted" },
  { value: "booking-created", label: "Booking created" },
  { value: "page-visited", label: "Page visited" },
  { value: "date-absolute", label: "On a specific date" },
  { value: "date-relative-to-field", label: "Relative to a date field" },
  { value: "payment-received", label: "Payment received" },
  { value: "payment-started", label: "Payment started" },
  { value: "payment-failed", label: "Payment failed" },
  { value: "invoice-sent", label: "Invoice sent" },
  { value: "invoice-opened", label: "Invoice opened" },
  { value: "store-checkout-abandoned", label: "Store checkout abandoned" },
  { value: "new-caller", label: "New caller" },
  { value: "contact-assigned", label: "Contact assigned" },
];

/** Registered trigger types kept OUT of the pickers until a later release emits them. Release 2 shows payment + invoice. */
export const HIDDEN_TRIGGER_TYPES: ReadonlySet<TriggerType> = new Set<TriggerType>([
  "store-checkout-abandoned",
  "new-caller",
  "contact-assigned",
]);

/** Shown but not selectable: nothing emits these yet, and the server refuses to publish them. */
export const COMING_SOON_TRIGGER_TYPES: ReadonlySet<TriggerType> = new Set<TriggerType>([
  "date-absolute",
  "date-relative-to-field",
  "page-visited",
]);

/** Palette items shown with a "coming soon" chip that cannot be added. Old nodes still render. */
export const COMING_SOON_NODE_TYPES: ReadonlySet<NodeType> = new Set<NodeType>(["goal", "create-task"]);

/** Trigger options for a picker: hidden types are left out unless one is the current value. */
export function triggerOptions(current: string): { value: TriggerType; label: string; comingSoon: boolean }[] {
  return TRIGGER_TYPES
    .filter((t) => !HIDDEN_TRIGGER_TYPES.has(t.value) || t.value === current)
    .map((t) => ({ ...t, comingSoon: COMING_SOON_TRIGGER_TYPES.has(t.value) }));
}

/** Notification lists a "Notify staff" step can address (settings/notifications recipient keys). */
export const NOTIFY_STAFF_LISTS: { value: string; label: string }[] = [
  { value: "enrollment-created", label: "New Enrollment list" },
  { value: "order-created", label: "New Order list" },
  { value: "lead-program-inquiry", label: "Program inquiry list" },
  { value: "lead-callback-request", label: "Callback request list" },
];

/**
 * Top-level contact keys whose changes never fire "Field updated" (mirror of the server's
 * FIELD_EVENT_BLACKLIST in functions/src/automations/graph/publishers.ts).
 */
export const FIELD_UPDATED_BLACKLIST: ReadonlySet<string> = new Set<string>([
  "updatedAt", "createdAt", "stageChangedAt", "lastContactedAt", "followUpCount", "score", "importSilent",
  "phoneE164Enc", "emailEnc", "statusEvents", "notified", "_writeBy", "_writeAt", "_automationId", "_runId",
  "lastActiveAt", "lastActiveType", "stage", "tags", "firstName", "lastName", "email", "phone",
]);

/** SMS body limit: 3 segments of 160 characters. */
export const SMS_MAX_CHARS = 480;

/** Problems the builder must fix before Save or Publish (beyond the server's publish gate). */
export function clientBlockers(nodes: AutomationNode[]): string[] {
  const out: string[] = [];
  for (const n of nodes) {
    if (n.type === "trigger" && n.config?.triggerType === "field-updated" && !n.config?.fieldKey) {
      out.push("The “Field updated” trigger needs a field.");
    }
  }
  return out;
}

const notifyRecipientsComplete = (r: unknown): boolean => {
  if (!r || typeof r !== "object") return false;
  const rec = r as { mode?: unknown; list?: unknown; userIds?: unknown };
  if (rec.mode === "list") return typeof rec.list === "string" && rec.list !== "";
  if (rec.mode === "assigned") return true;
  if (rec.mode === "users") return Array.isArray(rec.userIds) && rec.userIds.length > 0;
  return false;
};

export const NODE_META: Record<NodeType, NodeMeta> = {
  trigger: {
    type: "trigger", label: "Trigger", group: "trigger", icon: "Zap", color: "#7c5cff", handles: ["default"],
    summarize: (c) => {
      const lbl = TRIGGER_TYPES.find((t) => t.value === c.triggerType)?.label;
      if (!lbl) return "Choose a trigger";
      if (c.triggerType === "stage-changed" && (c.fromStage || c.toStage)) return `Stage: ${s(c.fromStage) || "any"} → ${s(c.toStage) || "any"}`;
      if (c.triggerType === "field-updated" && c.fieldKey) return `${s(c.fieldKey)} → ${s(c.toValue) || "any"}`;
      if ((c.triggerType === "tag-added" || c.triggerType === "tag-removed") && c.tag) return `${lbl}: ${s(c.tag)}`;
      return lbl;
    },
    isComplete: (c) => !!c.triggerType && (c.triggerType !== "field-updated" || !!c.fieldKey),
    defaultConfig: { triggerType: "", criteria: null },
  },
  goal: {
    type: "goal", label: "Goal", group: "goal", icon: "Target", color: "#d4a017", handles: ["default"],
    summarize: (c) => `Goal: ${TRIGGER_TYPES.find((t) => t.value === c.watchTrigger)?.label ?? "…"}`,
    isComplete: (c) => !!c.watchTrigger && !!c.move,
    defaultConfig: { watchTrigger: "", criteria: null, move: "move", achieveOnce: true, scope: "this-map" },
  },
  "send-email": {
    type: "send-email", label: "Send email", group: "action", icon: "Mail", color: "#22a06b", handles: ["default"],
    summarize: (c) => (c.templateId ? `Template: ${s(c.templateId)}` : c.subject ? `✉ ${s(c.subject).slice(0, 44)}` : "Choose a template or write a message"),
    isComplete: (c) => !!c.templateId || (!!s(c.subject).trim() && !!s(c.body).trim()),
    defaultConfig: { templateId: "", subject: "", body: "" },
  },
  "add-tag": {
    type: "add-tag", label: "Add tag", group: "action", icon: "Tag", color: "#22a06b", handles: ["default"],
    summarize: (c) => (c.tag ? `+ ${s(c.tag)}` : "Choose a tag"),
    isComplete: (c) => !!c.tag,
    defaultConfig: { tag: "" },
  },
  "remove-tag": {
    type: "remove-tag", label: "Remove tag", group: "action", icon: "TagX", color: "#22a06b", handles: ["default"],
    summarize: (c) => (c.tag ? `− ${s(c.tag)}` : "Choose a tag"),
    isComplete: (c) => !!c.tag,
    defaultConfig: { tag: "" },
  },
  "change-stage": {
    type: "change-stage", label: "Change stage", group: "action", icon: "GitBranch", color: "#22a06b", handles: ["default"],
    summarize: (c) => (c.stage ? `→ ${s(c.stage)}` : "Choose a stage"),
    isComplete: (c) => !!c.stage,
    defaultConfig: { stage: "" },
  },
  "change-field": {
    type: "change-field", label: "Change field", group: "action", icon: "SlidersHorizontal", color: "#22a06b", handles: ["default"],
    summarize: (c) => (c.fieldKey ? `${s(c.fieldKey)} → ${s(c.value) || "…"}` : "Choose a field"),
    isComplete: (c) => !!c.fieldKey && c.value !== undefined && c.value !== null && c.value !== "",
    defaultConfig: { fieldKey: "", value: "" },
  },
  "assign-to": {
    type: "assign-to", label: "Assign to", group: "action", icon: "UserPlus", color: "#22a06b", handles: ["default"],
    summarize: (c) => (c.assigneeUid ? `→ ${s(c.assigneeUid)}` : "Choose an assignee"),
    isComplete: (c) => !!c.assigneeUid,
    defaultConfig: { assigneeUid: "" },
  },
  wait: {
    type: "wait", label: "Wait", group: "flow", icon: "Clock", color: "#2d8cff", handles: ["default"],
    summarize: (c) => {
      if (c.mode === "duration") return `${(c.minutes as number) ?? 0} min`;
      if (c.mode === "until-date") return `Until ${s(c.untilDate)}`;
      return `Wait (${s(c.mode) || "set up"})`;
    },
    isComplete: (c) => c.mode === "duration" ? typeof c.minutes === "number" && (c.minutes as number) > 0 : !!c.mode,
    defaultConfig: { mode: "duration", minutes: 60 },
  },
  webhook: {
    type: "webhook", label: "Webhook", group: "action", icon: "Webhook", color: "#22a06b", handles: ["default"],
    summarize: (c) => (c.url ? s(c.url) : "Set a URL"),
    isComplete: (c) => !!c.url,
    defaultConfig: { url: "", method: "POST" },
  },
  condition: {
    type: "condition", label: "If / then", group: "flow", icon: "Split", color: "#2d8cff", handles: ["yes", "no"],
    summarize: () => "Branch on a condition",
    isComplete: (c) => c.criteria != null,
    defaultConfig: { criteria: null },
  },
  split: {
    type: "split", label: "A/B split", group: "flow", icon: "Shuffle", color: "#2d8cff", handles: ["a", "b"],
    summarize: (c) => `${(c.percentA as number) ?? 50}% / ${100 - ((c.percentA as number) ?? 50)}%`,
    isComplete: (c) => typeof c.percentA === "number",
    defaultConfig: { percentA: 50 },
  },
  fork: {
    type: "fork", label: "Fork", group: "flow", icon: "GitFork", color: "#2d8cff", handles: ["forkA", "forkB"],
    summarize: () => "Run both paths",
    isComplete: () => true,
    defaultConfig: {},
  },
  "go-to": {
    type: "go-to", label: "Go to", group: "flow", icon: "CornerUpLeft", color: "#2d8cff", handles: [],
    summarize: (c) => (c.targetNodeId ? `→ ${s(c.targetNodeId)}` : "Pick a target node"),
    isComplete: (c) => !!c.targetNodeId,
    defaultConfig: { targetNodeId: "" },
  },
  end: {
    type: "end", label: "End / Exit", group: "flow", icon: "Square", color: "#64748b", handles: [],
    summarize: (c) => (c.removeFromAutomation ? "Exit (remove)" : "End path"),
    isComplete: () => true,
    defaultConfig: { removeFromAutomation: false },
  },
  "send-sms": {
    type: "send-sms", label: "Send SMS", group: "action", icon: "MessageSquare", color: "#22a06b", handles: ["default"],
    summarize: (c) => (s(c.body).trim() ? `💬 ${s(c.body).slice(0, 44)}` : "Write the text message"),
    isComplete: (c) => s(c.body).trim().length > 0 && s(c.body).length <= SMS_MAX_CHARS,
    defaultConfig: { body: "" },
  },
  "notify-staff": {
    type: "notify-staff", label: "Notify staff", group: "action", icon: "BellRing", color: "#22a06b", handles: ["default"],
    summarize: (c) => {
      const r = (c.recipients ?? {}) as { mode?: string; list?: string; userIds?: unknown[] };
      if (r.mode === "assigned") return "To the assigned person";
      if (r.mode === "users") return `To ${Array.isArray(r.userIds) ? r.userIds.length : 0} staff`;
      return `To the ${NOTIFY_STAFF_LISTS.find((l) => l.value === r.list)?.label ?? "…"}`;
    },
    isComplete: (c) => s(c.message).trim().length > 0 && notifyRecipientsComplete(c.recipients),
    defaultConfig: { recipients: { mode: "list", list: "enrollment-created" }, subject: "", message: "" },
  },
  "send-whatsapp": {
    type: "send-whatsapp", label: "Send WhatsApp", group: "action", icon: "MessageCircle", color: "#25d366", handles: ["default"],
    summarize: (c) => (c.mode === "flow" ? (c.flowId ? "Start a flow" : "Choose a flow") : c.templateId ? "Send a template" : "Choose template or flow"),
    isComplete: (c) => (c.mode === "flow" ? !!c.flowId : !!c.templateId),
    defaultConfig: { mode: "template", templateId: "", flowId: "" },
  },
  "create-task": {
    type: "create-task", label: "Create task", group: "action", icon: "ListTodo", color: "#94a3b8", gated: true, handles: ["default"],
    summarize: () => "Not available yet",
    isComplete: () => false,
    defaultConfig: {},
  },
};

/** Palette groupings in display order. */
export const PALETTE: { group: NodeGroup; label: string; types: NodeType[] }[] = [
  { group: "trigger", label: "Triggers", types: ["trigger"] },
  { group: "action", label: "Actions", types: ["send-email", "send-whatsapp", "send-sms", "notify-staff", "add-tag", "remove-tag", "change-stage", "change-field", "assign-to", "webhook", "create-task"] },
  { group: "flow", label: "Flow", types: ["wait", "condition", "split", "fork", "go-to", "end"] },
  { group: "goal", label: "Goals", types: ["goal"] },
];

export const HANDLE_LABEL: Record<string, string> = {
  yes: "Yes", no: "No", a: "A", b: "B", forkA: "Path A", forkB: "Path B", default: "",
};
