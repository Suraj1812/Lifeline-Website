/**
 * Email Hold Service
 * Frontend client for email deliverability kill-switch.
 * Banner + admin chips subscribe via onSnapshot; Clear/Pause buttons
 * call clearEmailHold/setManualHold which hit the backend endpoints.
 */
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import type { EmailHoldDoc } from '@/types/emailHold';
import { OPS_DOCS } from '@/services/collectionNames';

const API_URL = import.meta.env.VITE_API_URL || 'https://us-central1-covid19-coupon-game.cloudfunctions.net/api';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { auth } = await import('./firebase');
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

/**
 * Real-time subscription to lifeline_ops/email_sends_paused.
 * Callback fires with null if the doc doesn't exist (fresh install).
 */
export function subscribeToEmailHold(callback: (state: EmailHoldDoc | null) => void): Unsubscribe {
  let unsubFn: Unsubscribe = () => {};

  (async () => {
    const { db } = await import('./firebase');
    if (!db) return;
    const ref = doc(db, OPS_DOCS.emailHoldFlag);
    unsubFn = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          callback(null);
          return;
        }
        callback({ ...(snap.data() as object) } as EmailHoldDoc);
      },
      (err) => {
        console.error('[emailHoldService] subscribe error:', err);
        callback(null);
      },
    );
  })();

  return () => unsubFn();
}

/**
 * Clear the email hold (resume all sends).
 * Requires admin role + confirmation.
 */
export async function clearEmailHold(reason: string): Promise<{ success: boolean; message?: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/email/clear-hold`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ confirmText: 'CLEAR', reason }),
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      msg = (await res.json()).error || msg;
    } catch {
      // Response wasn't JSON
    }
    throw new Error(msg);
  }
  return res.json();
}

/**
 * Set manual hold (pause all sends).
 * Requires admin role + confirmation.
 */
export async function setEmailManualHold(reason: string): Promise<{ success: boolean; escalated: boolean }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/email/set-manual-hold`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ confirmText: 'PAUSE', reason }),
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      msg = (await res.json()).error || msg;
    } catch {
      // Response wasn't JSON
    }
    throw new Error(msg);
  }
  return res.json();
}

/** The bulk-campaign hold (set by the daily Gmail spam check). Only bulk campaigns stop. */
export interface BulkHoldDoc {
  paused?: boolean;
  reason?: string | null;
  source?: string | null;
  trippedAt?: string | null;
}

/** Real-time subscription to this environment's bulk-campaign hold doc. */
export function subscribeToBulkHold(isStaging: boolean, callback: (state: BulkHoldDoc | null) => void): Unsubscribe {
  let unsubFn: Unsubscribe = () => {};
  (async () => {
    const { db } = await import('./firebase');
    if (!db) return;
    const ref = doc(db, isStaging ? OPS_DOCS.bulkCampaignHoldStaging : OPS_DOCS.bulkCampaignHold);
    unsubFn = onSnapshot(
      ref,
      (snap) => callback(snap.exists() ? ({ ...(snap.data() as object) } as BulkHoldDoc) : null),
      (err) => {
        console.error('[emailHoldService] bulk hold subscribe error:', err);
        callback(null);
      },
    );
  })();
  return () => unsubFn();
}

/** Clear the bulk-campaign hold. Requires typed confirmation on the server. */
export async function clearBulkHold(reason: string): Promise<{ success: boolean; message?: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/email/clear-bulk-hold`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ confirmText: 'CLEAR', reason }),
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      msg = (await res.json()).error || msg;
    } catch {
      // Response wasn't JSON
    }
    throw new Error(msg);
  }
  return res.json();
}
