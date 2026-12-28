/**
 * Standalone identity linking for journey tracking.
 *
 * Called from checkout/enrollment/registration pages to associate
 * an anonymous session with a lead email. Separate from useJourneyTracking
 * so it can be imported without hooks.
 */

import { getOrCreateSessionId, getOrCreateVisitorId, getConsentState, setIdentity } from '@/services/journeySession';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export async function identifyLead(email: string, leadId?: string): Promise<void> {
  if (!getConsentState()) return;
  const sessionId = getOrCreateSessionId();
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (import.meta.env.VITE_STAGING_MODE === 'true') headers['x-staging-mode'] = 'true';
    // keepalive: pages often navigate (to Stripe, a success page) right after calling this
    const res = await fetch(`${API_BASE_URL}/journey/identify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ sessionId, visitorId: getOrCreateVisitorId(), email: email.toLowerCase().trim() }),
      keepalive: true,
    });
    // The server answers 204 with no lead id (G1b-1); it links the session itself. A lead id the
    // page already knows (it just wrote the lead) is kept for this browser's events.
    if (res.ok) {
      setIdentity({ email, ...(leadId ? { leadId } : {}), confidence: 'medium' });
    }
  } catch {
    // Non-critical — identity linking failure should not block user flows
  }
}
