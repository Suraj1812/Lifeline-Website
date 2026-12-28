/**
 * Matching for the find box and the contacts table (programme §6): every word of the query must appear in the name
 * or email, ignoring accents and case; a query with 4+ digits also matches the phone's last 10 digits (extensions
 * like "x12" are ignored). `String(x ?? "")` everywhere, because contact fields are not always strings.
 */
import type { Lead } from "@/types/lead";

export function fold(s: unknown): string {
  return String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Digits of a phone without any extension, last 10 only (US numbers). */
export function phoneDigits(s: unknown): string {
  const noExt = String(s ?? "").replace(/\s*(x|ext\.?|#)\s*\d+\s*$/i, "");
  return noExt.replace(/\D/g, "").slice(-10);
}

export function matchesLead(lead: Lead, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  const digits = phoneDigits(q);
  if (digits.length >= 4 && /^[\d\s()+.\-x#ext]+$/i.test(q)) {
    if (phoneDigits(lead.phone).includes(digits)) return true;
    // "1234" may also be part of an email such as jane1234@…
    if (!/^\d+$/.test(q)) return false;
  }
  const hay = fold(`${lead.firstName ?? ""} ${lead.lastName ?? ""} ${lead.email ?? ""}`);
  return fold(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

export interface PersonHit {
  lead: Lead;
  others: number;
}

/** Matches grouped by person (same email = same person), oldest record first, up to `max` people. */
export function groupHits(leads: Lead[], query: string, max = 8): PersonHit[] {
  const groups = new Map<string, Lead[]>();
  for (const l of leads) {
    if (!matchesLead(l, query)) continue;
    const key = fold(l.email).trim() || `id:${l.id}`;
    const list = groups.get(key);
    if (list) list.push(l);
    else groups.set(key, [l]);
  }
  const created = (l: Lead) => String((l as unknown as { createdAt?: unknown }).createdAt ?? "");
  return [...groups.values()]
    .map((list) => {
      const sorted = [...list].sort((a, b) => created(a).localeCompare(created(b)));
      return { lead: sorted[0], others: sorted.length - 1 };
    })
    .slice(0, max);
}
