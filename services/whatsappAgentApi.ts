/**
 * WhatsApp AI Agent API client — config, test, and activity for the agent dashboard.
 * Config is the single ops doc; the reply engine reads it on every inbound message.
 */
import { apiRequest } from "@/services/api";

export type AgentScope = "all" | "new" | "ads";

export interface WhatsAppAgentConfig {
  enabled: boolean;
  systemPrompt: string;
  knowledge: string;
  scope: AgentScope;
  handoffKeywords: string[];
  officeHoursOnly: boolean;
  officeStart: string;
  officeEnd: string;
  officeTz: string;
  calendlyUrl: string;
  model: string;
  maxReplyChars: number;
}

export interface AgentActivityItem {
  id: string;
  conversationId?: string;
  leadId?: string;
  inbound?: string;
  reply?: string | null;
  outcome?: "replied" | "handoff_keyword" | "handoff_model";
  at?: number | null;
}

export const whatsappAgentApi = {
  getConfig: () =>
    apiRequest<{ config: WhatsAppAgentConfig; brainConfigured: boolean }>("/whatsapp/agent/config", { requireAuth: true }),

  saveConfig: (patch: Partial<WhatsAppAgentConfig>) =>
    apiRequest<{ ok: boolean }>("/whatsapp/agent/config", { method: "PUT", body: patch, requireAuth: true }),

  test: (message: string, config?: Partial<WhatsAppAgentConfig>) =>
    apiRequest<{ reply: string | null; handoff: boolean }>("/whatsapp/agent/test", {
      method: "POST",
      body: { message, config },
      requireAuth: true,
    }),

  activity: () =>
    apiRequest<{ items: AgentActivityItem[] }>("/whatsapp/agent/activity", { requireAuth: true }),
};
