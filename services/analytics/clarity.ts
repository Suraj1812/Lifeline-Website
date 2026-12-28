// Microsoft Clarity service

import { analyticsConfig, isClarityEnabled } from './config';
import type { ClarityTags } from '@/types/analytics';

class ClarityService {
  private initialized = false;

  /**
   * Initialize Clarity (called after script loads)
   */
  initialize(): void {
    if (!isClarityEnabled() || this.initialized) return;

    if (typeof window !== 'undefined' && window.clarity) {
      this.initialized = true;
      this.log('Clarity initialized');
    }
  }

  /**
   * Debug logging
   */
  private log(message: string, data?: unknown): void {
    if (analyticsConfig.debug) {
      console.log(`[Clarity] ${message}`, data ?? '');
    }
  }

  /**
   * Check if Clarity is available
   */
  private isAvailable(): boolean {
    return isClarityEnabled() && typeof window !== 'undefined' && typeof window.clarity === 'function';
  }

  /**
   * Set custom tags for session segmentation
   */
  setTags(tags: ClarityTags): void {
    if (!this.isAvailable()) {
      this.log('Clarity not available, skipping setTags', tags);
      return;
    }

    Object.entries(tags).forEach(([key, value]) => {
      if (value !== undefined) {
        window.clarity('set', key, value);
      }
    });
    this.log('Tags set', tags);
  }

  /**
   * Set a single custom tag
   */
  setTag(key: string, value: string): void {
    if (!this.isAvailable()) {
      this.log(`Clarity not available, skipping setTag: ${key}`, value);
      return;
    }

    window.clarity('set', key, value);
    this.log(`Tag set: ${key}`, value);
  }

  /**
   * Identify logged-in user
   * Note: Clarity auto-hashes the identifier for privacy
   */
  identify(userId: string, sessionId?: string, pageId?: string): void {
    if (!this.isAvailable()) {
      this.log('Clarity not available, skipping identify', userId);
      return;
    }

    window.clarity('identify', userId, sessionId, pageId);
    this.log('User identified', { userId, sessionId, pageId });
  }

  /**
   * Mark current session for prioritized recording
   * Use this for important conversion flows
   */
  upgrade(reason: string): void {
    if (!this.isAvailable()) {
      this.log('Clarity not available, skipping upgrade', reason);
      return;
    }

    window.clarity('upgrade', reason);
    this.log('Session upgraded', reason);
  }

  /**
   * Add custom event
   */
  event(eventName: string): void {
    if (!this.isAvailable()) {
      this.log('Clarity not available, skipping event', eventName);
      return;
    }

    window.clarity('event', eventName);
    this.log('Event sent', eventName);
  }

  // ==================== Common Tag Helpers ====================

  /**
   * Set user type tag
   */
  setUserType(userType: 'guest' | 'customer' | 'staff' | 'admin' | 'superadmin'): void {
    this.setTag('user_type', userType);
  }

  /**
   * Set page category tag
   */
  setPageCategory(category: string): void {
    this.setTag('page_category', category);
  }

  /**
   * Set cart value tag (for e-commerce tracking)
   */
  setCartValue(value: number): void {
    // Bucket cart values for better segmentation
    let bucket: string;
    if (value === 0) bucket = '$0';
    else if (value < 25) bucket = '$1-24';
    else if (value < 50) bucket = '$25-49';
    else if (value < 100) bucket = '$50-99';
    else if (value < 200) bucket = '$100-199';
    else bucket = '$200+';

    this.setTag('cart_value', bucket);
  }

  /**
   * Set conversion flow tag (for funnel analysis)
   */
  setConversionFlow(flow: 'checkout' | 'booking' | 'enrollment' | 'quiz' | 'contact'): void {
    this.setTag('conversion_flow', flow);
    // Upgrade the session for important flows
    this.upgrade(`conversion_${flow}`);
  }

  /**
   * Mark start of checkout flow
   */
  startCheckoutFlow(): void {
    this.setConversionFlow('checkout');
  }

  /**
   * Mark start of booking flow
   */
  startBookingFlow(): void {
    this.setConversionFlow('booking');
  }

  /**
   * Mark start of enrollment flow
   */
  startEnrollmentFlow(): void {
    this.setConversionFlow('enrollment');
  }
}

// Export singleton instance
export const clarity = new ClarityService();
