import { isPageHeld } from '@/hooks/usePageLoading';

/**
 * How long the loading screen may stay, in ms since the visit to this page began. Up to `all` it waits for every
 * photo of the page; after that only for what the visitor sees first; at `needed` the page opens as it is.
 */
interface Limits { all: number; needed: number }

const CHECK_MS = 60;
/** The page counts as finished when nothing was added to it for this long (late data, Tailwind's run-time styles). */
const QUIET_MS = 180;
/** Some parts never stop changing (the app's demo screens): they do not hold the page longer than this. */
const LONGEST_RESTLESS_MS = 900;
const FACES = ['400', '500', '600', '700'].map((weight) => `${weight} 1em "Hanken Grotesk"`);

interface Wait {
  /** When this visit began, on the performance.now() clock. */
  startedAt: number;
  limits: Limits;
  signal: AbortSignal;
  onProgress: (share: number) => void;
}

interface SlowNetwork { saveData?: boolean; effectiveType?: string }

/** On a very slow or metered connection the photos further down wait until they are scrolled to, as usual. */
function isSparing(): boolean {
  const network = (navigator as Navigator & { connection?: SlowNetwork }).connection;
  return network?.saveData === true || /2g/.test(network?.effectiveType ?? '');
}

const isSeenFirst = (image: HTMLImageElement) => {
  const { top, bottom, width } = image.getBoundingClientRect();
  return width > 0 && bottom > 0 && top < window.innerHeight * 1.2;
};

/** Cards a phone keeps behind a button (.phone-fold in styles/pages.css) load their photos when it is pressed. */
const isNotFolded = (image: HTMLImageElement) => !image.closest('.phone-fold') || image.getClientRects().length > 0;

/** A photo that is still on its way when the page opens fades in instead of popping in (styles/site.css). */
function softenLatePhotos(images: HTMLImageElement[]): void {
  images.filter((image) => !image.complete).forEach((image) => {
    image.dataset.late = 'wait';
    const show = () => { image.dataset.late = 'in'; };
    image.addEventListener('load', show, { once: true });
    image.addEventListener('error', show, { once: true });
  });
}

/** Resolves when the page at this address is ready to be shown: its code, data, fonts, styles and photos. */
export async function waitForPage(pathname: string, { startedAt, limits, signal, onProgress }: Wait): Promise<void> {
  let changedAt = performance.now();
  let isFontReady = false;
  let settledSince = 0;
  const watcher = new MutationObserver(() => { changedAt = performance.now(); });
  watcher.observe(document.documentElement, { childList: true, subtree: true });
  void Promise.all(FACES.map((face) => document.fonts.load(face))).catch(() => []).then(() => { isFontReady = true; });
  const isWithAllPhotos = !isSparing();

  try {
    for (;;) {
      if (signal.aborted) return;
      const now = performance.now();
      const spent = now - startedAt;
      const page = document.querySelector<HTMLElement>('[data-page]');
      const isMounted = page?.dataset.page === pathname;
      const isDataReady = isMounted && !isPageHeld();
      const images = isMounted ? Array.from(document.querySelectorAll<HTMLImageElement>('#root img')).filter(isNotFolded) : [];
      if (isWithAllPhotos) images.filter((image) => image.loading === 'lazy').forEach((image) => { image.loading = 'eager'; });
      const awaited = isWithAllPhotos && spent < limits.all ? images : images.filter(isSeenFirst);
      const loaded = awaited.filter((image) => image.complete).length;
      const isComplete = isDataReady && isFontReady && loaded === awaited.length;

      // The line keeps moving while the data is on its way, then shows the share of photos that are here.
      if (isDataReady) onProgress(0.5 + 0.48 * (awaited.length ? loaded / awaited.length : 1));
      else onProgress(0.1 + 0.38 * (1 - Math.exp(-spent / 2500)));

      settledSince = isComplete ? settledSince || now : 0;
      const isStill = now - changedAt > QUIET_MS || (settledSince > 0 && now - settledSince > LONGEST_RESTLESS_MS);
      // Opened in a tab in the background: wait until someone looks, so that nothing plays unseen.
      if (!document.hidden && ((isComplete && isStill) || spent > limits.needed)) {
        softenLatePhotos(images);
        onProgress(1);
        return;
      }
      await new Promise((resolve) => { window.setTimeout(resolve, CHECK_MS); });
    }
  } finally {
    watcher.disconnect();
  }
}
