/**
 * consentLoader — dynamically injects the TikTok Pixel script AFTER the user clicks Accept.
 * Google Ads + GA4 are already loaded via Consent Mode v2 (denied→granted update is enough,
 * no script injection). The Meta Pixel has its own loader: services/analytics/metaPixel.ts.
 *
 * Safe to call multiple times — guards against double-injection.
 */

function getEnv(key: string): string | undefined {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  const val = env?.[key];
  return val && val.length > 0 ? val : undefined;
}

let tiktokInjected = false;

function injectTikTokPixel(pixelId: string): void {
  if (tiktokInjected) return;
  tiktokInjected = true;

  (function(w: Window, d: Document, t: string) {
    const ttq = ((w as unknown as { TiktokAnalyticsObject?: string }).TiktokAnalyticsObject = t);
    const _ttq = ((w as unknown as Record<string, unknown>)[ttq] = ((w as unknown as Record<string, unknown>)[ttq] as { methods?: string[]; load?: (id: string) => void; setAndDefer?: (t: unknown, e: string) => void; page?: () => void } || {})) as {
      methods?: string[];
      load?: (id: string) => void;
      setAndDefer?: (t: unknown, e: string) => void;
      page?: () => void;
      _i?: Record<string, unknown>;
      _t?: Record<string, number>;
      _o?: Record<string, unknown>;
    };
    _ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie'];
    _ttq.setAndDefer = function(e: unknown, method: string) {
      (e as Record<string, (...args: unknown[]) => void>)[method] = function(...args: unknown[]) {
        const payload = [method, ...args];
        ((e as Record<string, unknown[]>)._i = (e as Record<string, unknown[]>)._i || []).push(payload);
      };
    };
    for (let i = 0; i < (_ttq.methods?.length || 0); i++) {
      _ttq.setAndDefer?.(_ttq, _ttq.methods![i]);
    }
    _ttq.load = function(id: string) {
      const o = 'https://analytics.tiktok.com/i18n/pixel/events.js';
      _ttq._i = _ttq._i || {};
      _ttq._i[id] = [];
      (_ttq._i[id] as { _u?: string })._u = o;
      _ttq._t = _ttq._t || {};
      _ttq._t[id] = Date.now();
      _ttq._o = _ttq._o || {};
      const n = d.createElement('script');
      n.type = 'text/javascript';
      n.async = true;
      n.src = o + '?sdkid=' + id + '&lib=' + t;
      const e = d.getElementsByTagName('script')[0];
      e.parentNode?.insertBefore(n, e);
    };
    _ttq.load(pixelId);
    _ttq.page?.();
  })(window, document, 'ttq');
}

/** Call once on consent=accepted. Idempotent. */
export function loadAdPixelsAfterConsent(): void {
  if (typeof window === 'undefined') return;

  const tiktokId = getEnv('VITE_TIKTOK_PIXEL_ID');
  if (tiktokId) {
    try {
      injectTikTokPixel(tiktokId);
    } catch (err) {
      console.error('TikTok Pixel failed to initialize', err);
    }
  }
}
