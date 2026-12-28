/**
 * The friend's code from an invite link (atlifeline.org/invite/CODE, printed
 * on the App's Welly report PDF). Kept on this browser for 30 days and filled
 * in at programme enrolment. A newer invite link replaces it.
 */
const KEY = 'll_referral_code';
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

// Backend codes look like `X75Q_K8RF` (onboarding generateServerReferralCode).
export const INVITE_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

/** Uppercased code, or null when it cannot be a code. */
export function normalizeInviteCode(raw: string | null | undefined): string | null {
  const code = (raw || '').trim().toUpperCase();
  return INVITE_CODE_PATTERN.test(code) ? code : null;
}

export function saveInviteCode(code: string, now: number = Date.now()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, savedAt: now }));
  } catch {
    /* storage blocked: the code is simply not remembered */
  }
}

export function readInviteCode(now: number = Date.now()): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { code?: unknown; savedAt?: unknown };
    const code = normalizeInviteCode(typeof saved?.code === 'string' ? saved.code : null);
    if (!code || typeof saved.savedAt !== 'number' || now - saved.savedAt > KEEP_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return code;
  } catch {
    return null;
  }
}

export function clearInviteCode(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
