/**
 * Common-typo detection for email domains.
 *
 * Addresses bug #18 in .research/bugs.md — customer entered `yahho.com`
 * at checkout, got no warning, and never received any program email.
 *
 * Returns a suggested correction if the domain looks like a typo of a
 * common provider. Caller decides whether to soft-warn ("Did you mean
 * X?") or hard-block. Recommended UX: soft-warn inline next to the input
 * with a one-click "Use suggestion" button.
 *
 * NOT a replacement for actually processing Mailgun bounces. Bounces are
 * the authoritative signal; this is just early UX cleanup so we lose
 * fewer paying customers to a typo before the first email even sends.
 */

const KNOWN_DOMAINS = [
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'icloud.com',
  'aol.com',
  'live.com',
  'me.com',
  'msn.com',
  'comcast.net',
  'verizon.net',
  'att.net',
  'cox.net',
  'sbcglobal.net',
  'protonmail.com',
  'proton.me',
  'mail.com',
  'yandex.com',
  'gmx.com',
  'gmx.de',
  'yahoo.co.uk',
  'yahoo.in',
  'rediffmail.com',
] as const;

const KNOWN_DOMAIN_SET = new Set<string>(KNOWN_DOMAINS);

/** Damerau-Levenshtein distance (handles 1-char transpositions). */
function distance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost, // substitution
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost); // transposition
      }
    }
  }
  return dp[m][n];
}

export interface EmailTypoSuggestion {
  /** The user-entered email, unchanged. */
  original: string;
  /** Suggested correction (full email with corrected domain), or null. */
  suggestion: string | null;
  /** The reason — useful for logging / debugging. */
  reason: 'exact_known' | 'close_known' | 'no_at' | 'empty' | 'unknown_long_tld';
}

export function detectEmailTypo(email: string): EmailTypoSuggestion {
  const trimmed = (email || '').trim().toLowerCase();
  if (!trimmed) return { original: email, suggestion: null, reason: 'empty' };
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx === trimmed.length - 1) {
    return { original: email, suggestion: null, reason: 'no_at' };
  }
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);

  if (KNOWN_DOMAIN_SET.has(domain)) {
    return { original: email, suggestion: null, reason: 'exact_known' };
  }

  // Look for a known domain within edit-distance 1-2 (catches yahho/yahooo/
  // gmial/gmaiil/hotmial/outlok/iclod/etc.)
  let best: { domain: string; d: number } | null = null;
  for (const known of KNOWN_DOMAINS) {
    const d = distance(domain, known);
    // Threshold 1 for short domains (gmail), 2 for longer
    const threshold = known.length <= 7 ? 1 : 2;
    if (d > 0 && d <= threshold) {
      if (!best || d < best.d) best = { domain: known, d };
    }
  }

  if (best) {
    return {
      original: email,
      suggestion: `${local}@${best.domain}`,
      reason: 'close_known',
    };
  }

  // Domain unknown but well-formed — let it through. Optional flag for
  // suspicious patterns like multi-dot TLDs (.co.co, .com.com) — leave for now.
  return { original: email, suggestion: null, reason: 'unknown_long_tld' };
}
