/**
 * Frontend journey stage classifier.
 *
 * SYNC: keep in sync with functions/src/utils/journeyClassifier.ts
 *
 * Maps raw journey events to funnel stages for flow visualization.
 */

export function classifyEventToStage(event: { eventType: string; pagePath?: string }): string | null {
  const { eventType, pagePath } = event;

  if (eventType === 'session_started') return 'landing';
  if (eventType === 'cart_added') return 'intent_cart';
  if (eventType === 'checkout_started') return 'checkout';
  if (eventType === 'program_enrolled') return 'converted';
  if (eventType === 'program_enrollment_abandoned') return 'abandoned';

  if (eventType === 'page_viewed' && pagePath) {
    if (/^\/programs\/[^/]+\/enroll/.test(pagePath)) return 'intent_enroll';
    if (/^\/workshops\/[^/]+\/register/.test(pagePath)) return 'intent_workshop_reg';
    if (/^\/programs\/[^/]+$/.test(pagePath)) return 'content_program';
    if (/^\/store(\/|$)/.test(pagePath)) return 'content_store';
    if (/^\/health\//.test(pagePath)) return 'content_health';
    if (/^\/workshops\/[^/]+$/.test(pagePath)) return 'content_workshop';
    return 'content_other';
  }

  return null;
}
