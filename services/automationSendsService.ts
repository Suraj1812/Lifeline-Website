/**
 * Automation Sends Service
 * Frontend client for the graph-automation send kill-switch.
 * The chip subscribes via onSnapshot (Firestore rules allow authed reads of lifeline_ops);
 * Pause/Resume call the admin-SDK endpoints (rules block direct client writes to lifeline_ops).
 * Distinct from the email kill-switch — this gates ONLY graph-automation sends.
 */
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { OPS_DOCS } from '@/services/collectionNames';

const API_URL = import.meta.env.VITE_API_URL || 'https://us-central1-covid19-coupon-game.cloudfunctions.net/api';

export interface AutomationSendsDoc {
  paused?: boolean;
  reason?: string;
  source?: string;
  at?: unknown;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { auth } = await import('./firebase');
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

/** Real-time subscription to lifeline_ops/automation_sends_paused (null if the doc doesn't exist). */
export function subscribeToAutomationSendsPaused(callback: (state: AutomationSendsDoc | null) => void): Unsubscribe {
  let unsubFn: Unsubscribe = () => {};
  (async () => {
    const { db } = await import('./firebase');
    if (!db) return;
    const ref = doc(db, OPS_DOCS.automationSendsFlag);
    unsubFn = onSnapshot(
      ref,
      (snap) => callback(snap.exists() ? ({ ...(snap.data() as object) } as AutomationSendsDoc) : null),
      (err) => { console.error('[automationSendsService] subscribe error:', err); callback(null); },
    );
  })();
  return () => unsubFn();
}

async function post(path: string, reason: string): Promise<{ paused: boolean; message?: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/automations-graph/${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try { msg = (await res.json()).error || msg; } catch { /* not JSON */ }
    throw new Error(msg);
  }
  return res.json();
}

/** Pause ALL graph-automation sends (contacts keep enrolling/advancing; sends are held). */
export const pauseAutomationSends = (reason: string) => post('sends-pause', reason);
/** Resume graph-automation sends. */
export const resumeAutomationSends = (reason: string) => post('sends-resume', reason);
