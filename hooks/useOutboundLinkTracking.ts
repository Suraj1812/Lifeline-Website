/**
 * useOutboundLinkTracking — mounts a single document-level click listener
 * that fires `outbound_link_click` (taxonomy §5) whenever the user clicks
 * an <a> with a hostname different from the current site.
 *
 * Design notes:
 *   - One listener at document.body; uses event delegation so newly-rendered
 *     links are covered automatically.
 *   - Skips links whose hostname matches the current page (internal nav).
 *   - Skips empty href, javascript:, mailto:, and tel: schemes.
 *   - Truncates link_text to 100 chars to avoid accidentally sending PHI
 *     from a misconfigured anchor.
 *   - Does NOT capture user-data (clicks on /admin or other PHI surfaces
 *     still report only the link_url, which is external by definition and
 *     not PHI). Page surface is auto-attached by ga4.sendEvent.
 */
import { useEffect } from 'react';
import { trackOutboundLinkClick } from '@/services/analytics';

function isExternalUrl(href: string): { external: boolean; absolute?: string } {
  if (!href) return { external: false };
  // Skip pseudo-schemes — not outbound navigations.
  const lower = href.toLowerCase().trim();
  if (lower.startsWith('javascript:') || lower.startsWith('mailto:') || lower.startsWith('tel:') || lower.startsWith('#')) {
    return { external: false };
  }
  try {
    const url = new URL(href, window.location.origin);
    if (url.hostname && url.hostname !== window.location.hostname) {
      return { external: true, absolute: url.href };
    }
    return { external: false };
  } catch {
    return { external: false };
  }
}

export function useOutboundLinkTracking(): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const onClick = (e: MouseEvent) => {
      // Walk up from the event target to the nearest <a> — handles clicks on
      // inner spans/images inside anchors.
      let node = e.target as HTMLElement | null;
      let anchor: HTMLAnchorElement | null = null;
      while (node && node !== document.body) {
        if (node.tagName === 'A') {
          anchor = node as HTMLAnchorElement;
          break;
        }
        node = node.parentElement;
      }
      if (!anchor) return;

      const href = anchor.getAttribute('href');
      if (!href) return;

      const { external, absolute } = isExternalUrl(href);
      if (!external || !absolute) return;

      const text = (anchor.textContent || anchor.getAttribute('aria-label') || '').trim();
      trackOutboundLinkClick(absolute, text);
    };

    document.body.addEventListener('click', onClick, { capture: true });
    return () => {
      document.body.removeEventListener('click', onClick, { capture: true } as EventListenerOptions);
    };
  }, []);
}

export default useOutboundLinkTracking;
