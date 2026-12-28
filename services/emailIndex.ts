/**
 * Email index key — frontend mirror of functions/src/utils/emailUtils.ts.
 *
 * `normalizeEmail` is COPIED VERBATIM from the backend; it MUST stay byte-for-byte
 * identical so that `emailIndexKey(email)` produces the same deterministic ciphertext on
 * client and server. That equality is what lets a server-side resolver find a lead written
 * by the CRM (client) via an exact `where('emailEnc','==',key)` query.
 *
 * Mirrors services/phoneIndex.ts, which carries the same contract for phone.
 */
import { EncryptionHandler } from './encryption';

/** Canonical email normalization — keep identical to functions/src/utils/emailUtils.ts. */
export function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/**
 * Deterministic-encrypted, normalized index key for `lead.emailEnc`.
 * Returns undefined for empty/invalid input — callers must OMIT the field (never write
 * `undefined` to Firestore).
 */
export function emailIndexKey(rawEmail: string | undefined | null): string | undefined {
  if (!rawEmail) return undefined;
  const normalized = normalizeEmail(rawEmail);
  if (!isValidEmail(normalized)) return undefined;
  return EncryptionHandler.encryptPHIText(normalized);
}
