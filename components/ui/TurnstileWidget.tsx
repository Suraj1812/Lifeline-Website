import React, { useEffect, useRef } from 'react';
import { useTheme } from '@/components/ThemeContext';

/** The subset of Cloudflare's `window.turnstile` API this component uses. */
interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
  execute(widgetId: string): void;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    __lifelineTurnstileOnload?: () => void;
  }
}

const SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__lifelineTurnstileOnload';

let scriptPromise: Promise<TurnstileApi> | null = null;

/** Loads the Turnstile script once per page visit. A failed load clears the promise so a later page can retry. */
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    window.__lifelineTurnstileOnload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('Turnstile loaded without its API'));
    };
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      scriptPromise = null;
      script.remove();
      reject(new Error('Turnstile script failed to load'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export interface TurnstileHandle {
  execute(): void;
  reset(): void;
}

interface Props {
  siteKey: string;
  action: string;
  onToken: (token: string) => void;
  onExpire: () => void;
  onError: (code: string) => void;
  onLoadFailed: () => void;
  onInteractiveChange: (isInteractive: boolean) => void;
  onReady: (handle: TurnstileHandle | null) => void;
}

/**
 * Cloudflare Turnstile in "interaction-only" + "execute" mode: invisible until Cloudflare is
 * unsure, and it only runs when the parent calls `execute()` (first focus on the form, or Send).
 * Handlers live in a ref so parent re-renders (every keystroke) never re-render the widget.
 */
export default function TurnstileWidget(props: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const handlersRef = useRef(props);
  handlersRef.current = props;
  const { resolvedTheme } = useTheme();
  const themeRef = useRef(resolvedTheme);
  themeRef.current = resolvedTheme;
  const { siteKey, action } = props;

  useEffect(() => {
    let cancelled = false;
    let widgetId: string | undefined;

    loadTurnstile()
      .then((api) => {
        const container = containerRef.current;
        if (cancelled || !container) return;
        const width = container.getBoundingClientRect().width;
        widgetId = api.render(container, {
          sitekey: siteKey,
          action,
          appearance: 'interaction-only',
          execution: 'execute',
          size: width > 0 && width < 300 ? 'compact' : 'normal',
          theme: themeRef.current,
          language: 'auto',
          'refresh-expired': 'manual',
          callback: (token: string) => handlersRef.current.onToken(token),
          'expired-callback': () => handlersRef.current.onExpire(),
          'error-callback': (code: unknown) => {
            handlersRef.current.onError(String(code));
          },
          'before-interactive-callback': () => handlersRef.current.onInteractiveChange(true),
          'after-interactive-callback': () => handlersRef.current.onInteractiveChange(false),
        });
        if (!widgetId) {
          handlersRef.current.onLoadFailed();
          return;
        }
        const id = widgetId;
        handlersRef.current.onReady({
          execute: () => api.execute(id),
          reset: () => api.reset(id),
        });
      })
      .catch(() => {
        if (!cancelled) handlersRef.current.onLoadFailed();
      });

    return () => {
      cancelled = true;
      handlersRef.current.onReady(null);
      if (widgetId && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          /* already removed */
        }
      }
    };
  }, [siteKey, action]);

  return <div ref={containerRef} className="flex justify-center" />;
}
