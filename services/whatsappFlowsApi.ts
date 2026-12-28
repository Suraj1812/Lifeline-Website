/**
 * WhatsApp conversation flows — typed client over the authenticated backend router
 * (functions/src/api/whatsapp.ts, mounted at /api/whatsapp). All calls require an admin
 * with `email_templates.manage`; apiRequest injects the ID token + region/staging headers.
 */
import { apiRequest } from "@/services/api";
import type {
  WhatsAppFlow,
  FlowNode,
  FlowEdge,
  FlowValidationResult,
  FlowNodeStats,
  WhatsAppInboundConfig,
} from "@/types/whatsappFlow";

const BASE = "/whatsapp";

export interface CreateFlowInput {
  name: string;
  description?: string;
  nodes?: FlowNode[];
  edges?: FlowEdge[];
  startNodeId?: string;
}

export interface UpdateFlowInput {
  name?: string;
  description?: string;
  nodes?: FlowNode[];
  edges?: FlowEdge[];
  startNodeId?: string;
}

export const whatsappFlowsApi = {
  list: () => apiRequest<{ items: WhatsAppFlow[]; total: number }>(`${BASE}/flows`, { requireAuth: true }),

  get: (id: string) => apiRequest<WhatsAppFlow>(`${BASE}/flows/${id}`, { requireAuth: true }),

  create: (input: CreateFlowInput) =>
    apiRequest<WhatsAppFlow>(`${BASE}/flows`, { method: "POST", body: input, requireAuth: true }),

  update: (id: string, input: UpdateFlowInput) =>
    apiRequest<{ id: string; message: string }>(`${BASE}/flows/${id}`, { method: "PUT", body: input, requireAuth: true }),

  validate: (id: string) =>
    apiRequest<FlowValidationResult>(`${BASE}/flows/${id}/validate`, { method: "POST", requireAuth: true }),

  publish: (id: string) =>
    apiRequest<{ id: string; version: number; warnings: FlowValidationResult["warnings"]; message: string }>(
      `${BASE}/flows/${id}/publish`,
      { method: "POST", requireAuth: true },
    ),

  pause: (id: string) =>
    apiRequest<{ id: string; message: string }>(`${BASE}/flows/${id}/pause`, { method: "POST", requireAuth: true }),

  remove: (id: string) =>
    apiRequest<{ id: string; message: string }>(`${BASE}/flows/${id}`, { method: "DELETE", requireAuth: true }),

  /** Start the PUBLISHED flow for a contact. */
  start: (id: string, body: { phone: string; leadId?: string }) =>
    apiRequest<{ success: boolean }>(`${BASE}/flows/${id}/start`, { method: "POST", body, requireAuth: true }),

  /** Run the DRAFT graph at a staff number (24h window must be open on that number). */
  test: (id: string, phone: string) =>
    apiRequest<{ success: boolean; message: string }>(`${BASE}/flows/${id}/test`, {
      method: "POST",
      body: { phone },
      requireAuth: true,
    }),

  getStats: (id: string, version?: number) =>
    apiRequest<{ items: FlowNodeStats[]; version: number | null }>(
      `${BASE}/flows/${id}/stats${version ? `?version=${version}` : ""}`,
      { requireAuth: true },
    ),

  getInboundConfig: () =>
    apiRequest<WhatsAppInboundConfig>(`${BASE}/inbound-config`, { requireAuth: true }),

  saveInboundConfig: (cfg: Partial<WhatsAppInboundConfig>) =>
    apiRequest<{ message: string }>(`${BASE}/inbound-config`, { method: "PUT", body: cfg, requireAuth: true }),

  resumeBot: (conversationId: string) =>
    apiRequest<{ message: string }>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/resume-bot`, {
      method: "POST",
      requireAuth: true,
    }),
};
