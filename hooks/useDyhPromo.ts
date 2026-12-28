import { useCallback } from 'react';
import { useSiteSettings } from '@/contexts/SiteContentContext';
import { trackProgramPromoClicked } from '@/services/analytics';
import { bufferEvent } from '@/services/journeyEventBuffer';
import { firestoreLeadsApi } from '@/services/firestoreLeads';
import { DYH_INTEREST_TAG, DyhPromoPlacement } from '@/constants/dyhPromo';

/**
 * QA override: visiting any store surface with `?dyh_promo_preview=1` forces the
 * promos to render in ANY environment (cached to sessionStorage for the session).
 * This lets us QA on staging WITHOUT flipping the shared `dyhStorePromo` flag
 * (which lives in the cross-environment `lifeline_site_settings/global` doc).
 */
function hasQaPreviewOverride(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('dyh_promo_preview') === '1') {
      sessionStorage.setItem('dyh_promo_preview', '1');
    }
    return sessionStorage.getItem('dyh_promo_preview') === '1';
  } catch {
    return false;
  }
}

/**
 * Central gate + interaction handler for the DYH store cross-sell promos.
 * `enabled` is fail-closed: undefined flag → false.
 */
export function useDyhPromo() {
  const { settings } = useSiteSettings();
  const flagOn = settings?.features?.dyhStorePromo === true;
  const enabled = flagOn || hasQaPreviewOverride();

  const onPromoClick = useCallback(
    (placement: DyhPromoPlacement, destination: string, email?: string) => {
      // GA4 (best-effort — never block navigation)
      try {
        trackProgramPromoClicked(placement, destination);
      } catch {
        /* noop */
      }
      // First-party journey event (consent-gated inside bufferEvent)
      try {
        bufferEvent('cta_clicked', {
          metadata: { placement, program: 'dyh', destination },
        });
      } catch {
        /* noop */
      }
      // Tag the existing lead with DYH interest — only when we know the email
      // (e.g. post-purchase). Mirrors CheckoutPage's existing getByEmail pattern.
      if (email) {
        firestoreLeadsApi
          .getByEmail(email)
          .then((lead) => (lead ? firestoreLeadsApi.addTag(lead.id, DYH_INTEREST_TAG) : null))
          .catch((err) => console.error('DYH promo lead-tag failed:', err));
      }
    },
    []
  );

  return { enabled, onPromoClick };
}
