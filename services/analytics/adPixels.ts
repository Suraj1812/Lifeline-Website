/**
 * Ad-pixel wrappers — Google Ads + TikTok. (Meta: services/analytics/metaPixel.ts.)
 *
 * ALL calls are consent-gated via `isConsentAccepted()` at call site.
 * Pixel IDs come from env vars; if unset, calls are no-ops (dev safety).
 *
 * For server-side CAPI / Events API, see functions/src/api/capi.ts (Phase 3).
 */

function getEnv(key: string): string | undefined {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  const val = env?.[key];
  return val && val.length > 0 ? val : undefined;
}

function callGtag(...args: unknown[]): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag !== 'function') return;
  w.gtag(...args);
}

function callTtq(name: string, args?: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { ttq?: { track: (name: string, args?: Record<string, unknown>) => void } };
  if (!w.ttq || typeof w.ttq.track !== 'function') return;
  w.ttq.track(name, args);
}

export interface LeadConversionArgs {
  leadId: string;
  landingPageSlug: string;
  kwVariant: string;
  campaignSource: string;
  /** Hashed (SHA-256) email for Enhanced Conversions (Google Ads + Meta Advanced Matching). */
  hashedEmail?: string;
}

export interface PurchaseConversionArgs extends LeadConversionArgs {
  /** Transaction ID (session ID or enrollment ID) — must be unique and repeatable for dedupe. */
  transactionId: string;
  value: number; // in major currency unit (e.g. 600 for $600)
  currency: string; // e.g. 'USD'
}

/** SHA-256 hex — used for Enhanced Conversions + Meta Advanced Matching. */
export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const data = new TextEncoder().encode(input.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Fire all Lead conversions (GAds + Meta + TikTok). Caller must check consent. */
export function fireLeadConversion(args: LeadConversionArgs): void {
  const gadsId = getEnv('VITE_GADS_CONVERSION_ID');
  const gadsLabel = getEnv('VITE_GADS_CONVERSION_LABEL_LEAD');
  if (gadsId && gadsLabel) {
    callGtag('event', 'conversion', {
      send_to: `${gadsId}/${gadsLabel}`,
      transaction_id: args.leadId,
      ...(args.hashedEmail ? { user_data: { sha256_email_address: args.hashedEmail } } : {}),
    });
  }

  // GA4 generate_lead (user-scoped kw_variant custom dim)
  callGtag('event', 'generate_lead', {
    landing_page_slug: args.landingPageSlug,
    kw_variant: args.kwVariant,
    lp_campaign: args.campaignSource,
    lead_id: args.leadId,
  });

  // No Meta Lead here: the Meta Pixel (services/analytics/metaPixel.ts) never sends on the /lp thank-you
  // page, whose address carries the lead's record id. A Meta Lead needs its own change (plan: "/lp Lead fix").

  if (getEnv('VITE_TIKTOK_PIXEL_ID')) {
    callTtq('SubmitForm', {
      content_id: args.landingPageSlug,
      event_id: args.leadId,
    });
  }
}

/** Fire all Purchase conversions. Caller must check consent AND verify-session. */
export function firePurchaseConversion(args: PurchaseConversionArgs): void {
  const gadsId = getEnv('VITE_GADS_CONVERSION_ID');
  const gadsLabel = getEnv('VITE_GADS_CONVERSION_LABEL_PURCHASE');
  if (gadsId && gadsLabel) {
    callGtag('event', 'conversion', {
      send_to: `${gadsId}/${gadsLabel}`,
      transaction_id: args.transactionId,
      value: args.value,
      currency: args.currency,
      ...(args.hashedEmail ? { user_data: { sha256_email_address: args.hashedEmail } } : {}),
    });
  }

  callGtag('event', 'purchase', {
    transaction_id: args.transactionId,
    value: args.value,
    currency: args.currency,
    landing_page_slug: args.landingPageSlug,
    kw_variant: args.kwVariant,
    lp_campaign: args.campaignSource,
  });

  // No Meta Purchase here either (see fireLeadConversion).

  if (getEnv('VITE_TIKTOK_PIXEL_ID')) {
    callTtq('CompletePayment', {
      value: args.value,
      currency: args.currency,
      content_id: args.landingPageSlug,
      event_id: args.transactionId,
    });
  }
}

/** Fire LP view — safe to fire without consent (pure GA4 page-view-like event). */
export function fireLpView(landingPageSlug: string, kwVariant: string): void {
  callGtag('event', 'lp_view', {
    landing_page_slug: landingPageSlug,
    kw_variant: kwVariant,
  });
}

export function fireLpExitIntent(landingPageSlug: string): void {
  callGtag('event', 'lp_exit_intent_shown', { landing_page_slug: landingPageSlug });
}

export function fireLpPaymentClicked(landingPageSlug: string, kwVariant: string): void {
  callGtag('event', 'lp_payment_clicked', {
    landing_page_slug: landingPageSlug,
    kw_variant: kwVariant,
  });
}

export function fireLpCheckoutFailed(landingPageSlug: string, reason: string): void {
  callGtag('event', 'lp_checkout_failed', {
    landing_page_slug: landingPageSlug,
    reason,
  });
}

// ─────────────────────────────────────────────────────────────────────
// Thank-you-page Detox Runner game events (Rev 3)
// ─────────────────────────────────────────────────────────────────────

export function fireLpGameStarted(landingPageSlug: string): void {
  callGtag('event', 'lp_game_started', {
    landing_page_slug: landingPageSlug,
  });
}

// Rate-limit to 1 fire per second to protect GA4 quota against rapid replays.
let lastGameEndedFiredAt = 0;

export interface LpGameEndedPayload {
  distanceMeters: number;
  dayReached: number;
  isPersonalBest: boolean;
  secondsPlayed: number;
}

export function fireLpGameEnded(landingPageSlug: string, payload: LpGameEndedPayload): void {
  const now = Date.now();
  if (now - lastGameEndedFiredAt < 1000) return;
  lastGameEndedFiredAt = now;
  callGtag('event', 'lp_game_ended', {
    landing_page_slug: landingPageSlug,
    distance_meters: payload.distanceMeters,
    day_reached: payload.dayReached,
    is_personal_best: payload.isPersonalBest,
    seconds_played: Math.round(payload.secondsPlayed),
  });
}

export function fireLpGameShared(landingPageSlug: string, shareTarget: 'native' | 'clipboard' | 'prompt'): void {
  callGtag('event', 'lp_game_shared', {
    landing_page_slug: landingPageSlug,
    share_target: shareTarget,
  });
}

// ─────────────────────────────────────────────────────────────────────
// Video testimonial engagement (Rev 5.1)
// Fires once per unique milestone per video per session — caller is
// responsible for deduping (e.g. tracking milestones_fired in a ref).
// ─────────────────────────────────────────────────────────────────────

export function fireLpTestimonialPlayed(
  landingPageSlug: string,
  videoId: string,
  role: string,
): void {
  callGtag('event', 'lp_testimonial_played', {
    landing_page_slug: landingPageSlug,
    video_id: videoId,
    role,
  });
}

export function fireLpTestimonialProgress(
  landingPageSlug: string,
  videoId: string,
  pctMilestone: 25 | 50 | 75,
): void {
  callGtag('event', 'lp_testimonial_progress', {
    landing_page_slug: landingPageSlug,
    video_id: videoId,
    pct_milestone: pctMilestone,
  });
}

export function fireLpTestimonialComplete(
  landingPageSlug: string,
  videoId: string,
): void {
  callGtag('event', 'lp_testimonial_complete', {
    landing_page_slug: landingPageSlug,
    video_id: videoId,
  });
}

export function fireLpTestimonialError(
  landingPageSlug: string,
  videoId: string,
  errorCode: string,
): void {
  callGtag('event', 'lp_testimonial_error', {
    landing_page_slug: landingPageSlug,
    video_id: videoId,
    error_code: errorCode,
  });
}
