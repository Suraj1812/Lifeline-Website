/**
 * Ask — the CRM AI question box. Talks only to /api/ask; the server holds the data and the AI keys.
 */
import { apiRequest } from "@/services/api";
import type { AskConfig, AskJobView, AskStatus, ProviderId } from "@/types/ask";

/** One conversation in the history list (its first question). */
export interface AskHistoryItem {
  id: string;
  question: string;
  status: AskStatus;
  createdAt: string;
  lastActivityAt: string;
  replies: number;
  uid: string;
  senderName?: string;
}

export interface AskSavedList {
  id: string;
  name: string;
  personCount: number;
  leftOut: number;
  createdAt: string;
  createdBy: string;
}

export interface AskSavedListDetail extends AskSavedList {
  jobId: string;
  question: string;
  filtersText: string[];
  leadIds: string[];
}

export interface AskStatusInfo {
  spend: { live: number; staging: number; limitLive: number; limitStaging: number };
  providers: Partial<Record<ProviderId, { lastOkAt?: string; lastErrorAt?: string; lastErrorKind?: string }>>;
}

const opts = { requireAuth: true } as const;

export const askApi = {
  ask: (question: string) => apiRequest<{ jobId: string }>("/ask", { ...opts, method: "POST", body: { question } }),
  get: (jobId: string) => apiRequest<AskJobView>(`/ask/${encodeURIComponent(jobId)}`, opts),
  /** One message only (no conversation): used while polling the message being worked on. */
  getOne: (jobId: string) => apiRequest<AskJobView>(`/ask/${encodeURIComponent(jobId)}?single=1`, opts),
  history: (scope: "mine" | "all" = "mine") => apiRequest<{ items: AskHistoryItem[]; hasMore: boolean }>(`/ask?scope=${scope}`, opts),
  reply: (jobId: string, text: string) =>
    apiRequest<{ jobId: string; threadId: string }>(`/ask/${encodeURIComponent(jobId)}/reply`, { ...opts, method: "POST", body: { text } }),
  rerun: (jobId: string) => apiRequest<{ jobId: string }>(`/ask/${encodeURIComponent(jobId)}/rerun`, { ...opts, method: "POST" }),
  report: (jobId: string, note: string) => apiRequest<{ ok: boolean }>(`/ask/${encodeURIComponent(jobId)}/report`, { ...opts, method: "POST", body: { note } }),
  saveList: (jobId: string, name: string) =>
    apiRequest<{ listId: string; saved: number; leftOut: number }>(`/ask/${encodeURIComponent(jobId)}/save-list`, { ...opts, method: "POST", body: { name } }),
  lists: () => apiRequest<{ items: AskSavedList[]; hasMore: boolean }>("/ask/lists", opts),
  list: (id: string) => apiRequest<AskSavedListDetail>(`/ask/lists/${encodeURIComponent(id)}`, opts),
  settings: () => apiRequest<{ config: AskConfig; ceilings: Record<string, number> }>("/ask/settings", opts),
  saveSettings: (patch: Partial<AskConfig>) => apiRequest<{ config: AskConfig }>("/ask/settings", { ...opts, method: "PUT", body: patch }),
  status: () => apiRequest<AskStatusInfo>("/ask/settings/status", opts),
  test: (provider: ProviderId) => apiRequest<{ jobId: string }>(`/ask/settings/test/${provider}`, { ...opts, method: "POST" }),
};
