import { createContext, useContext, useLayoutEffect, useState } from 'react';

/** False while the loading screen covers this page (components/experience/PageGate.tsx). Pages without one are always open. */
export const PageOpenContext = createContext(true);

/**
 * True once the loading screen is gone, so entrance animations start in front of the visitor and not behind it.
 * Stays true for a part that was already on screen when the visitor moves to another page.
 */
export function usePageOpen(): boolean {
  const isOpen = useContext(PageOpenContext);
  const [hasOpened, setHasOpened] = useState(isOpen);
  if (isOpen && !hasOpened) setHasOpened(true);
  return isOpen || hasOpened;
}

let waitingParts = 0;

/** Keeps the loading screen up while this part of the page still waits for its data. */
export function useHoldPage(isWaiting: boolean): void {
  useLayoutEffect(() => {
    if (!isWaiting) return;
    waitingParts += 1;
    return () => { waitingParts -= 1; };
  }, [isWaiting]);
}

export const isPageHeld = () => waitingParts > 0;
