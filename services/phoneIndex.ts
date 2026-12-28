/**
 * Phone index key — frontend mirror of functions/src/utils/phoneUtils.ts.
 *
 * `normalizePhoneToE164` is COPIED VERBATIM from the backend; it MUST stay byte-for-byte
 * identical so that `phoneIndexKey(phone)` produces the same deterministic ciphertext on
 * client and server. That equality is what lets the inbound WhatsApp webhook (server) find
 * a lead written by the CRM (client) via an exact `where('phoneE164Enc','==',key)` query.
 */
import { EncryptionHandler } from './encryption';

/** Canonical E.164 normalization — keep identical to functions/src/utils/phoneUtils.ts. */
export function normalizePhoneToE164(phone: string, defaultCountryCode: string = '+1'): string {
  let cleaned = phone.replace(/[^\d+]/g, '');

  if (cleaned.startsWith('+') && cleaned.length >= 11) {
    return cleaned;
  }

  if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  }

  if (cleaned.length === 10) {
    const code = defaultCountryCode.replace('+', '');
    return `+${code}${cleaned}`;
  }

  if (cleaned.length === 11 && cleaned.startsWith('1')) {
    return `+${cleaned}`;
  }

  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    return `+${cleaned}`;
  }

  if (cleaned.length >= 11) {
    return `+${cleaned}`;
  }

  return `+${defaultCountryCode.replace('+', '')}${cleaned}`;
}

export function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(phone);
}

/**
 * Deterministic-encrypted, normalized-E.164 index key for `lead.phoneE164Enc`.
 * Returns undefined for empty/invalid input — callers must OMIT the field (never write
 * `undefined` to Firestore).
 */
export function phoneIndexKey(rawPhone: string | undefined | null): string | undefined {
  if (!rawPhone) return undefined;
  const e164 = normalizePhoneToE164(rawPhone);
  if (!isValidE164(e164)) return undefined;
  return EncryptionHandler.encryptPHIText(e164);
}
