import React, { createContext, useContext, useEffect, useState } from 'react';
import { useSiteSettings } from '@/contexts/SiteContentContext';
import { useSiteWideStoriesEnabled } from '@/hooks/useSiteStories';

// How long a whole page waits for the site settings before it is drawn without them. A program
// page asks for its program and for the settings at the same moment, and they arrive together,
// so this wait starts when the program is here and is almost always over at once.
const SETTINGS_WAIT_MS = 1200;

/**
 * The wait for a block that is far down a page and holds its place with placeholders (the
 * story cards of the Programs page and of the health pages). Such a block is on the page from
 * the page's first moment, well before the settings can be here: on a first visit they take
 * two seconds or more. Nobody sees the placeholders that long, so the block can wait.
 */
export const BELOW_THE_FOLD_WAIT_MS = 10000;

// The answer for the part of a page inside a gate. Null outside a gate.
const StoriesSwitchContext = createContext<boolean | null>(null);

interface StoriesSwitchGateProps {
  /** Drawn while the site settings are on their way. */
  fallback: React.ReactNode;
  /** The longest wait for the settings, in milliseconds. Not given: the short wait of a whole page. */
  waitMs?: number;
  children: React.ReactNode;
}

/**
 * The switch for the site-wide stories comes with the site settings, and those arrive a moment
 * after a page starts (a program page asks for its program and for the settings at the same
 * time). A page that drew itself first and read the switch later would push a tall stories
 * block in under the visitor, or swap one set of cards for another.
 *
 * The gate draws its children when the settings are here and tells them, once, whether the
 * stories are on. The answer stays the same for as long as the gate stays on the page.
 * Settings that take longer than a moment are not waited for: the children are drawn with the
 * stories off.
 *
 * The gate reads the site content, which changes many times while a page loads. Its children
 * are not drawn again for that: only when the page itself hands in new ones.
 */
export default function StoriesSwitchGate({ fallback, waitMs = SETTINGS_WAIT_MS, children }: StoriesSwitchGateProps) {
  const { loading: areSettingsLoading } = useSiteSettings();
  const isSwitchOn = useSiteWideStoriesEnabled();
  const [isWaitOver, setIsWaitOver] = useState(false);
  const [answer, setAnswer] = useState<boolean | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsWaitOver(true), waitMs);
    return () => window.clearTimeout(timer);
  }, [waitMs]);

  // Taken once, on the first render after the settings came (or the wait ran out).
  if (answer === null && (!areSettingsLoading || isWaitOver)) setAnswer(isSwitchOn);

  if (answer === null) return <>{fallback}</>;
  return <StoriesSwitchContext.Provider value={answer}>{children}</StoriesSwitchContext.Provider>;
}

/** Whether the site-wide stories are on for this page view. False outside a gate. */
export function useStoriesSwitch(): boolean {
  return useContext(StoriesSwitchContext) === true;
}
