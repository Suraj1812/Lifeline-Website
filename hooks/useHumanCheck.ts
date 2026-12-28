import { useCallback, useMemo, useRef, useState } from 'react';
import { ApiError, formsApi } from '@/services/api';
import { clarity, isAnalyticsEnabled } from '@/services/analytics';
import type { TurnstileHandle } from '@/components/ui/TurnstileWidget';

const TURNSTILE_ACTION = 'website-lead';
const TOKEN_WAIT_MS = 10_000;
const VERIFY_TIMEOUT_MS = 12_000;
const POLL_MS = 250;
/** Our own server's "no": the only statuses that block a submission. */
const BLOCKING_STATUSES = new Set([400, 403, 429]);

export type HumanCheckResult = { ok: true } | { ok: false };

function statusOf(error: unknown): number | undefined {
  return error instanceof ApiError ? error.status : undefined;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error: unknown) => { clearTimeout(timer); reject(error); },
    );
  });
}

/**
 * Cloudflare Turnstile check for the public lead forms (/contact, /health, Care Partner page).
 *
 * The server (POST /api/forms/verify-human) decides. This hook only blocks on the server's own
 * 400/403/429; if our API is down or slow it lets the save go ahead, so a deploy elsewhere can
 * never stop real leads. Tokens are single-use: verify() always resets the widget afterwards.
 */
export function useHumanCheck() {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
  const isEnabled = siteKey.length > 0;

  const tokenRef = useRef<string | null>(null);
  const handleRef = useRef<TurnstileHandle | null>(null);
  const startedRef = useRef(false);
  const warmedRef = useRef(false);
  const loadFailedRef = useRef(false);
  const interactiveRef = useRef(false);
  const waitersRef = useRef<Array<(token: string | null) => void>>([]);

  const [isInteractive, setIsInteractive] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockedCount, setBlockedCount] = useState(0);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);

  const settleWaiters = useCallback((token: string | null) => {
    const waiters = waitersRef.current;
    waitersRef.current = [];
    waiters.forEach((resolve) => resolve(token));
  }, []);

  /** First focus on the form (or Send): wake the API once and run the check. Safe to call often. */
  const start = useCallback(() => {
    if (!isEnabled) return;
    if (!warmedRef.current) {
      warmedRef.current = true;
      formsApi.warmUp();
    }
    if (startedRef.current || tokenRef.current) return;
    startedRef.current = true;
    handleRef.current?.execute(); // not ready yet → onReady runs it
  }, [isEnabled]);

  const waitForToken = useCallback((timeoutMs: number) => new Promise<string | null>((resolve) => {
    if (tokenRef.current) { resolve(tokenRef.current); return; }
    if (loadFailedRef.current) { resolve(null); return; }
    let remaining = timeoutMs;
    let finished = false;
    const finish = (token: string | null) => {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      resolve(token);
    };
    const timer = setInterval(() => {
      if (interactiveRef.current) return; // paused while Cloudflare asks the visitor to tick the box
      remaining -= POLL_MS;
      if (remaining <= 0) finish(tokenRef.current);
    }, POLL_MS);
    waitersRef.current.push(finish);
  }), []);

  const resetWidget = useCallback(() => {
    tokenRef.current = null;
    startedRef.current = false;
    interactiveRef.current = false;
    setIsInteractive(false);
    handleRef.current?.reset();
  }, []);

  const verify = useCallback(async (): Promise<HumanCheckResult> => {
    if (!isEnabled) return { ok: true };
    setIsBlocked(false);
    start();
    const token = await waitForToken(TOKEN_WAIT_MS);
    const reason = token ? undefined : loadFailedRef.current ? 'script-failed' : 'no-token';

    let result: HumanCheckResult;
    try {
      await withTimeout(formsApi.verifyHuman(token, reason), VERIFY_TIMEOUT_MS);
      result = { ok: true };
    } catch (error: unknown) {
      const status = statusOf(error);
      if (status !== undefined && BLOCKING_STATUSES.has(status)) {
        result = { ok: false };
      } else {
        // Our API is down, slow, or does not have the route yet: never lose the lead over it.
        console.warn('[human-check] check unavailable, saving anyway:', status ?? 'network/timeout');
        result = { ok: true };
      }
    }

    resetWidget(); // tokens are single-use, so every attempt (pass or block) gets a fresh one
    if (!result.ok) {
      setIsBlocked(true);
      setBlockedCount((count) => count + 1);
      if (isAnalyticsEnabled()) clarity.event('human_check_blocked');
    }
    return result;
  }, [isEnabled, start, waitForToken, resetWidget]);

  const widgetProps = useMemo(() => ({
    siteKey,
    action: TURNSTILE_ACTION,
    onToken: (token: string) => {
      tokenRef.current = token;
      interactiveRef.current = false;
      setIsInteractive(false);
      settleWaiters(token);
    },
    onExpire: () => {
      tokenRef.current = null;
      startedRef.current = false;
      handleRef.current?.reset();
    },
    onError: (code: string) => {
      console.warn('[human-check] Turnstile error', code); // Turnstile retries on its own; the wait times out if not
    },
    onLoadFailed: () => {
      loadFailedRef.current = true;
      setHasLoadFailed(true);
      settleWaiters(null);
    },
    onInteractiveChange: (interactive: boolean) => {
      interactiveRef.current = interactive;
      setIsInteractive(interactive);
    },
    onReady: (handle: TurnstileHandle | null) => {
      handleRef.current = handle;
      if (!handle) {
        tokenRef.current = null;
        startedRef.current = false;
        return;
      }
      if (startedRef.current && !tokenRef.current) handle.execute();
    },
  }), [siteKey, settleWaiters]);

  return {
    isEnabled,
    start,
    verify,
    isInteractive,
    isBlocked,
    blockedCount,
    hasLoadFailed,
    widgetProps,
  };
}

export type HumanCheck = ReturnType<typeof useHumanCheck>;
