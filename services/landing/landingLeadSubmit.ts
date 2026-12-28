/**
 * Client-side lead submit for /lp/* pages.
 *
 * Always POSTs to `/api/landing/lead` — never writes directly to Firestore
 * (server endpoint enforces honeypot + rate-limit + reCAPTCHA). On network
 * failure, queues the payload in localStorage for retry on next mount.
 */
import { LP_STORAGE_KEYS } from '../../constants/landingPages';

import type { AttributionSnapshot } from '@/functions/src/shared/attributionRules';

export interface LandingLeadInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** Optional free-text "your #1 goal" from the hero form. Stored on the lead for
   *  rep context + drip personalization. Not PHI-gated (deferred); kept short. */
  goal?: string;
  whatsappOptIn: boolean;
  honeypot: string; // always ''
  loadedAt: number; // Date.now() when form mounted
  recaptchaToken?: string;
  landingPageSlug: string;
  kwVariant: string;
  campaignSource: string;
  utm: {
    source?: string;
    medium?: string;
    campaign?: string;
    term?: string;
    content?: string;
  };
  leadContext: {
    referrer?: string;
    userAgent?: string;
    sessionId?: string;
    deviceType?: 'mobile' | 'tablet' | 'desktop' | 'unknown';
    screenResolution?: string;
    landingPageVersion?: string;
  };
  /** Where this person came from (G1b-1): services/attributionSnapshot.ts */
  attribution?: AttributionSnapshot;
}

export interface LandingLeadResponse {
  leadId: string;
  isNew: boolean;
}

function getEndpointBase(): string {
  const base = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL;
  return base || '/api';
}

/** Detect device type from userAgent + viewport — best-effort, falls back to 'unknown'. */
export function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' | 'unknown' {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent.toLowerCase();
  const w = window.innerWidth;
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/.test(ua)) return 'mobile';
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

/** Extract UTM + kw from the current URL. Never trusts these for auth. */
export function extractUtmFromUrl(search: string): LandingLeadInput['utm'] {
  const params = new URLSearchParams(search);
  return {
    source: params.get('utm_source') || undefined,
    medium: params.get('utm_medium') || undefined,
    campaign: params.get('utm_campaign') || undefined,
    term: params.get('utm_term') || undefined,
    content: params.get('utm_content') || undefined,
  };
}

/** Submit lead. Throws on bad-input 4xx; queues + throws on network failure. */
export async function submitLandingLead(input: LandingLeadInput): Promise<LandingLeadResponse> {
  const endpoint = `${getEndpointBase()}/landing/lead`;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch (networkErr) {
    // Offline / DNS / TLS error — queue for retry.
    queuePendingLead(input);
    throw new Error('Network error. We saved your info and will retry automatically.');
  }

  if (!res.ok) {
    let msg = 'Something went wrong. Please try again.';
    try {
      const body = await res.json();
      if (typeof body?.error === 'string') msg = body.error;
    } catch {
      // ignore parse error
    }
    throw new Error(msg);
  }

  const body = (await res.json()) as LandingLeadResponse;
  return body;
}

/** Persist a failed submission for later retry. Max 5 in queue. */
export function queuePendingLead(input: LandingLeadInput): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(LP_STORAGE_KEYS.pendingLeadsQueue);
    const queue: LandingLeadInput[] = raw ? JSON.parse(raw) : [];
    queue.push(input);
    // Cap the queue — oldest dropped first.
    while (queue.length > 5) queue.shift();
    localStorage.setItem(LP_STORAGE_KEYS.pendingLeadsQueue, JSON.stringify(queue));
  } catch {
    // Storage full / disabled — silently give up.
  }
}

/** Drain any queued pending leads. Call on /lp/* mount. */
export async function retryPendingLeads(): Promise<void> {
  if (typeof localStorage === 'undefined') return;
  const raw = localStorage.getItem(LP_STORAGE_KEYS.pendingLeadsQueue);
  if (!raw) return;
  let queue: LandingLeadInput[];
  try {
    queue = JSON.parse(raw);
  } catch {
    localStorage.removeItem(LP_STORAGE_KEYS.pendingLeadsQueue);
    return;
  }
  if (!Array.isArray(queue) || queue.length === 0) return;

  const remaining: LandingLeadInput[] = [];
  for (const input of queue) {
    try {
      await submitLandingLead(input);
    } catch {
      remaining.push(input);
    }
  }
  if (remaining.length === 0) {
    localStorage.removeItem(LP_STORAGE_KEYS.pendingLeadsQueue);
  } else {
    localStorage.setItem(LP_STORAGE_KEYS.pendingLeadsQueue, JSON.stringify(remaining));
  }
}
