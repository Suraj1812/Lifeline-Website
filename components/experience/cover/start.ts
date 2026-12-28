import type { SprigOrder } from './sprigShow';

/**
 * Brings the plant into the loading screen (#ll-cover in index.html). Its own small file, asked for before the site's
 * code (vite.config.ts), so that it is there early. It only watches the loading screen: data-state and the --done line.
 * index.html sets data-plant where it can be shown; everywhere else the loading screen is the logo and the line.
 */

/** Between pages a short wait stays plain; the plant comes when it takes longer than this. */
const SHORT_WAIT_MS = 400;
const MOST_PIXELS = 2_800_000;

type Send = (order: SprigOrder) => void;

async function makeShow(canvas: HTMLCanvasElement, onSeen: () => void): Promise<Send> {
  if (typeof Worker === 'function' && 'transferControlToOffscreen' in canvas) {
    const worker = new Worker(new URL('./sprig.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = onSeen;
    const paper = canvas.transferControlToOffscreen();
    worker.postMessage({ do: 'begin', canvas: paper } satisfies SprigOrder, [paper]);
    return (order) => worker.postMessage(order);
  }
  const { SprigShow } = await import('./sprigShow');
  const show = await SprigShow.create(canvas, onSeen);
  return (order) => show?.obey(order);
}

function attach(cover: HTMLElement): void {
  let send: Send | null = null;
  let isAsked = false;
  let isShown = false;
  let waiting = 0;
  const share = () => Number(cover.style.getPropertyValue('--done')) || 0;

  const measure = () => {
    const [width, height] = [window.innerWidth, window.innerHeight];
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MOST_PIXELS / (width * height)));
    send?.({ do: 'size', size: { width, height, ratio } });
  };
  const show = async () => {
    if (!isAsked) {
      isAsked = true;
      const canvas = document.createElement('canvas');
      canvas.className = 'll-cover-scene';
      cover.prepend(canvas);
      send = await makeShow(canvas, () => { if (isShown) cover.dataset.scene = 'on'; });
      window.addEventListener('resize', measure);
    }
    if (!send || isShown || cover.dataset.state !== 'up') return;
    isShown = true;
    measure();
    send({ do: 'grow', share: share() });
    send({ do: 'show' });
  };
  const follow = () => {
    const { state } = cover.dataset;
    if (state === 'up') {
      send?.({ do: 'grow', share: share() });
      if (!isShown && !waiting) waiting = window.setTimeout(() => { waiting = 0; show().catch((error: unknown) => console.error('The plant could not be drawn:', error)); }, cover.hasAttribute('data-whole') ? 0 : SHORT_WAIT_MS);
      return;
    }
    window.clearTimeout(waiting);
    waiting = 0;
    if (state === 'leaving') { send?.({ do: 'leave' }); return; }
    if (isShown) send?.({ do: 'hide' });
    isShown = false;
    delete cover.dataset.scene;
  };
  new MutationObserver(follow).observe(cover, { attributes: true, attributeFilter: ['data-state', 'style'] });
  follow();
}

const cover = document.getElementById('ll-cover');
if (cover?.hasAttribute('data-plant')) attach(cover);
