/**
 * Graph Automations API client (Ontraport-style visual builder).
 *
 * Thin wrapper over the authenticated backend router `/api/automations-graph`
 * (functions/src/api/automationsGraph.ts). All calls require an admin with the
 * `automations.manage` permission; `apiRequest` injects the Firebase ID token +
 * region/staging headers automatically.
 */
import { apiRequest } from "@/services/api";
import type {
  AutomationGraph,
  AutomationVersion,
  AutomationNode,
  AutomationEdge,
  EnrollmentPolicy,
  EnrollmentPatch,
  GovernorPolicy,
  NodeStats,
  NodeType,
  TriggerType,
  ValidationResult,
} from "@/types/automationGraph";

export interface AutomationGraphListItem extends AutomationGraph {}

/** One executed step in a run's detailed timeline (from GET /:id/runs/:runId/timeline). */
export interface RunTimelineStep {
  seq: number;
  nodeId: string;
  nodeType: NodeType;
  /** Ready-to-display human string, e.g. "Sent email: ✨ Your 14-Day…". */
  label: string;
  outcome: "continue" | "branch" | "fork" | "goto" | "wait" | "end" | "paused" | "failed" | "skipped";
  /** ISO string (this endpoint returns ISO, not raw Firestore timestamps). */
  ts: string | null;
  /** Present only on send steps. "sent" = accepted by the mail service, NOT delivered. */
  delivery?: { status: "sent" | "failed" | "sending" | "would_send" };
  /** Set when the action failed or was skipped (Release 1 events). */
  event?: "action_failed" | "action_skipped";
  /** Why it failed / was skipped, in plain words. */
  detail?: string;
}

/** Detailed run timeline: the run header + its ordered executed steps. */
export interface RunTimeline {
  run: {
    id: string;
    automationId: string;
    automationName: string;
    contactId: string;
    contactName: string;
    status: string;
    versionRan: number;
    testMode: boolean;
    stepCount: number;
    /** ISO strings or null. */
    startedAt: string | null;
    completedAt: string | null;
  };
  steps: RunTimelineStep[];
  total: number;
}

export interface CreateGraphInput {
  name: string;
  description?: string;
  nodes?: AutomationNode[];
  edges?: AutomationEdge[];
  enrollment?: EnrollmentPolicy;
  governor?: GovernorPolicy;
  testMode?: boolean;
}

export interface UpdateGraphInput {
  name?: string;
  description?: string;
  nodes?: AutomationNode[];
  edges?: AutomationEdge[];
  /** PARTIAL patch: only the keys present change. Never includes restartOnTriggerFieldChange. */
  enrollment?: EnrollmentPatch;
  governor?: GovernorPolicy;
  testMode?: boolean;
}

const BASE = "/automations-graph";

export const automationsGraphApi = {
  list: (status?: string) =>
    apiRequest<{ items: AutomationGraphListItem[]; total: number }>(
      `${BASE}${status ? `?status=${encodeURIComponent(status)}` : ""}`,
      { requireAuth: true }
    ),

  get: (id: string) => apiRequest<AutomationGraph>(`${BASE}/${id}`, { requireAuth: true }),

  create: (input: CreateGraphInput) =>
    apiRequest<AutomationGraph & { message: string }>(BASE, {
      method: "POST",
      body: input,
      requireAuth: true,
    }),

  update: (id: string, input: UpdateGraphInput) =>
    apiRequest<{ id: string; message: string }>(`${BASE}/${id}`, {
      method: "PUT",
      body: input,
      requireAuth: true,
    }),

  /** Dry-run the publish gate (Layer 4) without publishing. */
  validate: (id: string) =>
    apiRequest<ValidationResult>(`${BASE}/${id}/validate`, { method: "POST", requireAuth: true }),

  publish: (id: string) =>
    apiRequest<{ id: string; version: number; activeTriggers: TriggerType[]; warnings: ValidationResult["warnings"]; message: string }>(
      `${BASE}/${id}/publish`,
      { method: "POST", requireAuth: true }
    ),

  /** `confirmSystem` is required by the server for a `system: true` automation (else 409). */
  pause: (id: string, opts?: { confirmSystem?: boolean }) =>
    apiRequest<{ id: string; message: string }>(`${BASE}/${id}/pause`, {
      method: "POST",
      body: opts?.confirmSystem ? { confirmSystem: true } : undefined,
      requireAuth: true,
    }),

  unpublish: (id: string, opts?: { confirmSystem?: boolean }) =>
    apiRequest<{ id: string; message: string }>(`${BASE}/${id}/unpublish`, {
      method: "POST",
      body: opts?.confirmSystem ? { confirmSystem: true } : undefined,
      requireAuth: true,
    }),

  /** Soft-delete (archive). A system automation needs `?confirmSystem=true`. */
  remove: (id: string, opts?: { confirmSystem?: boolean }) =>
    apiRequest<{ id: string; message: string }>(
      `${BASE}/${id}${opts?.confirmSystem ? "?confirmSystem=true" : ""}`,
      { method: "DELETE", requireAuth: true }
    ),

  /** How many contacts are currently marked imported (importSilent) in this environment. */
  importedCount: () => apiRequest<{ count: number }>(`${BASE}/meta/imported-count`, { requireAuth: true }),

  listVersions: (id: string) =>
    apiRequest<{ items: AutomationVersion[]; total: number }>(`${BASE}/${id}/versions`, { requireAuth: true }),

  listRuns: (id: string, opts?: { status?: string; limit?: number; cursor?: string }) => {
    const q = new URLSearchParams();
    if (opts?.status) q.set("status", opts.status);
    if (opts?.limit) q.set("limit", String(opts.limit));
    if (opts?.cursor) q.set("cursor", opts.cursor);
    const qs = q.toString();
    return apiRequest<{ items: Array<Record<string, unknown>>; total: number; hasMore: boolean; cursor: string | null }>(
      `${BASE}/${id}/runs${qs ? `?${qs}` : ""}`,
      { requireAuth: true }
    );
  },

  /** Detailed, human-readable step-by-step timeline for one run. */
  getRunTimeline: (automationId: string, runId: string) =>
    apiRequest<RunTimeline>(
      `${BASE}/${encodeURIComponent(automationId)}/runs/${encodeURIComponent(runId)}/timeline`,
      { requireAuth: true }
    ),

  getStats: (id: string, version?: number) =>
    apiRequest<{ items: NodeStats[]; total: number; version: number | null }>(
      `${BASE}/${id}/stats${version ? `?version=${version}` : ""}`,
      { requireAuth: true }
    ),

  /** Every run for one contact, across automations — powers the contact-page Automations tab. */
  listContactRuns: (contactId: string) =>
    apiRequest<{ items: Array<Record<string, unknown> & { automationName: string }>; total: number }>(
      `${BASE}/contact/${encodeURIComponent(contactId)}/runs`,
      { requireAuth: true }
    ),

  /**
   * Test-enroll ONE contact into THIS published automation. Always a dry run on the server:
   * emails/WhatsApp/SMS are recorded as would_send, but tag and field changes still apply.
   * 409 if the automation is not published.
   */
  testEnroll: (id: string, contactId: string) =>
    apiRequest<{ id: string; message: string }>(`${BASE}/${encodeURIComponent(id)}/test-enroll`, {
      method: "POST",
      body: { contactId },
      requireAuth: true,
    }),

  /**
   * Really put ONE contact into THIS published automation (real emails/texts), like Ontraport's
   * "add to campaign". Only this automation runs; every engine safety gate still applies.
   */
  addContact: (id: string, contactId: string) =>
    apiRequest<{ id: string; message: string }>(`${BASE}/${encodeURIComponent(id)}/add-contact`, {
      method: "POST",
      body: { contactId },
      requireAuth: true,
    }),
};

/** The 409 body the server returns when a system automation is paused/unpublished/archived without confirmSystem. */
export interface SystemAutomationRefusal {
  error: string;
  code: "system_automation";
  stops: string;
}

/** Narrow an API error to the system-automation refusal (ApiError carries the body on `.data`). */
export function systemRefusalOf(e: unknown): SystemAutomationRefusal | null {
  if (!e || typeof e !== "object" || !("data" in e)) return null;
  const data = (e as { data?: unknown }).data;
  if (!data || typeof data !== "object") return null;
  const d = data as { code?: unknown; error?: unknown; stops?: unknown };
  if (d.code !== "system_automation") return null;
  return {
    error: typeof d.error === "string" ? d.error : "This is a system automation.",
    code: "system_automation",
    stops: typeof d.stops === "string" ? d.stops : "",
  };
}
