/**
 * Client calls for the OPTIONAL "preferred callback time" step on /lp/* pages.
 *
 *   fetchCallbackConfig()    → GET  /api/landing/callback-config  (offered windows; cached ~5 min)
 *   submitLandingCallback()  → POST /api/landing/callback         (stamp the lead's chosen time)
 *
 * This is a PREFERENCE, not a booking. The lead already exists (created by submitLandingLead);
 * here we only attach the chosen time. Failures are non-fatal — the lead is already captured.
 */

export interface CallbackConfig {
  enabled: boolean;
  days: number[];          // 0=Sun … 6=Sat (business timezone)
  dailyStart: string;      // "HH:mm"
  dailyEnd: string;        // "HH:mm"
  businessTimezone: string;
  slotMinutes: number;
  minNoticeHours: number;
  maxDaysOut: number;
}

function getEndpointBase(): string {
  const base = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL;
  return base || '/api';
}

const CONFIG_TTL_MS = 5 * 60 * 1000;
let configCache: { at: number; cfg: CallbackConfig } | null = null;

/** Fetch the offered-window config. Cached ~5 min (mirrors cohortSync). Throws on non-OK. */
export async function fetchCallbackConfig(): Promise<CallbackConfig> {
  const now = Date.now();
  if (configCache && now - configCache.at < CONFIG_TTL_MS) return configCache.cfg;

  // credentials 'omit': a public, CDN-cached answer; the /api __session cookie must not split its cache
  const res = await fetch(`${getEndpointBase()}/landing/callback-config`, { method: 'GET', credentials: 'omit' });
  if (!res.ok) throw new Error('Could not load callback times.');
  const cfg = (await res.json()) as CallbackConfig;
  configCache = { at: now, cfg };
  return cfg;
}

export interface SubmitCallbackInput {
  leadId: string;
  /** UTC ISO 8601 instant of the chosen slot. */
  startAtIso: string;
  /** Lead's IANA timezone (for rep-facing display). */
  timezone: string;
}

/** Stamp the lead with its preferred callback time. Returns the server-built display string. */
export async function submitLandingCallback(input: SubmitCallbackInput): Promise<{ ok: boolean; display?: string }> {
  const res = await fetch(`${getEndpointBase()}/landing/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    let msg = 'Could not save your time. Please try again.';
    try {
      const body = await res.json();
      if (typeof body?.error === 'string') msg = body.error;
    } catch {
      // ignore parse error
    }
    throw new Error(msg);
  }
  return (await res.json()) as { ok: boolean; display?: string };
}
