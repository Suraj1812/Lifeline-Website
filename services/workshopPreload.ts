/**
 * The workshop record and hero copy that the page server put into this page's HTML
 * (functions/src/shared/workshopFirstScreen.ts). Read once; both are optional, and without them the
 * workshop page loads exactly as before.
 */

export interface WorkshopPreload {
  v: 1;
  id: string;
  missing?: true;
  data?: Record<string, unknown>;
  sectionsOmitted?: true;
  poster?: { width: number; height: number };
}

let preload: WorkshopPreload | null | undefined;
let serverScreen: HTMLElement | null = null;
let isServerScreenDone = false;
let didStartWithServerScreen = false;

function isPreload(value: unknown): value is WorkshopPreload {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  if (p.v !== 1 || typeof p.id !== 'string' || !p.id) return false;
  if (p.missing === true) return true;
  return !!p.data && typeof p.data === 'object' && !Array.isArray(p.data);
}

/** The preload for this page load, or null. Never throws. */
export function readWorkshopPreload(): WorkshopPreload | null {
  if (preload !== undefined) return preload;
  preload = null;
  try {
    const el = typeof document !== 'undefined' ? document.getElementById('ll-workshop-preload') : null;
    const parsed: unknown = el?.textContent ? JSON.parse(el.textContent) : null;
    if (isPreload(parsed)) preload = parsed;
  } catch {
    preload = null;
  }
  return preload;
}

/** The preload when it is for this workshop. */
export function getWorkshopPreload(id: string | undefined): WorkshopPreload | null {
  const p = readWorkshopPreload();
  return p && id && p.id === id ? p : null;
}

/** The poster's size read by the page server, so the hero can keep its space before the image loads. */
export function getPreloadPosterSize(id: string, url: string | undefined): { width: number; height: number } | null {
  const p = getWorkshopPreload(id);
  if (!p?.poster || !url || p.data?.thumbnailUrl !== url) return null;
  return p.poster;
}

/**
 * Keep a reference to the server's hero copy before React mounts. React clears #root on its first
 * commit; WorkshopFirstScreen puts this same node back in that commit, so it is never repainted empty.
 */
export function captureServerFirstScreen(): void {
  try {
    serverScreen = document.getElementById('ll-first-screen');
    didStartWithServerScreen = serverScreen !== null;
  } catch {
    serverScreen = null;
  }
}

/** The server's hero copy for this workshop, while the real page has not replaced it yet. */
export function getServerFirstScreen(id: string | undefined): HTMLElement | null {
  if (isServerScreenDone || !serverScreen || !id) return null;
  return serverScreen.getAttribute('data-workshop-id') === id ? serverScreen : null;
}

/** True while the server's hero copy is (or is about to be) on screen for this workshop. */
export function hasServerFirstScreen(id: string | undefined): boolean {
  return getServerFirstScreen(id) !== null;
}

/** The real page is on screen: the server copy is never used again on this page load. */
export function markServerFirstScreenDone(): void {
  isServerScreenDone = true;
  serverScreen = null;
}

/** True when this page load started with the server's hero copy. */
export function startedWithServerScreen(): boolean {
  return didStartWithServerScreen;
}
