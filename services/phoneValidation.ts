import { COUNTRY_CODES } from '@/constants/countryCodes';

// Country-specific phone number length rules (digits only, excluding country code)
export const PHONE_LENGTH_RULES: Record<string, { min: number; max: number }> = {
  '+1': { min: 10, max: 10 },    // US/CA
  '+91': { min: 10, max: 10 },   // India
  '+44': { min: 10, max: 11 },   // UK
  '+61': { min: 9, max: 9 },     // Australia
  '+64': { min: 8, max: 10 },    // New Zealand
  '+49': { min: 10, max: 11 },   // Germany
  '+33': { min: 9, max: 9 },     // France
  '+971': { min: 9, max: 9 },    // UAE
  '+65': { min: 8, max: 8 },     // Singapore
  '+81': { min: 10, max: 11 },   // Japan
  '+86': { min: 11, max: 11 },   // China
  '+55': { min: 10, max: 11 },   // Brazil
  '+27': { min: 9, max: 9 },     // South Africa
  '+234': { min: 10, max: 11 },  // Nigeria
  '+52': { min: 10, max: 10 },   // Mexico
  '+63': { min: 10, max: 10 },   // Philippines
  '+82': { min: 10, max: 11 },   // South Korea
};

// Default rule for unknown country codes
const DEFAULT_RULE = { min: 7, max: 15 };

export interface PhoneValidationResult {
  isValid: boolean;
  error: string | null;
  cleanedNumber: string;
}

/**
 * Validates a phone number for a given country code.
 * Detects if the user typed an ISD code in the number field.
 */
/** Spanish workshop pages (owner-approved wording, 6 Nov 2026); every other caller gets the English text. */
const ES_PHONE_REQUIRED = 'Escribe tu teléfono';
const ES_PHONE_INVALID = 'Escribe un número de teléfono válido';

export function validatePhoneNumber(rawNumber: string, countryCode: string, lang: 'en' | 'es' = 'en'): PhoneValidationResult {
  const cleanedNumber = rawNumber.replace(/[^\d]/g, '');
  const es = lang === 'es';

  // Empty check
  if (!cleanedNumber) {
    return { isValid: false, error: es ? ES_PHONE_REQUIRED : 'Phone number is required', cleanedNumber: '' };
  }

  // Detect ISD code typed in the number field
  if (rawNumber.trimStart().startsWith('+') || rawNumber.trimStart().startsWith('00')) {
    return {
      isValid: false,
      error: es ? ES_PHONE_INVALID : 'Please use the country code dropdown instead of typing it in the number field.',
      cleanedNumber,
    };
  }

  const rule = PHONE_LENGTH_RULES[countryCode] || DEFAULT_RULE;

  if (cleanedNumber.length < rule.min) {
    return {
      isValid: false,
      error: es ? ES_PHONE_INVALID : `Phone number is too short. Expected at least ${rule.min} digits for this country.`,
      cleanedNumber,
    };
  }

  if (cleanedNumber.length > rule.max) {
    return {
      isValid: false,
      error: es ? ES_PHONE_INVALID : `Phone number is too long. Expected at most ${rule.max} digits for this country.`,
      cleanedNumber,
    };
  }

  return { isValid: true, error: null, cleanedNumber };
}

export interface ParsedPhone {
  countryCode: string;
  number: string;
}

/**
 * Parses a pasted phone value, detecting the country code prefix.
 * Strips `+` or `00` prefix, finds matching country code, returns cleaned number.
 */
export function parsePastedPhone(pastedValue: string, currentCountryCode: string): ParsedPhone {
  let cleaned = pastedValue.trim();

  // Convert 00 prefix to +
  if (cleaned.startsWith('00')) {
    cleaned = '+' + cleaned.slice(2);
  }

  // If starts with +, try to match a country code
  if (cleaned.startsWith('+')) {
    const digitsAfterPlus = cleaned.slice(1);

    // Sort codes by length descending so longer codes match first (e.g., +971 before +9)
    const sortedCodes = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);

    for (const cc of sortedCodes) {
      const codeDigits = cc.code.slice(1); // Remove the + from the code
      if (digitsAfterPlus.startsWith(codeDigits)) {
        return {
          countryCode: cc.code,
          number: digitsAfterPlus.slice(codeDigits.length).replace(/[^\d]/g, ''),
        };
      }
    }

    // No matching country code found, strip + and use as number with current code
    return {
      countryCode: currentCountryCode,
      number: digitsAfterPlus.replace(/[^\d]/g, ''),
    };
  }

  // No prefix, just return digits with current country code
  return {
    countryCode: currentCountryCode,
    number: cleaned.replace(/[^\d]/g, ''),
  };
}

/**
 * Formats a phone number for storage: "+<code> <number>"
 */
export function formatPhoneForStorage(countryCode: string, number: string): string {
  const digits = number.replace(/[^\d]/g, '');
  if (!digits) return '';
  return `${countryCode} ${digits}`;
}
