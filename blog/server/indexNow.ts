// IndexNow (Bing, Yandex, Seznam, Naver, Yep) is told when public article URLs change. Google does not use it.
// The key is public by design: search engines verify it by fetching https://<host>/<key>.txt (public/<key>.txt).
export const INDEXNOW_KEY = '08660ac1c0c1baf631662fff53f1c037';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

type Send = (url: string, init: RequestInit) => Promise<Response>;
export interface IndexNowOptions { origin: string; key?: string; fetch?: Send; timeoutMs?: number }

// Paths are site-relative (`/blog/<slug>`). Rejections and network errors are logged, never thrown,
// because a publication must not fail or wait long on a third-party ping.
export function indexNowNotifier({ origin, key = INDEXNOW_KEY, fetch: send = fetch, timeoutMs = 5000 }: IndexNowOptions): (paths: string[]) => Promise<void> {
  const host = new URL(origin).host;
  return async paths => {
    const urlList = [...new Set(paths.filter(path => path.startsWith('/')).map(path => `${origin}${path}`))];
    if (!urlList.length) return;
    try {
      const response = await send(ENDPOINT, {
        method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host, key, keyLocation: `${origin}/${key}.txt`, urlList }), signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) console.warn('IndexNow did not accept the changed blog URLs', response.status);
    } catch (error) {
      console.warn('IndexNow notification failed', error instanceof Error ? error.message : 'Unknown error');
    }
  };
}
