/**
 * The loading screen itself: #ll-cover in index.html, so that it is there from the first paint, before this code.
 * It covers the whole window, the menu too. If it is not in the document, nothing here does anything and pages simply
 * open.
 */
const FADE_MS = 450;
/** With the 3D plant: its last leaves open, then the wind takes them, and the page is in view before the last one is gone. */
const GROW_MS = 520;
const IN_VIEW_MS = 640;
const WIND_MS = 980;

const cover = () => document.getElementById('ll-cover');
const pause = (ms: number) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });
let leaving = 0;

export const isCoverUp = () => cover()?.dataset.state === 'up';

export function raiseCover(isFirstPage: boolean): void {
  const element = cover();
  if (!element) return;
  leaving += 1;
  if (element.dataset.state !== 'up') element.style.setProperty('--done', '0.08');
  element.toggleAttribute('data-whole', isFirstPage);
  element.toggleAttribute('data-app', true);
  element.dataset.state = 'up';
}

/** How much of the page is there, from 0 to 1. The line never goes back. */
export function fillCover(share: number): void {
  const element = cover();
  if (!element) return;
  const now = Number(element.style.getPropertyValue('--done')) || 0;
  if (share > now) element.style.setProperty('--done', share.toFixed(3));
}

/** Resolves when the page is in full view. */
export async function liftCover(): Promise<void> {
  const element = cover();
  if (element?.dataset.state !== 'up') return;
  const turn = ++leaving;
  const isWithPlant = element.dataset.scene === 'on';
  if (isWithPlant) await pause(GROW_MS);
  if (turn !== leaving) return;
  element.dataset.state = 'leaving';
  const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.setTimeout(() => { if (turn === leaving) delete element.dataset.state; }, isWithPlant ? WIND_MS : isCalm ? 0 : FADE_MS);
  await pause(isWithPlant ? IN_VIEW_MS : isCalm ? 0 : FADE_MS);
}

/** Away at once: a page without a loading screen, or one that failed. */
export function dropCover(): void {
  leaving += 1;
  delete cover()?.dataset.state;
}
