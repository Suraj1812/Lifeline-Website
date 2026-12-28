/**
 * Email Campaign Service
 * Frontend API client for campaign CRUD + Firestore onSnapshot for real-time progress
 */
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import type {
  EmailCampaign,
  EmailCampaignResult,
  CampaignStatus,
  CampaignEngagement,
  RecipientEngagementResponse,
  RecipientEngageFilter,
  RecipientSendStatus,
  BouncedListResponse,
  BouncedLeadsResponse,
  AudiencePreview,
} from '../types/emailCampaign';

const API_URL = import.meta.env.VITE_API_URL || 'https://us-central1-covid19-coupon-game.cloudfunctions.net/api';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { auth } = await import('./firebase');
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...headers, ...options?.headers },
  });

  if (!response.ok) {
    let errorMsg = `HTTP ${response.status}: ${response.statusText}`;
    try {
      const errorData = await response.json();
      errorMsg = errorData.error || errorMsg;
    } catch {
      // Response wasn't JSON
    }
    throw new Error(errorMsg);
  }

  return response.json();
}

export async function createCampaign(params: {
  subject: string;
  body: string;
  htmlBody?: string;
  isHtml: boolean;
  templateId?: string;
  leadIds: string[];
  scheduledAt?: string;
  /** Email health guards: also send to leads with no activity in the active window. */
  includeInactive?: boolean;
}): Promise<{ success: boolean; campaignId: string; totalLeads: number; status: string }> {
  return apiRequest('/email/campaign', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function getCampaign(id: string): Promise<{ campaign: EmailCampaign }> {
  return apiRequest(`/email/campaign/${id}`);
}

export async function listCampaigns(filters?: {
  status?: CampaignStatus;
  limit?: number;
  offset?: number;
  groupRetries?: boolean;
}): Promise<{ items: EmailCampaign[]; total: number; hasMore: boolean; grouped?: boolean }> {
  const params = new URLSearchParams();
  if (filters?.status) params.set('status', filters.status);
  if (filters?.limit) params.set('limit', String(filters.limit));
  if (filters?.offset) params.set('offset', String(filters.offset));
  if (filters?.groupRetries) params.set('groupRetries', 'true');
  return apiRequest(`/email/campaigns?${params}`);
}

export async function cancelCampaign(id: string): Promise<{ success: boolean }> {
  return apiRequest(`/email/campaign/${id}/cancel`, { method: 'POST' });
}

export async function retryCampaignFailed(id: string): Promise<{ success: boolean; campaignId: string; totalLeads: number }> {
  return apiRequest(`/email/campaign/${id}/retry`, { method: 'POST' });
}

/**
 * Resume a paused campaign — sends ONLY the recipients never attempted yet
 * (re-uses the same campaign; never re-sends to anyone already processed).
 */
export async function resumeCampaign(id: string): Promise<{
  resumed: boolean;
  message?: string;
  totalLeads: number;
  alreadyProcessed: number;
  remaining: number;
  wasThrottlePaused?: boolean;
  previousPauseReason?: string | null;
}> {
  return apiRequest(`/email/campaign/${id}/resume`, { method: 'POST' });
}

/** List the recipients of a campaign that bounced (for cleanup/suppression). */
export async function getCampaignBounced(id: string): Promise<BouncedListResponse> {
  return apiRequest(`/email/campaign/${id}/bounced`);
}

/** Account-wide: leads that bounced (permanent) and are still active/un-suppressed. */
export async function getBouncedLeads(days = 30): Promise<BouncedLeadsResponse> {
  return apiRequest(`/email/bounced-leads?days=${days}`);
}

/** Bulk-suppress arbitrary leads (account-wide bounce cleanup). */
export async function suppressLeads(leadIds: string[]): Promise<{ success: boolean; suppressed: number }> {
  return apiRequest('/email/suppress-leads', {
    method: 'POST',
    body: JSON.stringify({ leadIds }),
  });
}

/** Correct a mistyped recipient address (validates + un-suppresses the lead). */
export async function correctLeadEmail(leadId: string, email: string): Promise<{ success: boolean; email: string }> {
  return apiRequest(`/email/lead/${leadId}/correct-email`, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

/**
 * Suppress bounced leads for a campaign. Omit leadIds to suppress ALL bounced
 * recipients of the campaign.
 */
export async function suppressCampaignBounced(
  id: string,
  leadIds?: string[],
): Promise<{ success: boolean; suppressed: number }> {
  return apiRequest(`/email/campaign/${id}/suppress-bounced`, {
    method: 'POST',
    body: JSON.stringify(leadIds && leadIds.length ? { leadIds } : {}),
  });
}

export async function getCampaignResults(
  id: string,
  filters?: { status?: string; limit?: number; offset?: number }
): Promise<{ items: EmailCampaignResult[]; total: number; hasMore: boolean }> {
  const params = new URLSearchParams();
  if (filters?.status) params.set('status', filters.status);
  if (filters?.limit) params.set('limit', String(filters.limit));
  if (filters?.offset) params.set('offset', String(filters.offset));
  return apiRequest(`/email/campaign/${id}/results?${params}`);
}

export async function getCampaignErrorSummary(id: string): Promise<{ errors: Record<string, number> }> {
  return apiRequest(`/email/campaign/${id}/error-summary`);
}

export async function getCampaignEngagement(id: string): Promise<{ engagement: CampaignEngagement }> {
  return apiRequest(`/email/campaign/${id}/engagement`);
}

export async function getRecipientEngagement(
  id: string,
  params?: {
    limit?: number;
    cursor?: string;
    sendStatus?: RecipientSendStatus;
    engaged?: RecipientEngageFilter;
    urlHash?: string;
  },
): Promise<RecipientEngagementResponse> {
  const qs = new URLSearchParams();
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.cursor) qs.set('cursor', params.cursor);
  if (params?.sendStatus) qs.set('sendStatus', params.sendStatus);
  if (params?.engaged) qs.set('engaged', params.engaged);
  if (params?.urlHash) qs.set('urlHash', params.urlHash);
  const query = qs.toString();
  return apiRequest(`/email/campaign/${id}/recipient-engagement${query ? `?${query}` : ''}`);
}

/**
 * Real-time listener for a single campaign document.
 * Use ONLY for progress modal / detail view — NOT for list view.
 */
export function subscribeToCampaign(
  campaignId: string,
  collectionPath: string,
  callback: (campaign: EmailCampaign) => void
): Unsubscribe {
  let unsubFn: Unsubscribe = () => {};

  (async () => {
    const { db } = await import('./firebase');
    if (!db) return;
    const docRef = doc(db, collectionPath, campaignId);
    unsubFn = onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        callback({ id: snapshot.id, ...snapshot.data() } as EmailCampaign);
      }
    });
  })();

  return () => unsubFn();
}

/** Who a campaign to these leads would really reach (inactive skipped, waves). */
export async function previewCampaignAudience(leadIds: string[], includeInactive: boolean): Promise<AudiencePreview> {
  return apiRequest('/email/campaign/preview', {
    method: 'POST',
    body: JSON.stringify({ leadIds, includeInactive }),
  });
}
