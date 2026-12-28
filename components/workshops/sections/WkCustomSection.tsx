import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useWorkshopText } from '../WorkshopTextContext';
import type { WorkshopCustomSection } from '@/types/workshopSection';
import { text } from './accents';
import { promoTickerHeight } from '@/utils/promoTickerOffset';
import {
  buildCustomSectionDocument,
  CUSTOM_SECTION_SANDBOX,
  type CustomSectionMessage,
} from './customSectionDocument';

/** Fired on window; the workshop page listens and scrolls to its registration form. */
export const WK_REGISTER_REQUEST_EVENT = 'wk:register-request';

/** Clearance for the fixed Navbar when the page scrolls to an anchor inside the frame (plus the sale strip, if shown). */
const NAVBAR_OFFSET = 96;

/** Until the frame reports its real height. Keeps the layout from collapsing to 0. */
const INITIAL_HEIGHT = 480;

/**
 * Renders designer-supplied HTML in a sandboxed iframe.
 *
 * See customSectionDocument.ts for why this is a sandboxed frame and not
 * dangerouslySetInnerHTML: in short, scripts never ran that way, the upload's CSS
 * restyled the entire site, and it executed on the same origin as /account.
 *
 * Messages from the frame are trusted only when event.source is THIS iframe's window
 * AND the payload carries this instance's id. A sandboxed frame's origin is the string
 * "null", so the origin cannot be used to tell frames apart.
 */
export default function WkCustomSection({ section }: { section: WorkshopCustomSection }) {
  const { t } = useWorkshopText();
  const html = text(section.html);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const reactId = useId();
  const frameId = `wk-custom-${section.id}-${reactId}`;
  const [height, setHeight] = useState(INITIAL_HEIGHT);

  const srcDoc = useMemo(
    () => (html ? buildCustomSectionDocument(html, frameId) : ''),
    [html, frameId]
  );

  useEffect(() => {
    if (!html) return;
    const onMessage = (event: MessageEvent) => {
      const frame = frameRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as Partial<CustomSectionMessage> | null;
      if (!data || data.__wk !== frameId) return;

      if (data.type === 'height') {
        const h = Number((data as { height?: unknown }).height);
        // Bound it: a buggy or hostile upload must not be able to make the page
        // effectively infinite.
        if (Number.isFinite(h) && h > 0) setHeight(Math.min(Math.ceil(h), 50_000));
        return;
      }

      if (data.type === 'register') {
        window.dispatchEvent(new CustomEvent(WK_REGISTER_REQUEST_EVENT));
        return;
      }

      if (data.type === 'scroll') {
        const top = Number((data as { top?: unknown }).top);
        if (!Number.isFinite(top)) return;
        const frameTop = frame.getBoundingClientRect().top + window.scrollY;
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        window.scrollTo({ top: frameTop + top - NAVBAR_OFFSET - promoTickerHeight(), behavior: reduce ? 'auto' : 'smooth' });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [html, frameId]);

  if (!html) return null;

  return (
    <iframe
      ref={frameRef}
      title={t.designFrameTitle}
      srcDoc={srcDoc}
      sandbox={CUSTOM_SECTION_SANDBOX}
      loading="lazy"
      scrolling="no"
      className="block w-full border-0"
      style={{ height }}
    />
  );
}
