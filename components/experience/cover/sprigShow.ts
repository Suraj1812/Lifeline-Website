import { Sprig, type SprigCanvas } from './sprig';

/** Plays the plant of the loading screen: what start.ts asks for, one picture per frame. Runs in the worker, or on the page if that cannot be. */

export interface SprigSize { width: number; height: number; ratio: number }
export type SprigOrder =
  | { do: 'begin'; canvas: SprigCanvas }
  | { do: 'size'; size: SprigSize }
  | { do: 'show' }
  | { do: 'grow'; share: number }
  | { do: 'leave' }
  | { do: 'hide' };

/** Keep in step with .ll-cover-mark in index.html: the logo stands just below the foot of the plant. */
const FOOT = 0.6;
const nextFrame = (play: (now: number) => void) => (
  typeof self.requestAnimationFrame === 'function' ? self.requestAnimationFrame(play) : self.setTimeout(() => play(performance.now()), 16)
);

async function picture(url: string, premultiplyAlpha: PremultiplyAlpha): Promise<ImageBitmap> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return createImageBitmap(await response.blob(), { premultiplyAlpha });
}

export class SprigShow {
  private isOn = false;
  private isLeaving = false;
  private share = 0;
  private grown = 0;
  private wind = 0;
  private time = 0;
  private last = 0;
  private turn = 0;
  private size: SprigSize = { width: 1, height: 1, ratio: 1 };

  private constructor(private readonly sprig: Sprig, private readonly onSeen: () => void) {}

  /** Null when the browser cannot draw it. `onSeen` is called when the plant is on the canvas. */
  static async create(canvas: SprigCanvas, onSeen: () => void): Promise<SprigShow | null> {
    const [colors, relief] = await Promise.all([picture('/leaves/color.webp', 'premultiply'), picture('/leaves/relief.webp', 'none')]);
    const sprig = Sprig.create(canvas, colors, relief);
    colors.close();
    relief.close();
    return sprig && new SprigShow(sprig, onSeen);
  }

  obey(order: SprigOrder): void {
    if (order.do === 'size') { this.size = order.size; if (this.isOn) this.fit(); }
    if (order.do === 'grow') this.share = order.share;
    if (order.do === 'leave') this.isLeaving = true;
    if (order.do === 'hide') { this.isOn = false; this.turn += 1; this.sprig.rest(); }
    if (order.do === 'show') this.start();
  }

  private start(): void {
    this.isOn = true;
    this.isLeaving = false;
    this.grown = 0; this.wind = 0; this.time = 0;
    this.fit();
    this.last = performance.now();
    const turn = ++this.turn;
    let isFirst = true;
    const play = (now: number) => {
      if (turn !== this.turn) return;
      this.step(Math.min(0.05, Math.max(0, now - this.last) / 1000));
      this.last = now;
      if (isFirst) { isFirst = false; this.onSeen(); }
      nextFrame(play);
    };
    nextFrame(play);
  }

  private step(seconds: number): void {
    this.time += seconds;
    // It follows the loading softly, and hurries for the last bit once everything is there.
    const isAll = this.share >= 1;
    const wanted = (this.share - this.grown) * (1 - Math.exp(-seconds * (isAll ? 9 : 2.6)));
    this.grown += Math.min(wanted, seconds * (isAll ? 2.6 : 0.8));
    if (this.isLeaving) this.wind += seconds;
    this.sprig.draw({ time: this.time, grown: this.grown, wind: this.wind });
  }

  private fit(): void {
    const { width, height, ratio } = this.size;
    this.sprig.resize(width, height, ratio, [width / 2, height * FOOT], Math.min(height * 0.44, width * 0.86));
  }
}
