// Meta Pixel for retargeting: loads Meta's script on public pages and sends PageView, ViewContent
// (workshop and program pages) and CompleteRegistration (workshop sign-up).
//
// Every rule about WHERE and FOR WHOM lives in metaPixelGate.ts. This file only makes sure Meta can
// never send on its own:
//   - Meta's script reads the page address when it works through its queue, not when we call it, so
//     nothing is put in Meta's queue but `set`, `init` and `consent`. Our own list holds the events
//     until Meta's config has loaded, and each is checked again against the live address before it
//     goes out.
//   - Meta's automatic events are off (`autoConfig`), it does not send a PageView on in-site clicks
//     (`disablePushState`), and a back/forward restore is checked by our own `pageshow` listener first.
//   - If Meta's config switches on any feature beyond the ones it uses today (form reading, page
//     content), the pixel is switched off for the page.
//   - A revoke holds Meta's queue; nothing here ever calls `grant`, which would release it.
// Nothing here may throw into the page.
//
// Relative imports on purpose: node tests load this file (utils/__tests__/metaPixelLoader.test.ts).
import { metaContentFor, metaPixelDecision, type MetaDecision, type MetaViewer } from './metaPixelGate';
import { AD_OPTOUT_EVENT, readStoredDecision } from '../../contexts/ConsentContext';
import { CONSENT_COOKIE_NAME } from '../../constants/landingPages';
import { workshopRegistrationEventId } from '../../functions/src/shared/metaEventId';
import { programContentId, programPurchaseEventId, programPurchaseValue } from '../../functions/src/shared/metaPurchase';

/**
 * The features this pixel's config opts into today (read 15 Oct 2026 with fbevents 2.9.419, the same on
 * iPhone and Android in-app browsers, desktop, and the stable and canary releases). Any other one
 * switches the pixel off. Four of them were read in Meta's code before they were allowed:
 *   WebsitePerformance        adds the page load time in ms (`plt`); reads nothing on the page.
 *   BotBlocking               stops events from browsers that look like bots.
 *   BrowserPropertiesPlatform in the Facebook and Instagram apps, asks the app itself for its browser
 *                             properties, to match the visit; reads nothing on the page.
 *   URLParamSchematization    would send address tags in a structured form, but returns nothing while
 *                             `disableAutoConfig` is on — which unexpectedFeature() requires.
 */
export const META_KNOWN_FEATURES: ReadonlySet<string> = new Set([
  'IWLBootstrapper', 'FirstPartyCookies', 'ProhibitedSources', 'UnwantedData', 'IABPCMAEBridge',
  'BrowserProperties', 'EventValidation', 'ProtectedDataMode', 'CCRuleEvaluator', 'ClientHint',
  'LastExternalReferrer', 'CookieDeprecationLabel', 'UnwantedParams', 'StandardParamChecks', 'Gating',
  'WebsitePerformance', 'BotBlocking', 'BrowserPropertiesPlatform', 'URLParamSchematization',
  // Meta's own server connection ("Conversions API · Web-only · Business connected", on since 23 Sep 2026).
  'OpenBridge',
  // Blinded email lookup on button clicks; Meta switched it on itself, reviewed and kept on (20 Dec 2026).
  'PrivacyPreservingDataLookup',
]);

const SCRIPT_URL = 'https://connect.facebook.net/en_US/fbevents.js';
const EVENT_LIFETIME_MS = 15_000;
const READY_POLL_MS = 200;
const READY_GIVE_UP_MS = 60_000;
const INJECT_CAP_MS = 3_000;
const LCP_QUIET_MS = 500;
const H1_DELAY_MS = 800;
const QUERY_RECHECK_MS = 1_000;
const META_COOKIES = ['_fbp', '_fbc', '_fbleid'];
const META_STORAGE_KEYS = ['lastExternalReferrer', 'lastExternalReferrerTime', 'multiFbc'];

export type MetaEventName = 'PageView' | 'ViewContent' | 'CompleteRegistration' | 'InitiateCheckout' | 'Purchase';

/** The parts of Meta's script this file reads. All optional: Meta can change them at any time. */
export interface FbqInstance {
  configsLoaded?: Record<string, boolean>;
  locks?: { isLocked?: () => boolean };
  VALID_FEATURES?: Record<string, unknown>;
  optIns?: { isOptedIn?: (pixelId: string, feature: string) => boolean; isOptedOut?: (pixelId: string, feature: string) => boolean };
  pluginConfig?: { get?: (pixelId: string, name: string) => unknown };
  disableAutoConfig?: boolean;
}

export interface FbqFunction {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: FbqFunction;
  loaded: boolean;
  version: string;
  disablePushState?: boolean;
  allowDuplicatePageViews?: boolean;
  instance?: FbqInstance;
}

interface MetaWindow {
  location: { pathname: string; search: string; hash: string; hostname: string };
  navigator: { userAgent: string; webdriver?: boolean; globalPrivacyControl?: boolean };
  fbq?: FbqFunction;
  _fbq?: FbqFunction;
  localStorage?: { removeItem: (key: string) => void };
  addEventListener: (type: string, listener: (event: Event) => void, options?: boolean | AddEventListenerOptions) => void;
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  PerformanceObserver?: typeof PerformanceObserver;
  crypto?: { randomUUID?: () => string };
}

interface MetaDocument {
  referrer: string;
  cookie: string;
  head: { appendChild: (node: HTMLScriptElement) => unknown };
  createElement: (tag: 'script') => HTMLScriptElement;
  querySelector: (selector: string) => Element | null;
}

export interface MetaPixelDeps {
  win: MetaWindow;
  doc: MetaDocument;
  pixelId: string;
  anyHost: boolean;
  readChoice: () => string;
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
  log: (message: string) => void;
}

export interface MetaPixelController {
  /** Once, when the app mounts: opt-out listeners, and clean-up of old Meta cookies after a "no". */
  mount: () => void;
  setViewer: (viewer: MetaViewer) => void;
  /** Call on every pathname change. */
  onRoute: () => void;
  /** Sends a non-page event if the pixel is already running here. Never starts it. `eventID` lets Meta
   *  merge it with the same event sent from our server (Conversions API). */
  track: (name: MetaEventName, params?: Record<string, unknown>, options?: { eventID?: string }) => void;
  revoke: (mode: 'no' | 'block') => void;
  /** For tests and diagnostics only. */
  state: () => { started: boolean; blocked: boolean; ready: boolean; queued: number };
}

interface QueuedEvent {
  name: MetaEventName;
  params: Record<string, unknown> | undefined;
  pathname: string;
  at: number;
  /** Set by the caller when the server sends the same event (Conversions API), so Meta merges them. */
  eventID?: string;
}

type Readiness = 'ready' | 'not-yet' | 'broken';

export function createMetaPixel(deps: MetaPixelDeps): MetaPixelController {
  const { win, doc, pixelId } = deps;
  let viewer: MetaViewer = 'pending';
  let mounted = false;
  let started = false;
  let injectScheduled = false;
  let blocked = false;
  let ready = false;
  let gaveUp = false;
  let startedAt = 0;
  let lastPageViewPath: string | null = null;
  let pollHandle: unknown = null;
  let recheckHandle: unknown = null;
  let recheckedPath: string | null = null;
  let cleanAgainAfterConfig = false;
  const pendingInjectTimers: unknown[] = [];
  let queue: QueuedEvent[] = [];

  const safely = (what: string, fn: () => void) => {
    try {
      fn();
    } catch (error: unknown) {
      deps.log(`meta pixel: ${what} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const decide = (): MetaDecision => metaPixelDecision({
    pathname: win.location.pathname,
    search: win.location.search,
    hash: win.location.hash,
    referrer: doc.referrer,
    hostname: win.location.hostname,
    storedChoice: deps.readChoice(),
    gpc: win.navigator.globalPrivacyControl === true,
    viewer,
    userAgent: win.navigator.userAgent,
    webdriver: win.navigator.webdriver === true,
    anyHost: deps.anyHost,
  });

  const clearTimers = () => {
    if (pollHandle !== null) deps.clearTimeout(pollHandle);
    if (recheckHandle !== null) deps.clearTimeout(recheckHandle);
    for (const handle of pendingInjectTimers) deps.clearTimeout(handle);
    pendingInjectTimers.length = 0;
    pollHandle = null;
    recheckHandle = null;
  };

  const deleteMetaCookies = () => {
    const host = win.location.hostname.toLowerCase();
    const siteDomain = host === 'atlifeline.org' || host.endsWith('.atlifeline.org') ? '.atlifeline.org' : null;
    for (const name of META_COOKIES) {
      safely('cookie delete', () => {
        doc.cookie = `${name}=; Max-Age=0; path=/`;
        if (siteDomain) doc.cookie = `${name}=; Max-Age=0; path=/; domain=${siteDomain}`;
      });
    }
    for (const key of META_STORAGE_KEYS) safely('storage delete', () => win.localStorage?.removeItem(key));
  };

  /** Meta's cookie plugins write when its config loads, whatever the consent hold says: clean up after it. */
  const cleanUpAfterConfig = (since: number) => {
    const loaded = win.fbq?.instance?.configsLoaded?.[pixelId] === true;
    if (loaded || deps.now() - since > EVENT_LIFETIME_MS) {
      deleteMetaCookies();
      if (!loaded) deps.setTimeout(() => safely('late clean-up', deleteMetaCookies), READY_GIVE_UP_MS);
      return;
    }
    deps.setTimeout(() => safely('clean-up', () => cleanUpAfterConfig(since)), READY_POLL_MS);
  };

  const revoke = (mode: 'no' | 'block') => {
    safely('revoke', () => {
      if (mode === 'no') {
        deleteMetaCookies();
        if (started && !ready && !cleanAgainAfterConfig) {
          cleanAgainAfterConfig = true;
          cleanUpAfterConfig(deps.now());
        }
      }
      if (blocked) return;
      blocked = true;
      queue = [];
      clearTimers();
      if (started && win.fbq) win.fbq('consent', 'revoke');
    });
  };

  const readiness = (): Readiness => {
    const instance = win.fbq?.instance;
    if (!instance) return 'not-yet';
    const locks = instance.locks;
    if (!locks || typeof locks.isLocked !== 'function' || typeof instance.configsLoaded !== 'object' || instance.configsLoaded === null) {
      return 'broken';
    }
    if (instance.configsLoaded[pixelId] !== true) return 'not-yet';
    return locks.isLocked() ? 'not-yet' : 'ready';
  };

  /** The name of a Meta feature this pixel should not have, or null when the config is as expected. */
  const unexpectedFeature = (): string | null => {
    const instance = win.fbq?.instance;
    if (!instance) return 'instance';
    const optIns = instance.optIns;
    if (!optIns || typeof optIns.isOptedIn !== 'function' || typeof optIns.isOptedOut !== 'function') return 'optIns';
    if (!instance.VALID_FEATURES || typeof instance.VALID_FEATURES !== 'object') return 'VALID_FEATURES';
    for (const feature of Object.keys(instance.VALID_FEATURES)) {
      if (!META_KNOWN_FEATURES.has(feature) && optIns.isOptedIn(pixelId, feature)) return feature;
    }
    if (typeof instance.pluginConfig?.get === 'function' && instance.pluginConfig.get(pixelId, 'automaticMatching') != null) {
      return 'automaticMatching';
    }
    if (instance.disableAutoConfig !== true) return 'disableAutoConfig';
    if (optIns.isOptedOut(pixelId, 'InferredEvents') !== true) return 'InferredEvents';
    return null;
  };

  const send = (event: QueuedEvent) => {
    const fbq = win.fbq;
    if (!fbq) return;
    const eventID = event.eventID
      || (win.crypto?.randomUUID ? win.crypto.randomUUID() : `${deps.now()}-${Math.random().toString(36).slice(2)}`);
    if (event.params) fbq('track', event.name, event.params, { eventID });
    else fbq('track', event.name, {}, { eventID });
  };

  const drainUnsafe = () => {
    if (blocked || !ready) return;
    if (readiness() !== 'ready') {
      // Meta holds its queue again (a plugin download): try again shortly.
      if (pollHandle === null) pollHandle = deps.setTimeout(poll, READY_POLL_MS);
      return;
    }
    const now = deps.now();
    const items = queue;
    queue = [];
    for (const item of items) {
      if (blocked) return;
      if (now - item.at > EVENT_LIFETIME_MS) continue;
      if (win.location.pathname !== item.pathname) continue;
      const decision = decide();
      if (decision.action === 'no') { revoke('no'); return; }
      if (decision.action === 'block') { revoke('block'); return; }
      if (decision.action !== 'send') continue;
      // Readiness and the gate are checked in the same tick as the call, so the address Meta reads is the one checked.
      if (readiness() !== 'ready') {
        queue.push(item);
        if (pollHandle === null) pollHandle = deps.setTimeout(poll, READY_POLL_MS);
        continue;
      }
      send(item);
    }
  };

  const pollUnsafe = () => {
    pollHandle = null;
    if (blocked) return;
    const state = readiness();
    if (state === 'broken') {
      deps.log('meta pixel: Meta script internals changed; pixel stopped');
      revoke('block');
      return;
    }
    if (state === 'ready') {
      if (!ready) {
        // Ready only once the feature check has passed; a throw inside it stops the pixel (see poll).
        const feature = unexpectedFeature();
        if (feature) {
          deps.log(`meta pixel: Meta switched on "${feature}" for this pixel; pixel stopped`);
          revoke('block');
          return;
        }
        ready = true;
      }
      drain();
      return;
    }
    if (deps.now() - startedAt > READY_GIVE_UP_MS) {
      gaveUp = true;
      queue = [];
      return;
    }
    pollHandle = deps.setTimeout(poll, READY_POLL_MS);
  };

  /** Meta's script is outside our control: a throw while talking to it stops the pixel (fail closed). */
  const failClosed = (what: string, fn: () => void) => {
    try {
      fn();
    } catch (error: unknown) {
      deps.log(`meta pixel: ${what} failed (${error instanceof Error ? error.message : String(error)}); pixel stopped`);
      revoke('block');
    }
  };
  function poll() {
    failClosed('poll', pollUnsafe);
  }
  function drain() {
    failClosed('send', drainUnsafe);
  }

  const ensurePolling = () => {
    if (blocked || !started || pollHandle !== null) return;
    if (gaveUp) {
      // A late config: check once more when a new event arrives.
      failClosed('poll', () => { if (readiness() === 'ready') pollUnsafe(); });
      return;
    }
    pollHandle = deps.setTimeout(poll, 0);
  };

  const createStub = (): FbqFunction => {
    const queued: unknown[] = [];
    // Meta's own snippet: calls go to `callMethod` (with `this` = fbq) once the script runs, else to the queue.
    const fbq = function (...args: unknown[]): void {
      if (typeof stub.callMethod === 'function') stub.callMethod.apply(stub, args);
      else stub.queue.push(args);
    };
    // Meta's script is untyped; the stub is the documented shape it expects.
    const stub = Object.assign(fbq, { queue: queued, loaded: true, version: '2.0' }) as FbqFunction;
    stub.push = stub;
    stub.disablePushState = true;
    stub.allowDuplicatePageViews = true;
    return stub;
  };

  const inject = () => {
    if (started || blocked) return;
    injectScheduled = false;
    for (const handle of pendingInjectTimers) deps.clearTimeout(handle);
    pendingInjectTimers.length = 0;
    // Checked again on the live address: it may have changed since the start was scheduled.
    if (decide().action !== 'send') return;
    if (win.fbq) {
      deps.log('meta pixel: another Meta Pixel is already on the page; not starting a second one');
      blocked = true;
      return;
    }
    started = true;
    startedAt = deps.now();
    const stub = createStub();
    win.fbq = stub;
    if (!win._fbq) win._fbq = stub;
    win.addEventListener('pageshow', onPageShow, { capture: true });
    stub('set', 'autoConfig', false);
    stub('set', 'autoConfig', false, String(pixelId));
    stub('init', String(pixelId));
    const script = doc.createElement('script');
    script.async = true;
    script.src = SCRIPT_URL;
    script.onload = () => safely('script load', ensurePolling);
    script.onerror = () => safely('script error', () => {
      // An ad blocker or a dead network: stop quietly.
      gaveUp = true;
      queue = [];
      clearTimers();
    });
    doc.head.appendChild(script);
  };

  const injectWhenIdle = () => {
    const idle = win.requestIdleCallback;
    if (typeof idle === 'function') idle(() => safely('inject', inject), { timeout: 500 });
    else pendingInjectTimers.push(deps.setTimeout(() => safely('inject', inject), 0));
  };

  /** Starts Meta's download after the page's own main content, so it does not slow the first paint. */
  const scheduleStart = () => {
    if (started || injectScheduled || blocked) return;
    injectScheduled = true;
    let fired = false;
    const go = () => {
      if (fired) return;
      fired = true;
      injectWhenIdle();
    };
    pendingInjectTimers.push(deps.setTimeout(go, INJECT_CAP_MS));
    for (const type of ['pointerdown', 'keydown', 'scroll']) {
      win.addEventListener(type, go, { once: true, passive: true, capture: true });
    }
    const Observer = win.PerformanceObserver;
    const lcpSupported = typeof Observer === 'function'
      && Array.isArray(Observer.supportedEntryTypes) && Observer.supportedEntryTypes.includes('largest-contentful-paint');
    if (lcpSupported) {
      let quiet: unknown = null;
      safely('lcp observer', () => {
        const observer = new Observer(() => {
          if (quiet !== null) deps.clearTimeout(quiet);
          quiet = deps.setTimeout(() => { observer.disconnect(); go(); }, LCP_QUIET_MS);
          pendingInjectTimers.push(quiet);
        });
        observer.observe({ type: 'largest-contentful-paint', buffered: true });
      });
    } else {
      const waitForHeading = () => {
        if (fired) return;
        if (doc.querySelector('main h1, h1')) pendingInjectTimers.push(deps.setTimeout(go, H1_DELAY_MS));
        else pendingInjectTimers.push(deps.setTimeout(waitForHeading, 100));
      };
      waitForHeading();
    }
  };

  const enqueue = (name: MetaEventName, params?: Record<string, unknown>, eventID?: string) => {
    queue.push({ name, params, pathname: win.location.pathname, at: deps.now(), ...(eventID ? { eventID } : {}) });
    if (ready) drain();
    else ensurePolling();
  };

  function onPageShow(event: Event) {
    safely('pageshow', () => {
      if (!('persisted' in event) || event.persisted !== true) return;
      const decision = decide();
      // Meta sends its own PageView on a restore; only a page that may send now is allowed to keep it.
      if (decision.action === 'no') revoke('no');
      else if (decision.action !== 'send') revoke('block');
    });
  }

  const onRoute = () => {
    safely('route', () => {
      if (blocked) return;
      const decision = decide();
      switch (decision.action) {
        case 'no':
          revoke('no');
          return;
        case 'block':
          revoke('block');
          return;
        case 'send': {
          const pathname = win.location.pathname;
          if (pathname === lastPageViewPath) return;
          lastPageViewPath = pathname;
          scheduleStart();
          enqueue('PageView');
          const content = metaContentFor(pathname);
          if (content) enqueue('ViewContent', { content_type: content.content_type, content_ids: content.content_ids });
          return;
        }
        case 'skip':
          // The journey code removes the email-link tag (llt) right after load; look once more, once per page.
          if (recheckHandle === null && recheckedPath !== win.location.pathname) {
            const pathname = win.location.pathname;
            recheckedPath = pathname;
            recheckHandle = deps.setTimeout(() => {
              recheckHandle = null;
              if (win.location.pathname === pathname) onRoute();
            }, QUERY_RECHECK_MS);
          }
          return;
        default:
          return;
      }
    });
  };

  return {
    mount: () => safely('mount', () => {
      if (mounted) return;
      mounted = true;
      win.addEventListener(AD_OPTOUT_EVENT, () => revoke('no'));
      win.addEventListener('storage', (event: Event) => {
        if (!('key' in event) || event.key !== CONSENT_COOKIE_NAME) return;
        const value = 'newValue' in event ? event.newValue : null;
        if (value === 'essential-only' || value === 'do-not-sell') revoke('no');
      });
      const choice = deps.readChoice();
      if (win.navigator.globalPrivacyControl === true || choice === 'essential-only' || choice === 'do-not-sell') {
        deleteMetaCookies();
      }
    }),
    setViewer: (next) => {
      if (next === viewer) return;
      viewer = next;
      if (next === 'signed-in') revoke('block');
      else onRoute();
    },
    onRoute,
    track: (name, params, options) => safely('track', () => {
      if (blocked || (!started && !injectScheduled)) return;
      enqueue(name, params, options?.eventID);
    }),
    revoke,
    state: () => ({ started, blocked, ready, queued: queue.length }),
  };
}

const ANY_HOST = typeof __META_PIXEL_ANY_HOST__ !== 'undefined' && __META_PIXEL_ANY_HOST__;
if (ANY_HOST) console.warn('lifeline-meta-pixel-any-host: test build, the pixel may run on any host');

const noop: MetaPixelController = {
  mount: () => {},
  setViewer: () => {},
  onRoute: () => {},
  track: () => {},
  revoke: () => {},
  state: () => ({ started: false, blocked: true, ready: false, queued: 0 }),
};

/**
 * The live site loads Meta's standard pixel code from index.html (init + PageView; Meta itself sends a
 * PageView on every in-site page change). This controller only adds ViewContent on workshop and
 * program pages and CompleteRegistration, through that same `fbq`, and stops it after an opt-out.
 * Without the index.html pixel (test site, local, a stored "no") there is no `fbq` and nothing happens.
 */
function createPagePixelBridge(): MetaPixelController {
  let lastContentPath: string | null = null;
  let stopped = false;
  const call = (...args: unknown[]) => {
    try {
      if (!stopped && typeof window.fbq === 'function') window.fbq(...args);
    } catch (error: unknown) {
      console.error('meta pixel: call failed', error);
    }
  };
  return {
    mount: () => {
      window.addEventListener(AD_OPTOUT_EVENT, () => { call('consent', 'revoke'); stopped = true; });
    },
    setViewer: () => {},
    onRoute: () => {
      const pathname = window.location.pathname;
      if (pathname === lastContentPath) return;
      const content = metaContentFor(pathname);
      if (!content) { lastContentPath = null; return; }
      lastContentPath = pathname;
      call('track', 'ViewContent', { content_type: content.content_type, content_ids: content.content_ids });
    },
    track: (name, params, options) => {
      if (options?.eventID) call('track', name, params ?? {}, { eventID: options.eventID });
      else call('track', name, params ?? {});
    },
    revoke: () => { call('consent', 'revoke'); stopped = true; },
    state: () => ({ started: typeof window.fbq === 'function', blocked: stopped, ready: true, queued: 0 }),
  };
}

function createBrowserMetaPixel(): MetaPixelController {
  if (typeof window === 'undefined' || typeof document === 'undefined') return noop;
  return createPagePixelBridge();
}

/** The page's one pixel bridge (see createPagePixelBridge). */
export const metaPixel: MetaPixelController = createBrowserMetaPixel();

/**
 * CompleteRegistration after a successful workshop registration. Never throws. With `registrationId` the
 * event carries the shared event id, which the server (metaCapiWorkshopRegistration) sends too, so Meta
 * counts the registration once.
 */
export function trackWorkshopRegistration(workshop: { id: string; title?: string }, registrationId?: string): void {
  try {
    const params: Record<string, unknown> = { content_type: 'product', content_ids: [`workshop:${workshop.id}`] };
    const title = (workshop.title || '').trim();
    if (title) params.content_name = title;
    metaPixel.track('CompleteRegistration', params, registrationId ? { eventID: workshopRegistrationEventId(workshop.id, registrationId) } : undefined);
  } catch (error: unknown) {
    console.error('meta pixel: registration event failed', error);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Program checkout events (InitiateCheckout, Purchase). Never for staff, never for a visitor who said no.

/** Who is signed in. 'unknown' until AuthContext has finished loading (set by MetaPixelTracker). */
export type MetaViewerRole = 'unknown' | 'staff' | 'customer';
const ROLE_WAIT_MS = 10_000;
let viewerRole: MetaViewerRole = 'unknown';
let roleWaiters: Array<() => void> = [];

/** Called by components/analytics/MetaPixelTracker.tsx whenever the sign-in state changes. */
export function setMetaViewerRole(role: MetaViewerRole): void {
  viewerRole = role;
  if (role === 'unknown') return;
  const waiters = roleWaiters;
  roleWaiters = [];
  for (const run of waiters) {
    try { run(); } catch (error: unknown) { console.error('meta pixel: queued event failed', error); }
  }
}

/** A "no" from the visitor: a stored Do Not Sell / Essential only choice, or Global Privacy Control. */
function visitorSaidNo(): boolean {
  try {
    const choice = readStoredDecision();
    if (choice === 'do-not-sell' || choice === 'essential-only') return true;
  } catch { /* storage blocked: decide on GPC alone */ }
  try {
    return (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  } catch {
    return false;
  }
}

/** Sends once the visitor is known not to be staff; drops the event if that is not known within 10 s. */
function sendForCustomer(send: () => void): void {
  if (visitorSaidNo()) return;
  if (viewerRole === 'customer') { send(); return; }
  if (viewerRole === 'staff') return;
  let done = false;
  const waiter = () => { if (!done && viewerRole === 'customer' && !visitorSaidNo()) { done = true; send(); } };
  roleWaiters.push(waiter);
  setTimeout(() => {
    done = true;
    roleWaiters = roleWaiters.filter((w) => w !== waiter);
  }, ROLE_WAIT_MS);
}

/** InitiateCheckout when a program's sign-up page opens. `priceInCents` is US cents when known. */
export function trackProgramCheckoutStart(programSlug: string, priceInCents?: number): void {
  try {
    const contentId = programContentId(programSlug);
    if (!contentId) return;
    const params: Record<string, unknown> = { content_type: 'product', content_ids: [contentId] };
    const amount = typeof priceInCents === 'number' ? programPurchaseValue(priceInCents, 'usd') : null;
    if (amount) { params.value = amount.value; params.currency = amount.currency; }
    sendForCustomer(() => metaPixel.track('InitiateCheckout', params));
  } catch (error: unknown) {
    console.error('meta pixel: checkout start event failed', error);
  }
}

/**
 * Purchase from the success page. The event id is the Stripe session id, the same one the server sends
 * (functions/src/meta/programPurchaseCapi.ts), so Meta counts one sale. Returns false when the values are unusable.
 */
export function trackProgramPurchase(sale: { stripeSessionId: string; programSlug: string; amountMinor: number; currency: string }): boolean {
  try {
    const eventID = programPurchaseEventId(sale.stripeSessionId);
    const contentId = programContentId(sale.programSlug);
    const amount = programPurchaseValue(sale.amountMinor, sale.currency);
    if (!eventID || !contentId || !amount) return false;
    sendForCustomer(() => metaPixel.track('Purchase', {
      content_type: 'product', content_ids: [contentId], value: amount.value, currency: amount.currency,
    }, { eventID }));
    return true;
  } catch (error: unknown) {
    console.error('meta pixel: purchase event failed', error);
    return false;
  }
}
