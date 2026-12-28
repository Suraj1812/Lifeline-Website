/**
 * Types for the Dialpad dashboard (/admin/dialpad).
 * Mirror of the payload returned by the backend `GET /api/dialpad/calls`
 * (functions/src/api/dialpad.ts). The backend live-fetches the Dialpad call
 * list, derives outcomes, highlights landing-page leads, and aggregates.
 */

export type DialpadOutcome = "answered" | "voicemail" | "missed";
export type DialpadDirection = "inbound" | "outbound" | "unknown";

export interface EnrichedCall {
  callId: string;
  startedAtMs: number;
  rangAtMs: number | null;
  endedAtMs: number | null;
  direction: DialpadDirection;
  outcome: DialpadOutcome;
  talkSec: number;
  totalSec: number;
  agentId: string | null;
  agentName: string;
  agentType: string; // "user" | "office" | ...
  externalNumber: string;
  contactName: string;
  internalNumber: string;
  wasRecorded: boolean;
  hasVoicemail: boolean;
  voicemailLink: string | null;
  voicemailTranscript: string | null;
  mosScore: number | null;
  isTransferred: boolean;
  leadId: string | null;
  leadRegion: "india" | "global" | null;
  isLead: boolean;
  needsCallback: boolean;
}

export interface DialpadKpis {
  total: number;
  inbound: number;
  outbound: number;
  answered: number;
  missed: number;
  voicemail: number;
  recorded: number;
  uniqueCallers: number;
  leadCalls: number;
  avgTalkSec: number;
  answerRatePct: number;
  needsCallback: number;
}

export interface AgentStat {
  id: string;
  name: string;
  type: string;
  total: number;
  inbound: number;
  outbound: number;
  answered: number;
  missed: number;
  voicemail: number;
  talkSec: number;
}

export interface VolumeDay {
  date: string; // YYYY-MM-DD (business tz)
  inbound: number;
  outbound: number;
  answered: number;
  missed: number;
  voicemail: number;
  total: number;
}

export interface CallbackItem {
  externalNumber: string;
  contactName: string;
  isLead: boolean;
  leadId: string | null;
  lastCallAtMs: number;
  lastOutcome: DialpadOutcome;
  lastDirection: DialpadDirection;
  totalCalls: number;
  unansweredCalls: number;
}

export interface DialpadDashboardData {
  calls: EnrichedCall[];
  kpis: DialpadKpis;
  agents: AgentStat[];
  volumeByDay: VolumeDay[];
  byHour: number[]; // 24 buckets
  callbacks: CallbackItem[];
  meta: {
    configured: boolean;
    fromMs: number;
    toMs: number;
    fetched: number;
    pages: number;
    truncated: boolean;
    generatedAt: number;
    timezone: string;
    error?: string;
  };
}

export interface TranscriptResponse {
  callId: string;
  transcript: string | null;
}

/** Filters applied client-side to the call log (the full set is fetched once). */
export interface CallLogFilters {
  direction: DialpadDirection | "all";
  outcome: DialpadOutcome | "all";
  agentId: string | "all";
  leadOnly: boolean;
  recordedOnly: boolean;
  needsCallbackOnly: boolean;
  search: string;
}

export const DEFAULT_CALL_FILTERS: CallLogFilters = {
  direction: "all",
  outcome: "all",
  agentId: "all",
  leadOnly: false,
  recordedOnly: false,
  needsCallbackOnly: false,
  search: "",
};
