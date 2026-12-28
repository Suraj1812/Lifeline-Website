/**
 * DetoxRunnerCard — thank-you page wrapper around the Detox Runner game.
 *
 * Responsibilities:
 *  - Eagerly rendered card (start button, personal-best, edu-fact UI).
 *  - Lazy-imports the game canvas so users who don't tap Start pay no bundle cost.
 *  - Handles game-over → share / play-again UX.
 *  - Rotates a pool of short detox facts between rounds.
 *  - Respects prefers-reduced-motion: shows an explicit opt-in instead of auto-playing.
 *  - Double-tap Start guard.
 *  - Focus restore to the Play-again button when a run ends (keyboard a11y).
 *  - Disables Play-again for 600ms after game-over so users don't accidentally
 *    skip the fact they just earned.
 *  - Fires GA4: lp_game_started, lp_game_ended, lp_game_shared.
 */
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, RefreshCw, Share2, Sparkles } from 'lucide-react';
import type { GameEndPayload } from './DetoxRunnerGame';
import { LP_STORAGE_KEYS } from '../../constants/landingPages';
import {
  fireLpGameEnded,
  fireLpGameShared,
  fireLpGameStarted,
} from '../../services/analytics/adPixels';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const DetoxRunnerGame = React.lazy(() => import('./DetoxRunnerGame'));

interface DetoxRunnerCardProps {
  /** LP slug the user is currently on — used for share URL + analytics attribution. */
  slug: string;
  /** Heading / eyebrow copy — parent may override (e.g. "while your kit ships"). */
  headline?: string;
  subline?: string;
}

/** Rotating detox facts. Shown on game-over — builds authority + theme resonance. */
const DETOX_FACTS: string[] = [
  'Your liver filters ~1.5 litres of blood every minute.',
  'Most people carry 2-4 lbs of extra water weight from inflammation alone.',
  'Warm lemon water in the morning gently wakes up your digestive system.',
  'Your gut houses 70% of your immune system.',
  '7-10 hours of sleep supercharges your body’s overnight detox cycle.',
  'A 2-minute walk after a meal improves glucose response by up to 20%.',
  'Dark leafy greens are among the highest natural sources of glutathione cofactors.',
  'Chronic stress depletes magnesium — one of the key detox minerals.',
  'The gallbladder releases bile to help break down the toxins your liver processed.',
  'Most “detox” trends fail because they skip the post-detox plan.',
];

function readBest(): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(LP_STORAGE_KEYS.runnerBestScore);
    if (!raw) return 0;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function writeBest(meters: number): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LP_STORAGE_KEYS.runnerBestScore, String(meters));
  } catch {
    // storage disabled / quota — ignore
  }
}

function pickFact(exclude?: string): string {
  // Exclude last shown so consecutive rounds get different facts.
  const pool = exclude ? DETOX_FACTS.filter(f => f !== exclude) : DETOX_FACTS;
  return pool[Math.floor(Math.random() * pool.length)];
}

async function shareScore(shareUrl: string, shareText: string, slug: string): Promise<void> {
  const nav = navigator as Navigator & {
    share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
  };
  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title: 'Lifeline Detox Runner', text: shareText, url: shareUrl });
      fireLpGameShared(slug, 'native');
      return;
    } catch {
      // user cancelled — no fallback needed
      return;
    }
  }
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      fireLpGameShared(slug, 'clipboard');
      return;
    } catch {
      // fall through
    }
  }
  // Last-resort
  // eslint-disable-next-line no-alert
  prompt('Copy to share:', `${shareText} ${shareUrl}`);
  fireLpGameShared(slug, 'prompt');
}

export const DetoxRunnerCard: React.FC<DetoxRunnerCardProps> = ({
  slug,
  headline = 'Play while you wait',
  subline = 'A tiny game. Dodge the toxins. See how far you can go through your 7-day reset.',
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  type Phase = 'idle' | 'playing' | 'ended';
  const [phase, setPhase] = useState<Phase>('idle');
  const [personalBest, setPersonalBest] = useState<number>(0);
  const [lastResult, setLastResult] = useState<GameEndPayload | null>(null);
  const [fact, setFact] = useState<string>('');
  const [canRestart, setCanRestart] = useState<boolean>(true);
  // Increment to remount the game component cleanly between runs (kills any
  // residual refs from the prior instance).
  const [runKey, setRunKey] = useState<number>(0);

  // Double-start guard
  const isStartingRef = useRef<boolean>(false);

  const playAgainButtonRef = useRef<HTMLButtonElement | null>(null);

  // Load personal best on mount (client-only).
  useEffect(() => {
    setPersonalBest(readBest());
  }, []);

  const handleStart = useCallback(() => {
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    // Release lock in 250ms — enough to survive double-tap.
    window.setTimeout(() => {
      isStartingRef.current = false;
    }, 250);

    fireLpGameStarted(slug);
    setLastResult(null);
    setFact('');
    setPhase('playing');
    setRunKey(k => k + 1);
  }, [slug]);

  const handleGameEnd = useCallback(
    (payload: GameEndPayload) => {
      setLastResult(payload);
      setPhase('ended');
      setCanRestart(false);
      window.setTimeout(() => {
        setCanRestart(true);
        // Restore keyboard focus to the Play-again button for a11y.
        playAgainButtonRef.current?.focus({ preventScroll: true });
      }, 600);

      // Personal best + storage
      if (payload.isPersonalBest) {
        writeBest(payload.distanceMeters);
        setPersonalBest(payload.distanceMeters);
      }

      setFact(pickFact(fact));

      fireLpGameEnded(slug, payload);
    },
    // `fact` intentionally omitted — we use the stale value to exclude last-shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug]
  );

  const handleShare = useCallback(() => {
    if (!lastResult) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.atlifeline.org';
    const shareUrl = `${origin}/lp/${encodeURIComponent(slug)}`;
    const shareText = `I made it to Day ${lastResult.dayReached} (${lastResult.distanceMeters}m) on Lifeline’s Detox Runner. Beat me?`;
    void shareScore(shareUrl, shareText, slug);
  }, [lastResult, slug]);

  const bestLine = useMemo(() => {
    if (personalBest > 0) return `Your best: ${personalBest}m`;
    return 'Beat your own record';
  }, [personalBest]);

  return (
    <section className="bg-white px-4 py-12 dark:bg-dark-bg sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-brand-primary/10 bg-gradient-to-br from-brand-primaryLight/50 to-white p-6 shadow-sm dark:border-brand-primary/20 dark:from-dark-primaryLight dark:to-dark-card sm:p-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-primary">
              <Sparkles aria-hidden="true" className="inline h-3 w-3" /> Mini game
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-brand-text dark:text-dark-text sm:text-3xl">
              {headline}
            </h2>
            {subline && (
              <p className="mt-2 max-w-lg text-sm text-gray-600 dark:text-gray-400">{subline}</p>
            )}
          </div>
          <div className="text-right text-xs text-gray-500 dark:text-gray-400">
            <span className="rounded-full bg-white px-3 py-1 font-medium shadow-sm dark:bg-dark-card">
              {bestLine}
            </span>
          </div>
        </div>

        {/* Main game area */}
        <div className="mt-6">
          {phase === 'idle' && !prefersReducedMotion && (
            <div className="flex min-h-[220px] w-full items-center justify-center rounded-2xl border-2 border-dashed border-brand-primary/30 bg-white/60 p-6 text-center dark:border-brand-primary/40 dark:bg-dark-card/60 sm:min-h-[260px]">
              <div>
                <p className="font-serif text-xl font-semibold text-brand-text dark:text-dark-text sm:text-2xl">
                  Ready to run the 7-day gauntlet?
                </p>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  Tap or press Space to jump. Dodge coffee, soda, pizza, and stress.
                </p>
                <button
                  type="button"
                  onClick={handleStart}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-brand-primary px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-brand-primaryDark"
                >
                  <Play aria-hidden="true" className="h-4 w-4" fill="currentColor" />
                  Start the run
                </button>
              </div>
            </div>
          )}

          {phase === 'idle' && prefersReducedMotion && (
            <div className="flex min-h-[220px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-primary/30 bg-white/60 p-6 text-center dark:border-brand-primary/40 dark:bg-dark-card/60">
              <p className="font-serif text-xl font-semibold text-brand-text dark:text-dark-text">
                Reduced motion is on
              </p>
              <p className="mt-2 max-w-md text-sm text-gray-600 dark:text-gray-400">
                Your system prefers reduced motion — we paused the game by default. You can still play if you’d like.
              </p>
              <button
                type="button"
                onClick={handleStart}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-full border-2 border-brand-primary px-6 py-3 text-sm font-semibold text-brand-primary transition hover:bg-brand-primary hover:text-white"
              >
                <Play aria-hidden="true" className="h-4 w-4" fill="currentColor" />
                Play anyway
              </button>
            </div>
          )}

          {phase !== 'idle' && (
            <Suspense
              fallback={
                <div className="flex min-h-[220px] items-center justify-center rounded-2xl bg-white/60 dark:bg-dark-card/60">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-primary/30 border-t-brand-primary" />
                </div>
              }
            >
              <DetoxRunnerGame
                key={runKey}
                autoStart
                personalBest={personalBest}
                onGameEnd={handleGameEnd}
              />
            </Suspense>
          )}

          {/* Keyboard hint (visible during play) */}
          {phase === 'playing' && (
            <p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-400">
              Tap or press <kbd className="rounded bg-gray-200 px-1.5 py-0.5 font-mono text-[10px] dark:bg-gray-700">Space</kbd> to jump
            </p>
          )}

          {/* Game-over card */}
          {phase === 'ended' && lastResult && (
            <div className="mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100 dark:bg-dark-card dark:ring-gray-800">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-brand-primary">
                    {lastResult.isPersonalBest ? 'New personal best!' : 'Run complete'}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-semibold text-brand-text dark:text-dark-text">
                    Day {lastResult.dayReached} · {lastResult.distanceMeters}m
                  </h3>
                </div>
                <div className="text-right text-xs text-gray-500 dark:text-gray-400">
                  Best: {Math.max(personalBest, lastResult.distanceMeters)}m
                </div>
              </div>

              {fact && (
                <p className="mt-3 rounded-lg bg-brand-primaryLight/40 px-3 py-2 text-xs text-brand-text dark:bg-dark-primaryLight dark:text-dark-text">
                  <span className="font-semibold">Did you know?</span> {fact}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  ref={playAgainButtonRef}
                  type="button"
                  disabled={!canRestart}
                  onClick={handleStart}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-primaryDark disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw aria-hidden="true" className="h-4 w-4" />
                  Play again
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-brand-primary px-5 py-2.5 text-sm font-semibold text-brand-primary transition hover:bg-brand-primary hover:text-white"
                >
                  <Share2 aria-hidden="true" className="h-4 w-4" />
                  Share my run
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default DetoxRunnerCard;
