/**
 * usePhiPageGate — pushes `phi_page: true|false` to the GTM dataLayer
 * on every route change. Lets every tag inside the GTM container be
 * configured to BLOCK firing when phi_page === true.
 *
 * Why this matters: PHI routes (/admin, /account, /pos, /cp, /cp-crm,
 * /book) render patient names, emails, phone numbers. Sending those page
 * URLs or events to Google Ads / Meta / TikTok would violate HIPAA. The
 * raw GTM loader in index.html refuses to load on direct PHI entry, but
 * SPA navigation from a public page into /admin keeps GTM loaded — this
 * flag is the second line of defense.
 *
 * Pair this with a GTM container-level rule:
 *   For every marketing tag, add a Blocking Trigger:
 *     "phi_page equals true" → Tag will not fire.
 *
 * Keep the path list in sync with the gate in index.html.
 */
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const PHI_PATH_PREFIXES = [
  '/admin',
  '/account',
  '/pos',
  '/cp/',
  '/cp-crm',
  '/book/',
  '/i/',
  '/pay/',
] as const;

function isPhiPath(pathname: string): boolean {
  // The bare /i (contact-page request form) is private too, not only /i/...
  return pathname === '/i' || PHI_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

interface DataLayerWindow extends Window {
  dataLayer?: Array<Record<string, unknown>>;
}

export function usePhiPageGate(): void {
  const { pathname } = useLocation();

  useEffect(() => {
    const w = window as DataLayerWindow;
    // Don't initialize dataLayer here — index.html sets it up before any
    // script (Consent Mode v2 + GTM loader). Just push if present.
    if (!w.dataLayer || !Array.isArray(w.dataLayer)) return;
    const phi = isPhiPath(pathname);
    w.dataLayer.push({
      event: 'phi_page_change',
      phi_page: phi,
      page_path: phi ? '[REDACTED-PHI-ROUTE]' : pathname,
    });
  }, [pathname]);
}
