/**
 * Graph Automation — frontend type contracts (Ontraport-style visual builder).
 *
 * Mirror of functions/src/automations/graph/types.ts (the two packages can't share
 * a module). Keep them in sync. Editing-facing shapes (nodes/edges/config) plus the
 * read-model used by Performance Mode.
 *
 * Design spec: docs/superpowers/specs/2026-06-29-crm-visual-automations-design.md
 */
import type { Timestamp } from "firebase/firestore";
import type { ConditionGroupNode } from "@/types/group"; // reuse the existing recursive condition model

export type Region = "global" | "india"; // 'all' forbidden on persisted automation docs

export type TriggerType =
  | "lead-created"
  | "stage-changed"
  | "tag-added"
  | "tag-removed"
  | "field-updated"
  | "form-submitted"
  | "booking-created"
  | "page-visited"
  | "date-absolute"
  | "date-relative-to-field"
  // Server-emitted business events (Release 2). Registered here but hidden in the builder.
  | "payment-received"
  | "payment-started"
  | "payment-failed"
  | "invoice-sent"
  | "invoice-opened"
  | "store-checkout-abandoned"
  | "new-caller"
  | "contact-assigned";

export type ActionType =
  | "send-email"
  | "add-tag"
  | "remove-tag"
  | "change-stage"
  | "change-field"
  | "assign-to"
  | "wait"
  | "webhook"
  | "send-sms"
  | "notify-staff"
  | "send-whatsapp"
  | "create-task";

export type FlowType = "condition" | "split" | "fork" | "go-to" | "end";
export type NodeType = "trigger" | "goal" | ActionType | FlowType;

/** Channels/actions gated OFF (render but cannot publish-activate).
 *  send-whatsapp was un-gated when the WhatsApp channel + flows went live (2026-07);
 *  send-sms when the automation SMS sender shipped (2026-12). */
export const GATED_NODE_TYPES: ReadonlySet<NodeType> = new Set<NodeType>([
  "create-task",
]);

export type ConditionTree = ConditionGroupNode | null;

export type WaitMode = "duration" | "until-date" | "relative-to-field" | "day-of-week";
export interface WaitConfig {
  mode: WaitMode;
  minutes?: number;
  untilDate?: string;
  fieldName?: string;
  offsetDays?: number;
  dayOfWeek?: number;
  timeOfDayMinutes?: number;
  timezone?: string;
}
export interface SendEmailConfig { templateId: string; subjectOverride?: string; }
export interface SendSmsConfig { body: string; }
export type NotifyStaffRecipientMode = "list" | "assigned" | "users";
export interface NotifyStaffConfig {
  recipients: { mode: NotifyStaffRecipientMode; list?: string; userIds?: string[] };
  subject?: string;
  message: string;
}
export interface GoalConfig {
  criteria: ConditionTree;
  watchTrigger: TriggerType;
  move: "move" | "add-again" | "ignore";
  achieveOnce: boolean;
  scope: "this-map" | "previous-wait" | "upstream-only" | "any-contact";
}
export interface ConditionConfig { criteria: ConditionTree; }
export interface SplitConfig { percentA: number; }
export interface ChangeStageConfig { stage: string; }
export interface ChangeFieldConfig { fieldKey: string; value: unknown; }
export interface TagConfig { tag: string; }
export interface AssignConfig { assigneeUid: string; }
export interface WebhookConfig { url: string; method?: "POST" | "PUT"; }
export interface GoToConfig { targetNodeId: string; }
export interface EndConfig { removeFromAutomation: boolean; }

export type AutomationStatus = "draft" | "published" | "paused" | "archived";

export interface AutomationNode {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  config: Record<string, unknown>;
  title?: string;
}
export interface AutomationEdge {
  id: string;
  source: string;
  sourceHandle?: string;
  target: string;
}
export interface EnrollmentPolicy {
  reEntry: boolean;
  includeImportSilent: boolean;
  /** Server-managed; the builder never sends it. */
  restartOnTriggerFieldChange?: boolean;
}
/** The enrollment keys the builder may change (PUT sends ONLY the changed key). */
export type EnrollmentPatch = Partial<Pick<EnrollmentPolicy, "reEntry" | "includeImportSilent">>;
export interface SettingsLogEntry {
  at: string;
  by: string;
  changes: Record<string, { from: unknown; to: unknown }>;
}
export interface GovernorPolicy { maxEnrollPerHour: number; maxSendsPerHour: number; maxNodeVisits?: number; }

export interface AutomationGraph {
  id: string;
  name: string;
  description?: string;
  status: AutomationStatus;
  publishedVersion: number | null;
  publishedAt?: Timestamp;
  activeTriggers: TriggerType[];
  nodes: AutomationNode[];
  edges: AutomationEdge[];
  enrollment: EnrollmentPolicy;
  governor: GovernorPolicy;
  /** Dry-run: published runs advance + record `would_send` but never actually send. */
  testMode?: boolean;
  /** A starter automation the business depends on: pause/unpublish/archive need confirmSystem. */
  system?: boolean;
  /** Plain words: what stops if this automation is paused. Quoted in the confirm dialog. */
  systemNote?: string;
  /** Last 20 enrollment-setting changes. */
  settingsLog?: SettingsLogEntry[];
  region: Region;
  createdAt: Timestamp;
  createdBy: string;
  updatedAt: Timestamp;
}

export interface AutomationVersion {
  id: string;
  automationId: string;
  version: number;
  nodes: AutomationNode[];
  edges: AutomationEdge[];
  enrollment: EnrollmentPolicy;
  governor: GovernorPolicy;
  activeTriggers: TriggerType[];
  publishedAt: Timestamp;
  publishedBy: string;
  active: boolean;
}

// ── Read-model for Performance Mode ──
export interface NodeStats {
  id: string;
  automationId: string;
  versionRan: number;
  nodeId: string;
  hereNow: number;
  passedThrough: number;
  converted: number;
  lastUpdated: Timestamp;
}

export type AutomationEventType =
  | "entered"
  | "passed"
  | "sent"
  | "would_send"
  | "goal_converted"
  | "exited"
  | "circuit_tripped"
  | "action_failed"
  | "action_skipped";

export interface AutomationEvent {
  id: string;
  automationId: string;
  versionRan: number;
  nodeId: string;
  contactId: string;
  type: AutomationEventType;
  value?: number;
  revenue?: number;
  /** Why an action failed or was skipped (action_failed / action_skipped). */
  detail?: string;
  ts: Timestamp;
}

/** UI validation result surfaced in the publish dialog. */
export interface ValidationResult {
  ok: boolean;
  errors: Array<{ nodeId?: string; message: string }>;   // block publish
  warnings: Array<{ nodeId?: string; message: string }>; // allow publish
}

/** Default policies for a new automation. */
export const DEFAULT_ENROLLMENT: EnrollmentPolicy = { reEntry: false, includeImportSilent: false };
export const DEFAULT_GOVERNOR: GovernorPolicy = { maxEnrollPerHour: 500, maxSendsPerHour: 500 };
