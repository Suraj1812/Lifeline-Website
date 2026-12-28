import { useRef, useState, useEffect } from 'react';
import { useInView } from 'framer-motion';
import { usePageOpen } from '@/hooks/usePageLoading';

export function useReliableInView(options: { once?: boolean; amount?: number | 'some' | 'all'; margin?: string } = {}) {
  const { once = true, amount = 0, margin = '0px' } = options;
  const ref = useRef<Element>(null);
  const [hasBeenVisible, setHasBeenVisible] = useState(false);
  // In view does not count while the loading screen is still over it.
  const isPageOpen = usePageOpen();

  const isInView = useInView(ref, { once, amount, margin: margin as any });

  // Mount-time check: if the element is already in the viewport when it mounts
  // (e.g. after async data loads), getBoundingClientRect catches it immediately.
  useEffect(() => {
    if (hasBeenVisible) return;
    const element = ref.current;
    if (!element) return;
    const rafId = requestAnimationFrame(() => {
      const rect = element.getBoundingClientRect();
      const windowHeight = window.innerHeight || document.documentElement.clientHeight;
      if (rect.top < windowHeight && rect.bottom > 0) {
        setHasBeenVisible(true);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [hasBeenVisible]);

  // Sync with framer-motion's useInView
  useEffect(() => {
    if (isInView && !hasBeenVisible) setHasBeenVisible(true);
  }, [isInView, hasBeenVisible]);

  return { ref, isVisible: isPageOpen && (hasBeenVisible || isInView) };
}
