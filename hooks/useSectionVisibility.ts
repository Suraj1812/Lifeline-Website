import { useEffect, useRef } from 'react';

/**
 * Fire a callback once when an element first enters the viewport.
 *
 * Used to track section visibility for taxonomy events like
 * `homepage_section_visible`, `program_section_visible`, `lp_section_visible`.
 * Deduplicates per (sessionStorage namespace, sectionKey) so a page reload
 * within the same tab still fires fresh, but scrolling back up to a section
 * doesn't re-fire.
 *
 * @param sectionKey - Unique identifier for this section + surface, e.g.
 *   'program_detail:kyh:journey'. Used as the sessionStorage dedupe key.
 * @param onVisible - Callback fired exactly once when section enters viewport.
 * @param threshold - IntersectionObserver visibility threshold (default 0.5).
 * @returns A ref to attach to the section element.
 */
export function useSectionVisibility<T extends Element = Element>(
  sectionKey: string,
  onVisible: () => void,
  threshold: number = 0.5,
) {
  const ref = useRef<T | null>(null);
  const firedRef = useRef(false);

  useEffect(() => {
    if (!sectionKey || typeof window === 'undefined') return;
    if (!('IntersectionObserver' in window)) return;

    // Dedupe across re-renders within a session.
    const storageKey = `ll_section_seen:${sectionKey}`;
    try {
      if (sessionStorage.getItem(storageKey)) {
        firedRef.current = true;
        return;
      }
    } catch { /* sessionStorage may be unavailable */ }

    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !firedRef.current) {
            firedRef.current = true;
            try { sessionStorage.setItem(storageKey, '1'); } catch { /* ignore */ }
            try { onVisible(); } catch (err) { console.warn('[useSectionVisibility] onVisible threw', err); }
            observer.disconnect();
            break;
          }
        }
      },
      { threshold },
    );

    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionKey]);

  return ref;
}
