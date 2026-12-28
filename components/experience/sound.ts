import { useSyncExternalStore } from 'react';
import { isQuietPage } from '@/utils/quietPages';
import type { Ambience } from './ambience';

/** Paying and filling in forms: no music there. */
const FORM_PAGE = /^\/(checkout|unsubscribe|privacy\/|programs\/[^/]+\/enroll)/;

export function hasSound(pathname: string): boolean {
  return !FORM_PAGE.test(pathname) && !isQuietPage(pathname);
}

// The visitor's own choice, kept for the next visit. Off stays off: the music never starts by itself after that.
const CHOICE_KEY = 'lifeline-sound';

function isTurnedOff(): boolean {
  try { return localStorage.getItem(CHOICE_KEY) === 'off'; } catch { return false; }
}

function remember(choice: 'on' | 'off'): void {
  try { localStorage.setItem(CHOICE_KEY, choice); } catch { /* Private window: the choice lasts for this page only. */ }
}

// One player for the whole site: the button is in the top bar, in the phone menu and, while music plays, on the page.
let player: Ambience | null = null;
let isOn = false;
let holds = 0;
const listeners = new Set<() => void>();

async function getPlayer(): Promise<Ambience> {
  const { Ambience: Player } = await import('./ambience');
  player ??= new Player();
  return player;
}

/** Plays while the music is on, except in a background tab or while a video has the word. */
function follow(): void {
  if (isOn && holds === 0 && !document.hidden) void player?.start();
  else player?.stop();
}

function set(next: boolean): void {
  if (isOn === next) return;
  isOn = next;
  if (next) document.addEventListener('visibilitychange', follow);
  else document.removeEventListener('visibilitychange', follow);
  follow();
  listeners.forEach((listener) => listener());
}

export function stopSound(): void {
  set(false);
}

/** The music button. What the visitor picks here is remembered. */
export async function toggleSound(): Promise<void> {
  if (isOn) {
    remember('off');
    stopSound();
    return;
  }
  remember('on');
  try {
    await (await getPlayer()).allow();
    set(true);
  } catch (error: unknown) {
    console.error('The music could not start:', error);
  }
}

const soundButtons = new WeakSet<EventTarget>();
/** For the music button's ref: a press on it is its own business, not the first press that starts the music. */
export const markSoundButton = (button: HTMLButtonElement | null) => { if (button) soundButtons.add(button); };

const PRESSES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;

/**
 * Starts the music without the button. Where the browser allows sound at once, it starts at once; everywhere else
 * browsers hold every sound back until the visitor's first click, tap or key, so it starts with that one.
 * Returns the function that stops waiting for it.
 */
export function startSoundByItself(): () => void {
  if (isOn || isTurnedOff()) return () => undefined;
  let isWaiting = true;
  const stopWaiting = () => {
    isWaiting = false;
    PRESSES.forEach((press) => window.removeEventListener(press, tryNow, true));
  };
  async function tryNow(event?: Event): Promise<void> {
    if (event?.composedPath().some((target) => soundButtons.has(target))) return;
    try {
      const ready = player ?? await getPlayer();
      const isAllowed = await ready.isAllowed();
      if (!isWaiting || !isAllowed) return;
      stopWaiting();
      // The button may have been pressed while the browser was asked.
      if (isTurnedOff()) ready.stop();
      else set(true);
    } catch (error: unknown) {
      stopWaiting();
      console.error('The music could not start:', error);
    }
  }
  PRESSES.forEach((press) => window.addEventListener(press, tryNow, { capture: true, passive: true }));
  void tryNow();
  return stopWaiting;
}

/** Holds the music back until the returned function is called. */
export function holdSound(): () => void {
  holds += 1;
  follow();
  let isHeld = true;
  return () => {
    if (!isHeld) return;
    isHeld = false;
    holds -= 1;
    follow();
  };
}

const VIDEO_SITE = /youtube|vimeo/;

/** The music makes way for every video on the page, and comes back when the video has ended or is gone. */
export function makeWayForVideos(): () => void {
  const playing = new Map<Element, () => void>();
  let timer = 0;
  // What plays inside another site's frame cannot be seen from here: it counts as playing for as long as it is there.
  const isHeard = (element: Element) => element.isConnected
    && (!(element instanceof HTMLMediaElement) || (!element.paused && !element.ended && !element.muted && element.volume > 0));
  const check = () => {
    playing.forEach((release, element) => {
      if (isHeard(element)) return;
      release();
      playing.delete(element);
    });
    if (playing.size > 0) return;
    window.clearInterval(timer);
    timer = 0;
  };
  const listenTo = (element: Element) => {
    if (playing.has(element) || !isHeard(element)) return;
    playing.set(element, holdSound());
    timer ||= window.setInterval(check, 500);
  };
  const onMedia = ({ target }: Event) => { if (target instanceof HTMLMediaElement) listenTo(target); };
  const onLeavingWindow = () => {
    const frame = document.activeElement;
    if (frame instanceof HTMLIFrameElement && VIDEO_SITE.test(frame.src)) listenTo(frame);
  };
  document.addEventListener('play', onMedia, true);
  document.addEventListener('volumechange', onMedia, true);
  window.addEventListener('blur', onLeavingWindow);
  return () => {
    document.removeEventListener('play', onMedia, true);
    document.removeEventListener('volumechange', onMedia, true);
    window.removeEventListener('blur', onLeavingWindow);
    window.clearInterval(timer);
    playing.forEach((release) => release());
  };
}

export function useIsSoundOn(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => isOn,
    () => false,
  );
}
