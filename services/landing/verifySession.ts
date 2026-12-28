/**
 * Client-side wrapper for GET /api/landing/verify-session.
 * Called by the thank-you page BEFORE firing any Purchase conversion pixel.
 * Prevents fake ?paid=true from polluting ad-platform conversion data.
 */

export interface VerifySessionResponse {
  verified: boolean;
  reason?: string;
  amount?: number;
  currency?: string;
  programSlug?: string;
  kwVariant?: string;
  campaignSource?: string;
}

function getEndpointBase(): string {
  const base = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL;
  return base || '/api';
}

export async function verifyLandingSession(sessionId: string): Promise<VerifySessionResponse> {
  const url = `${getEndpointBase()}/landing/verify-session?session_id=${encodeURIComponent(sessionId)}`;
  try {
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) return { verified: false, reason: `HTTP ${res.status}` };
    const body = (await res.json()) as VerifySessionResponse;
    return body;
  } catch (err) {
    return { verified: false, reason: err instanceof Error ? err.message : 'network_error' };
  }
}
