// Analytics utility functions

import type { GA4Item } from '@/types/analytics';
import type { CartItem } from '@/contexts/CartContext';
import type { Product } from '@/services/api';

/**
 * Convert a Product to GA4 item format
 */
export function productToGA4Item(
  product: Product,
  quantity: number = 1,
  index?: number,
  variant?: { id?: string; size?: string; color?: string; price?: number; options?: Record<string, string> }
): GA4Item {
  return {
    item_id: product.id,
    item_name: product.name,
    item_brand: 'Lifeline Wellness',
    item_category: product.category,
    item_variant: variant?.id || (variant?.options ? Object.values(variant.options).join('-') : undefined) || (variant?.size && variant?.color ? `${variant.size}-${variant.color}` : undefined),
    price: variant?.price ?? product.price,
    quantity,
    currency: 'USD',
    discount: product.compareAtPrice ? product.compareAtPrice - product.price : undefined,
    index,
  };
}

/**
 * Convert CartItem to GA4 item format
 */
export function cartItemToGA4Item(item: CartItem, index?: number): GA4Item {
  const variantStr = (item.options ? Object.values(item.options).join('-') : null) || [item.size, item.color].filter(Boolean).join('-') || undefined;

  return {
    item_id: item.productId,
    item_name: item.name,
    item_brand: 'Lifeline Wellness',
    item_variant: item.variantId || variantStr,
    price: item.price,
    quantity: item.quantity,
    currency: 'USD',
    index,
  };
}

/**
 * Convert array of CartItems to GA4 items
 */
export function cartItemsToGA4Items(items: CartItem[]): GA4Item[] {
  return items.map((item, index) => cartItemToGA4Item(item, index));
}

/**
 * Calculate total value of GA4 items
 */
export function calculateGA4ItemsValue(items: GA4Item[]): number {
  return items.reduce((total, item) => total + item.price * item.quantity, 0);
}

/**
 * Safely get current page path
 */
export function getCurrentPagePath(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname;
}

/**
 * Safely get current page URL
 */
export function getCurrentPageUrl(): string {
  if (typeof window === 'undefined') return '';
  return window.location.href;
}

/**
 * Safely get page referrer
 */
export function getPageReferrer(): string {
  if (typeof document === 'undefined') return '';
  return document.referrer;
}

/**
 * Map a pathname to a canonical `page_surface` value (taxonomy §2.3).
 * Used as a default property attached via gtag('set', { page_surface }) so every
 * subsequent event (manual or auto-fired) carries the same surface label. Keep
 * the enum in sync with .claude/GA4-EVENT-TAXONOMY.md.
 */
export function getPageSurface(pathname: string): string {
  const p = pathname || '/';
  // PHI surfaces — events are network-blocked, but if anything slips through
  // we'd rather it have a redacted surface than a real label.
  if (p.startsWith('/admin') || p.startsWith('/account') || p.startsWith('/pos')
      || p.startsWith('/cp/') || p.startsWith('/cp-crm') || p.startsWith('/book/') || p.startsWith('/i/') || p.startsWith('/pay/')) {
    return 'phi_redacted';
  }
  if (p === '/') return 'homepage';
  if (p === '/programs') return 'programs_list';
  if (p.startsWith('/programs/')) return 'program_detail';
  if (p.startsWith('/enroll/') || p === '/enroll') return 'program_enroll';
  if (p.startsWith('/enrollment-success') || p.startsWith('/enrollment/success')) return 'enrollment_success';
  if (p === '/store') return 'store';
  if (p.startsWith('/products/') || p.startsWith('/product/')) return 'product_detail';
  if (p === '/cart') return 'cart';
  if (p === '/checkout') return 'checkout';
  if (p === '/quiz' || p.startsWith('/quiz/')) return 'quiz';
  if (p === '/assessment' || p.startsWith('/assessment/')) return 'assessment';
  if (p === '/workshops' || p.startsWith('/workshops/')) return 'workshops';
  if (p === '/contact') return 'contact';
  if (p === '/login') return 'login';
  if (p === '/signup' || p === '/register') return 'signup';
  if (p.endsWith('/thank-you') && p.startsWith('/lp/')) return 'lp_thank_you';
  if (p.startsWith('/lp/')) return 'lp';
  if (p.startsWith('/health/')) return 'health_condition';
  if (p === '/about' || p === '/facilities' || p === '/pricing'
      || p === '/testimonials' || p === '/privacy-policy' || p === '/terms-of-use'
      || p === '/shipping-returns' || p === '/refund-policy') {
    return 'static_page';
  }
  return 'other';
}

/**
 * Sanitize string for analytics (remove PII)
 */
export function sanitizeForAnalytics(str: string): string {
  // Remove email-like patterns
  const sanitized = str.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL]');
  // Remove phone-like patterns
  return sanitized.replace(/(\+?1[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}/g, '[PHONE]');
}

// Known PHI / PII property keys that must never reach GA4 or any third-party analytics.
// Add new identifiers here as they appear in event payloads. Lowercase-compared.
const PHI_PROPERTY_KEYS = new Set([
  'email',
  'useremail',
  'user_email',
  'phone',
  'userphone',
  'user_phone',
  'phonenumber',
  'phone_number',
  'firstname',
  'first_name',
  'lastname',
  'last_name',
  'fullname',
  'full_name',
  'displayname',
  'display_name',
  'name',
  'dob',
  'dateofbirth',
  'date_of_birth',
  'address',
  'street',
  'streetaddress',
  'street_address',
  'zipcode',
  'zip_code',
  'postalcode',
  'postal_code',
  'patientid',
  'patient_id',
  'leadid',
  'lead_id',
  'medicalhistory',
  'medical_history',
  'diagnosis',
  'condition',
  'healthcondition',
  'health_condition',
  'ssn',
]);

const EMAIL_LIKE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_LIKE = /^\+?\d{10,15}$/;

/**
 * Recursively sanitize an event property object before sending to analytics.
 * - Drops any property whose key matches a known PHI/PII key (case-insensitive).
 * - Recurses into nested objects and arrays.
 * - In dev, warns if a primitive value looks like an email or phone number.
 *
 * The GA4 service wraps every sendEvent() call with this. Call sites should still
 * avoid passing PHI, but this provides a runtime safety net against accidents.
 */
export function sanitizeEventProperties<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (typeof input !== 'object') {
    maybeWarnPii(input);
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((v) => sanitizeEventProperties(v)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (PHI_PROPERTY_KEYS.has(key.toLowerCase())) {
      continue; // drop the PHI key entirely
    }
    out[key] = sanitizeEventProperties(value);
  }
  return out as T;
}

function maybeWarnPii(value: unknown): void {
  if (!import.meta.env.DEV) return;
  if (typeof value !== 'string') return;
  if (EMAIL_LIKE.test(value) || PHONE_LIKE.test(value.replace(/[\s().-]/g, ''))) {
    // eslint-disable-next-line no-console
    console.warn('[analytics] property value looks like PII (email/phone); review the call site:', value);
  }
}

/**
 * Debounce function for scroll tracking
 */
export function debounce<T extends (...args: unknown[]) => void>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Format currency value for analytics
 */
export function formatCurrencyValue(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Generate a unique event ID for deduplication
 */
export function generateEventId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}
