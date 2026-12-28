import { useLayoutEffect, useRef } from 'react';
import { getServerFirstScreen } from '@/services/workshopPreload';

interface Props {
  workshopId: string;
}

/**
 * Shows the page server's copy of the workshop hero while the page code loads.
 *
 * It moves the server's own DOM node in (it does not re-create it), inside the same commit in which React
 * cleared #root, so the screen is never painted empty and the poster image is not loaded again. The real
 * page replaces this component in one commit (WorkshopDetailPage's Suspense boundary).
 */
export default function WorkshopFirstScreen({ workshopId }: Props) {
  const host = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const node = getServerFirstScreen(workshopId);
    const el = host.current;
    if (node && el && node.parentNode !== el) el.appendChild(node);
  }, [workshopId]);

  return <div ref={host} />;
}
