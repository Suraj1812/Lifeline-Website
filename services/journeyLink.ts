/**
 * Once-per-sign-in bookkeeping for journey tracking (G1b-1).
 *
 * Firebase restores a signed-in user on every page load, so "the auth state says signed in" is
 * not a sign-in. A sign-in is a new (uid, visitor) pair in this browser: only then is
 * user_logged_in sent and the visit linked to the account through POST /journey/link.
 *
 * Pure apart from localStorage, so it is tested with `node --import tsx --test`.
 */

const SIGNED_IN_KEY = 'll_signed_in';

/** True once for each new (uid, visitorId) pair in this browser; false on later page loads. */
export function claimSignInOnce(uid: string, visitorId: string): boolean {
  const marker = `${uid}:${visitorId}`;
  try {
    if (localStorage.getItem(SIGNED_IN_KEY) === marker) return false;
    localStorage.setItem(SIGNED_IN_KEY, marker);
    return true;
  } catch {
    // Storage blocked: never send the event on every load; skip it instead.
    return false;
  }
}

/** Called on sign-out, so the next sign-in counts again. */
export function forgetSignIn(): void {
  try { localStorage.removeItem(SIGNED_IN_KEY); } catch { /* storage blocked */ }
}
