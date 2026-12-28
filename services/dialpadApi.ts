/**
 * Frontend client for the Dialpad dashboard API.
 * Thin wrappers over apiRequest — auth token + region/staging headers are
 * injected automatically. All PHI decryption + lead-matching happens server-side.
 */
import { apiRequest } from "./api";
import type { DialpadDashboardData, TranscriptResponse } from "@/types/dialpad";

export const dialpadApi = {
  /** Live call activity for a window. Pass `days` OR an explicit `from`/`to` (epoch ms). */
  getCalls: (params: { days?: number; from?: number; to?: number } = {}) => {
    const sp = new URLSearchParams();
    if (params.from) {
      sp.set("from", String(params.from));
      if (params.to) sp.set("to", String(params.to));
    } else if (params.days) {
      sp.set("days", String(params.days));
    }
    const qs = sp.toString();
    return apiRequest<DialpadDashboardData>(`/dialpad/calls${qs ? `?${qs}` : ""}`, { requireAuth: true });
  },

  /** AI transcript for a recorded call (fetched on demand). */
  getTranscript: (callId: string) =>
    apiRequest<TranscriptResponse>(`/dialpad/calls/${encodeURIComponent(callId)}/transcript`, { requireAuth: true }),
};
