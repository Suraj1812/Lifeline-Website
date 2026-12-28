/**
 * Normalize phone number to E.164 format for WhatsApp Business API.
 */
export function normalizePhoneToE164(phone: string, defaultCountryCode: string = '+1'): string {
  // Strip all non-digit characters except leading +
  let cleaned = phone.replace(/[^\d+]/g, '');

  // Already E.164 format
  if (cleaned.startsWith('+') && cleaned.length >= 11) {
    return cleaned;
  }

  // Strip leading + if present for digit processing
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  }

  // 10-digit number: prepend default country code
  if (cleaned.length === 10) {
    const code = defaultCountryCode.replace('+', '');
    return `+${code}${cleaned}`;
  }

  // 11-digit starting with 1 (US with country code)
  if (cleaned.length === 11 && cleaned.startsWith('1')) {
    return `+${cleaned}`;
  }

  // 12-digit starting with 91 (India with country code)
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    return `+${cleaned}`;
  }

  // Already has country code (11+ digits)
  if (cleaned.length >= 11) {
    return `+${cleaned}`;
  }

  // Fallback: prepend default
  return `+${defaultCountryCode.replace('+', '')}${cleaned}`;
}

export function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(phone);
}
