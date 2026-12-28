import { useEffect, useState } from 'react';

const FAB_SIZE = 56; // w-14 h-14
const FAB_GAP = 24; // bottom-6 right-6
const PROGRAM_PAGE = /^\/programs\/[^/]+\/?$/;

/**
 * Phones, program pages: how far (px) the chat button must move up so it never covers the price box's
 * Enroll button. 0 everywhere else. Owner decision, 20 Dec 2026.
 */
export function useChatLiftOverEnroll(pathname: string, isChatOpen: boolean): number {
  const [lift, setLift] = useState(0);

  useEffect(() => {
    if (isChatOpen || !PROGRAM_PAGE.test(pathname)) {
      setLift(0);
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      if (window.innerWidth >= 768) { setLift(0); return; }
      const target = document.querySelector('#enroll-action a, #enroll-action button');
      if (!target) { setLift(0); return; }
      const r = target.getBoundingClientRect();
      const fabLeft = window.innerWidth - FAB_GAP - FAB_SIZE;
      const fabTop = window.innerHeight - FAB_GAP - FAB_SIZE;
      const fabBottom = window.innerHeight - FAB_GAP;
      const overlaps = r.right > fabLeft && r.left < window.innerWidth - FAB_GAP && r.bottom > fabTop && r.top < fabBottom;
      setLift(overlaps ? Math.ceil(fabBottom - r.top) + 12 : 0);
    };
    const onChange = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onChange, { passive: true });
    window.addEventListener('resize', onChange);
    // Late content (pictures, stories) moves the box without a scroll: measure again twice a second.
    const timer = window.setInterval(onChange, 500);
    return () => {
      window.removeEventListener('scroll', onChange);
      window.removeEventListener('resize', onChange);
      window.clearInterval(timer);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pathname, isChatOpen]);

  return lift;
}
