/**
 * usePrefersReducedMotion — boolean hook for WCAG 2.3.3 motion sensitivity.
 *
 * Use it alongside Framer Motion's `useReducedMotion()` AND the global
 * `@media (prefers-reduced-motion: reduce)` CSS fallback to cover
 * React components + plain CSS animations.
 */
import { useEffect, useState } from 'react';

export function usePrefersReducedMotion(): boolean {
  const [prefers, setPrefers] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefers(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefers(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return prefers;
}
