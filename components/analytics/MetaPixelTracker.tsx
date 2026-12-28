import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { metaPixel, setMetaViewerRole } from '@/services/analytics/metaPixel';
import type { MetaViewer } from '@/services/analytics/metaPixelGate';

/**
 * Tells the Meta Pixel which page the visitor is on and whether they are signed in. Renders nothing.
 *
 * Place it AFTER <AnalyticsTracker /> in Root.tsx: that tracker's first effect removes the email-link
 * token (llt) from the address, and the pixel must never see it. All rules live in
 * services/analytics/metaPixelGate.ts.
 */
export default function MetaPixelTracker() {
  const { pathname } = useLocation();
  const { loading, user, isStaff } = useAuth();
  const viewer: MetaViewer = loading ? 'pending' : user ? 'signed-in' : 'visitor';
  // Checkout events (InitiateCheckout, Purchase) wait for this, so staff are never counted as buyers.
  const role = loading ? 'unknown' : isStaff ? 'staff' : 'customer';

  useEffect(() => {
    metaPixel.mount();
  }, []);

  useEffect(() => {
    metaPixel.setViewer(viewer);
  }, [viewer]);

  useEffect(() => {
    setMetaViewerRole(role);
  }, [role]);

  useEffect(() => {
    metaPixel.onRoute();
  }, [pathname, viewer]);

  return null;
}
