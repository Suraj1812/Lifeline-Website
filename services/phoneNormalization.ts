/**
 * Phone Number Normalization Utilities
 * For consistent phone matching across the application
 */

/**
 * Extract only digits from a phone number
 * Handles various formats: +91 98765 43210, (91) 9876543210, 91-9876543210, etc.
 */
export function extractPhoneDigits(phone: string | undefined | null): string {
  if (!phone) return '';
  return phone.replace(/\D/g, '');
}

/**
 * Normalize phone number for database queries
 * Removes all non-digit characters and strips known country codes
 *
 * Supports:
 * - US numbers: 11 digits starting with '1' -> strip leading 1 (10 digits)
 * - India numbers: 12 digits starting with '91' -> strip leading 91 (10 digits)
 * - Other numbers: returned as-is (all digits)
 */
export function normalizePhoneForQuery(phone: string | undefined | null): string {
  if (!phone) return '';

  const digits = extractPhoneDigits(phone);

  // US: 11 digits starting with '1'
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }

  // India: 12 digits starting with '91'
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }

  return digits;
}

/**
 * Check if two phone numbers match
 * Handles format variations like:
 * - "+91 98765 43210" vs "9876543210"
 * - "91-9876543210" vs "+919876543210"
 */
export function phonesMatch(
  phone1: string | undefined | null,
  phone2: string | undefined | null
): boolean {
  if (!phone1 || !phone2) return false;

  const normalized1 = normalizePhoneForQuery(phone1);
  const normalized2 = normalizePhoneForQuery(phone2);

  if (!normalized1 || !normalized2) return false;

  // Direct match on normalized (last 10 digits)
  if (normalized1 === normalized2) return true;

  // Also check if one ends with the other (for partial matching)
  // This handles edge cases where one has fewer digits
  if (normalized1.length >= 7 && normalized2.length >= 7) {
    const shorter = normalized1.length < normalized2.length ? normalized1 : normalized2;
    const longer = normalized1.length >= normalized2.length ? normalized1 : normalized2;
    return longer.endsWith(shorter);
  }

  return false;
}

/**
 * Get the user's phone number from various sources
 * Prioritizes: userProfile.phone > user.phoneNumber > null
 */
export function getUserPhone(
  userProfile: { phone?: string } | null | undefined,
  firebaseUser: { phoneNumber?: string | null } | null | undefined
): string | null {
  // Try userProfile.phone first (may be encrypted, caller should decrypt)
  if (userProfile?.phone) {
    return userProfile.phone;
  }

  // Fall back to Firebase auth phone number
  if (firebaseUser?.phoneNumber) {
    return firebaseUser.phoneNumber;
  }

  return null;
}
