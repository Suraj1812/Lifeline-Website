/**
 * WhatsApp conversation flows — frontend type contracts.
 *
 * Mirror of functions/src/whatsapp/flowTypes.ts (the two packages can't share a module).
 * Keep in sync. A Flow is a branching decision tree of WhatsApp interactive messages
 * walked by one contact per conversation, advanced by the webhook on each tap/reply.
 */

export type FlowNodeType =
  | "template-start"
  | "message-buttons"
  | "list"
  | "text-capture"
  | "send-text"
  | "crm-action"
  | "jump"
  | "handoff"
  | "end";

/** Nodes that hold the position waiting for HUMAN input. */
export const WAITING_NODE_TYPES: ReadonlySet<FlowNodeType> = new Set<FlowNodeType>([
  "template-start",
  "message-buttons",
  "list",
  "text-capture",
]);

export const TERMINAL_NODE_TYPES: ReadonlySet<FlowNodeType> = new Set<FlowNodeType>([
  "handoff",
  "end",
]);

export interface FlowButton {
  id: string;
  title: string; // ≤20 chars, unique within the message
}

export interface MessageButtonsConfig {
  header?: string;
  bodyText: string;
  footer?: string;
  buttons: FlowButton[]; // 1..3
}

export interface ListRow {
  id: string;
  title: string; // ≤24
  description?: string; // ≤72
}

export interface ListConfig {
  header?: string;
  bodyText: string;
  footer?: string;
  buttonLabel: string; // ≤20
  sections: Array<{ title?: string; rows: ListRow[] }>; // ≤10 rows total
}

export interface TextCaptureConfig {
  promptText: string;
  saveToField: string;
}

export interface SendTextConfig {
  bodyText: string;
}

export interface CrmActionConfig {
  addTags?: string[];
  removeTags?: string[];
  setStage?: string;
  setFields?: Record<string, string>;
  notifyStaff?: boolean;
}

export interface JumpConfig {
  targetFlowId: string;
}

export interface TemplateStartConfig {
  templateId: string;
  templateName?: string;
  buttons: FlowButton[];
}

export interface FlowNode {
  id: string;
  type: FlowNodeType;
  position: { x: number; y: number };
  config: Record<string, unknown>;
  title?: string;
}

export interface FlowEdge {
  id: string;
  source: string;
  sourceHandle?: string; // FlowButton.id / ListRow.id / "default"
  target: string;
}

export type FlowStatus = "draft" | "published" | "paused";

export interface WhatsAppFlow {
  id: string;
  name: string;
  description?: string;
  status: FlowStatus;
  publishedVersion: number | null;
  nodes: FlowNode[];
  edges: FlowEdge[];
  startNodeId: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export interface WhatsAppFlowVersion {
  id: string; // `${flowId}__v${n}`
  flowId: string;
  version: number;
  nodes: FlowNode[];
  edges: FlowEdge[];
  startNodeId: string;
  publishedAt: string;
  publishedBy: string;
  active: boolean;
}

/** Run state stored on the conversation doc. */
export interface FlowState {
  flowId: string;
  versionId: string;
  currentNodeId: string;
  startedAt: string;
  stepCount: number;
  repromptedNodeId?: string | null;
  strikes?: number;
  status: "active" | "completed" | "handoff" | "stopped";
}

export interface KeywordRoute {
  keyword: string;
  flowId?: string;
  message?: string;
}

export interface WhatsAppInboundConfig {
  enabled: boolean;
  defaultFlowId?: string | null;
  defaultMessage?: string | null;
  keywordMap: KeywordRoute[];
  escalationCopy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

/** Per-node analytics counters (doc id `${flowId}__v${n}__${nodeId}`). */
export interface FlowNodeStats {
  id: string;
  flowId: string;
  version: number;
  nodeId: string;
  reached?: number;
  typed?: number;
  tapped?: Record<string, number>; // buttonId -> count
}

export interface FlowValidationIssue {
  nodeId?: string;
  message: string;
}

export interface FlowValidationResult {
  ok: boolean;
  errors: FlowValidationIssue[];
  warnings: FlowValidationIssue[];
}

/** Meta + safety limits — drive the builder's inline char counters. */
export const FLOW_LIMITS = {
  MAX_BUTTONS: 3,
  BUTTON_TITLE_MAX: 20,
  BODY_MAX: 1024,
  HEADER_MAX: 60,
  FOOTER_MAX: 60,
  LIST_ROWS_MAX: 10,
  LIST_ROW_TITLE_MAX: 24,
  LIST_ROW_DESC_MAX: 72,
  LIST_BUTTON_LABEL_MAX: 20,
  LIST_SECTION_TITLE_MAX: 24,
  MAX_FLOW_STEPS: 50,
} as const;

export const DEFAULT_ESCALATION_COPY = "Would you like to talk to our team?";
