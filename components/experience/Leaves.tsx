import React, { useEffect, useRef, useState } from 'react';
import type { LeafPose, LeafRenderer } from './leafRenderer';
import { usePageOpen } from '@/hooks/usePageLoading';

const PHONE = '(max-width: 899px)';
const CALM = '(prefers-reduced-motion: reduce)';

/** One leaf and its habits. Shares are of the screen width or height. */
interface Leaf {
  side: number;
  start: number;
  length: number;
  /** Near leaves are bigger and pass faster when the page is scrolled. */
  near: number;
  kind: 0 | 1 | 2;
  phase: number;
  curl: number;
  fold: number;
  roll: number;
}

// Most of them fall in the empty margins left and right of the text; a few pass behind it, very faint (see .leaves).
const WIDE: Leaf[] = [
  { side: 0.035, start: 0.16, length: 150, near: 0.62, kind: 0, phase: 0.0, curl: 0.9, fold: 0.32, roll: 0.6 },
  { side: 0.962, start: 0.42, length: 172, near: 0.7, kind: 1, phase: 1.3, curl: -0.8, fold: 0.36, roll: -0.7 },
  { side: 0.072, start: 0.72, length: 118, near: 0.4, kind: 2, phase: 2.2, curl: 1.1, fold: 0.42, roll: 2.3 },
  { side: 0.93, start: 0.93, length: 128, near: 0.45, kind: 0, phase: 3.1, curl: 0.7, fold: 0.4, roll: 1.4 },
  { side: 0.012, start: 1.12, length: 236, near: 1, kind: 1, phase: 4.4, curl: 0.8, fold: 0.3, roll: -0.4 },
  { side: 0.985, start: 1.3, length: 112, near: 0.36, kind: 2, phase: 5.0, curl: -1.0, fold: 0.38, roll: 3.0 },
  { side: 0.34, start: 0.55, length: 104, near: 0.3, kind: 0, phase: 0.8, curl: 0.9, fold: 0.34, roll: 1.0 },
  { side: 0.66, start: 1.22, length: 112, near: 0.34, kind: 1, phase: 2.8, curl: -0.7, fold: 0.4, roll: -2.0 },
];
const NARROW: Leaf[] = [
  { side: 0.02, start: 0.24, length: 96, near: 0.5, kind: 0, phase: 0.0, curl: 0.9, fold: 0.34, roll: 0.7 },
  { side: 0.98, start: 0.58, length: 108, near: 0.6, kind: 1, phase: 1.9, curl: -0.8, fold: 0.36, roll: -0.8 },
  { side: 0.1, start: 0.98, length: 82, near: 0.34, kind: 2, phase: 3.4, curl: 1.0, fold: 0.4, roll: 2.2 },
  { side: 0.9, start: 1.26, length: 88, near: 0.4, kind: 0, phase: 4.6, curl: 0.8, fold: 0.38, roll: -2.4 },
];

/** Where a leaf is after `time` seconds of falling with the page scrolled to `scroll`. */
function pose(leaf: Leaf, time: number, scroll: number, width: number, height: number): LeafPose {
  const loop = height * 1.45;
  const fallen = leaf.start * height + time * (7 + leaf.near * 7) - scroll * (0.12 + leaf.near * 0.2);
  const swing = Math.sin(time * 0.42 + leaf.phase);
  const slow = Math.sin(time * 0.19 + leaf.phase * 1.7);
  return {
    x: leaf.side * width + swing * leaf.length * 0.16,
    y: ((fallen % loop) + loop) % loop - height * 0.22,
    length: leaf.length,
    // The blade tilts the way it swings, like a leaf that rides the air.
    yaw: 0.5 * swing + 0.35 * slow,
    pitch: -0.45 + 0.4 * Math.cos(time * 0.42 + leaf.phase),
    roll: leaf.roll + 0.34 * Math.sin(time * 0.42 + leaf.phase - 0.6) + time * 0.02 * (leaf.phase % 2 > 1 ? 1 : -1),
    kind: leaf.kind,
    curl: leaf.curl + 0.12 * slow,
    fold: leaf.fold,
    blur: leaf.near > 0.9 ? 2.4 : leaf.near < 0.35 ? 1.1 : 0,
    opacity: 1,
  };
}

/** A few leaves that drift slowly behind the content. Decoration only: never above text, buttons or photos. */
export default function Leaves() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const isPageOpen = usePageOpen();
  const [isDrawn, setIsDrawn] = useState(false);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const isPhone = window.matchMedia(PHONE);
    const isCalm = window.matchMedia(CALM);
    let renderer: LeafRenderer | null = null;
    let isGone = false;
    let frame = 0;
    let last = 0;
    let time = 40; // already on their way when the page opens
    let size = { width: 1, height: 1 };

    const draw = (scroll: number) => {
      const leaves = isPhone.matches ? NARROW : WIDE;
      renderer?.render(leaves.map((leaf) => pose(leaf, time, scroll, size.width, size.height)));
    };
    const tick = (now: number) => {
      time += Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(window.scrollY);
      frame = requestAnimationFrame(tick);
    };
    /** Runs only while the tab is on screen; for visitors who asked for less motion it is a still picture. */
    const run = () => {
      cancelAnimationFrame(frame);
      if (!renderer || document.hidden) return;
      if (isCalm.matches) { draw(0); return; }
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element;
      if (!renderer || (width === size.width && height === size.height)) return;
      size = { width, height };
      renderer.resize(width, height, Math.min(window.devicePixelRatio || 1, 1.75));
      run();
    };

    const load = async () => {
      try {
        const { LeafRenderer: Renderer } = await import('./leafRenderer');
        // React's strict mode starts this twice on the same canvas: the first start must not take the picture from the second.
        if (isGone) return;
        const made = await Renderer.create(element);
        if (isGone) { made?.dispose(); return; }
        renderer = made;
        if (!renderer) return;
        measure();
        run();
        setIsDrawn(true);
      } catch (error: unknown) {
        console.error('The leaves could not be drawn:', error);
      }
    };
    void load();
    const lost = (event: Event) => { event.preventDefault(); cancelAnimationFrame(frame); renderer = null; setIsDrawn(false); };

    window.addEventListener('resize', measure);
    document.addEventListener('visibilitychange', run);
    isCalm.addEventListener('change', run);
    element.addEventListener('webglcontextlost', lost);
    // The graphics card gives the picture back, for example after the computer was asleep.
    element.addEventListener('webglcontextrestored', load);
    return () => {
      isGone = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      document.removeEventListener('visibilitychange', run);
      isCalm.removeEventListener('change', run);
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('webglcontextrestored', load);
      renderer?.dispose();
    };
  }, []);

  return <canvas ref={canvas} className="leaves" data-ready={(isDrawn && isPageOpen) || undefined} aria-hidden="true" />;
}
