import { SprigShow, type SprigOrder } from './sprigShow';

// Off the main thread: the page behind the loading screen is being built there, which would make the plant late and stutter.
let show: Promise<SprigShow | null> = Promise.resolve(null);

self.onmessage = ({ data: order }: MessageEvent<SprigOrder>) => {
  if (order.do === 'begin') show = SprigShow.create(order.canvas, () => self.postMessage('seen'));
  else show.then((plant) => plant?.obey(order)).catch((error: unknown) => console.error('The plant could not be drawn:', error));
};
