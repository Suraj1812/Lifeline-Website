/**
 * LandingVideoTestimonials — grid of real video testimonials for the LP.
 *
 * Performance:
 *  - Each <video> has preload="metadata" (downloads ~50-200 KB header only
 *    per video, enabling near-instant play-start; full video downloads on click).
 *  - The section lazy-mounts via IntersectionObserver (rootMargin 200px) so
 *    even posters/metadata don't load for users who bounce before scrolling.
 *  - Posters are JPG at ~30-50 KB each, loading="lazy".
 *
 * UX:
 *  - Custom 64×64 play-triangle overlay (WCAG 2.5.5 tap target, better affordance
 *    than browser's tiny default play button).
 *  - Single-player policy: onPlay pauses all other videos.
 *  - Loading spinner between click and first frame (avoids dead-button feel).
 *  - onError swaps video to poster + name + summary fallback card (never a
 *    broken black box).
 *
 * A11y:
 *  - Required `summary` field is rendered under each video as visible caption
 *    + aria-label on the video element.
 *  - Keyboard: play button is a real <button> so Tab/Enter work.
 *
 * Analytics: fires lp_testimonial_played / _progress / _complete / _error via
 * services/analytics/adPixels.ts. Caller (LandingTestimonials wrapper) passes
 * the slug from the parent config.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { LandingPageConfig, LandingPageVideoTestimonial } from '../../config/landingPages/types';
import {
  fireLpTestimonialPlayed,
  fireLpTestimonialProgress,
  fireLpTestimonialComplete,
  fireLpTestimonialError,
} from '../../services/analytics/adPixels';

interface LandingVideoTestimonialsProps {
  config: LandingPageConfig;
  slug: string;
  onCta?: () => void;
}

type MilestonesFired = { p25: boolean; p50: boolean; p75: boolean; complete: boolean };

const INITIAL_MILESTONES: MilestonesFired = { p25: false, p50: false, p75: false, complete: false };

// Rev 5.2: all tiles normalized to 4:5 with object-cover. Mixed aspects + letterbox
// bars broke the grid (huge tiles, blank gaps next to landscape sources). The
// aspectRatio prop is kept on the type for future use but ignored at render.
function aspectClasses(_ratio: LandingPageVideoTestimonial['aspectRatio']): string {
  return 'aspect-[4/5]';
}

function objectFitClass(_ratio: LandingPageVideoTestimonial['aspectRatio']): string {
  return 'object-cover object-center';
}

const LandingVideoTestimonials: React.FC<LandingVideoTestimonialsProps> = ({ config, slug, onCta }) => {
  const sec = config.testimonials;
  const videoItems = sec.videoItems ?? [];

  // Lazy-mount: don't render <video> tags until the section scrolls into view.
  const [isInView, setIsInView] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

  // Refs to each <video> for single-player coordination.
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  // Per-video state for UX feedback + analytics dedup.
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
  const [playingIds, setPlayingIds] = useState<Set<string>>(new Set());
  const [erroredIds, setErroredIds] = useState<Set<string>>(new Set());
  const milestonesRef = useRef<Map<string, MilestonesFired>>(new Map());

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || isInView) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsInView(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [isInView]);

  const pauseOthers = (currentId: string): void => {
    videoRefs.current.forEach((el, id) => {
      if (id !== currentId && !el.paused) el.pause();
    });
  };

  const handlePlay = (item: LandingPageVideoTestimonial) => (): void => {
    pauseOthers(item.id);
    setPlayingIds((prev) => new Set(prev).add(item.id));
    setLoadingIds((prev) => {
      const next = new Set(prev);
      next.delete(item.id);
      return next;
    });
    // Fire "played" only once per session per video.
    const milestones = milestonesRef.current.get(item.id) ?? { ...INITIAL_MILESTONES };
    if (!milestones.p25 && !milestones.p50 && !milestones.p75 && !milestones.complete) {
      fireLpTestimonialPlayed(slug, item.id, item.role);
    }
    milestonesRef.current.set(item.id, milestones);
  };

  const handlePause = (item: LandingPageVideoTestimonial) => (): void => {
    setPlayingIds((prev) => {
      const next = new Set(prev);
      next.delete(item.id);
      return next;
    });
  };

  const handleTimeUpdate = (item: LandingPageVideoTestimonial) => (e: React.SyntheticEvent<HTMLVideoElement>): void => {
    const video = e.currentTarget;
    if (!video.duration || !Number.isFinite(video.duration)) return;
    const pct = video.currentTime / video.duration;
    const milestones = milestonesRef.current.get(item.id) ?? { ...INITIAL_MILESTONES };
    if (pct >= 0.25 && !milestones.p25) {
      milestones.p25 = true;
      fireLpTestimonialProgress(slug, item.id, 25);
    }
    if (pct >= 0.5 && !milestones.p50) {
      milestones.p50 = true;
      fireLpTestimonialProgress(slug, item.id, 50);
    }
    if (pct >= 0.75 && !milestones.p75) {
      milestones.p75 = true;
      fireLpTestimonialProgress(slug, item.id, 75);
    }
    milestonesRef.current.set(item.id, milestones);
  };

  const handleEnded = (item: LandingPageVideoTestimonial) => (): void => {
    const milestones = milestonesRef.current.get(item.id) ?? { ...INITIAL_MILESTONES };
    if (!milestones.complete) {
      milestones.complete = true;
      fireLpTestimonialComplete(slug, item.id);
      milestonesRef.current.set(item.id, milestones);
    }
    setPlayingIds((prev) => {
      const next = new Set(prev);
      next.delete(item.id);
      return next;
    });
  };

  const handleError = (item: LandingPageVideoTestimonial) => (e: React.SyntheticEvent<HTMLVideoElement>): void => {
    const errorCode = e.currentTarget.error?.code?.toString() ?? 'unknown';
    fireLpTestimonialError(slug, item.id, errorCode);
    setErroredIds((prev) => new Set(prev).add(item.id));
    setLoadingIds((prev) => {
      const next = new Set(prev);
      next.delete(item.id);
      return next;
    });
  };

  const startPlayback = (item: LandingPageVideoTestimonial) => (): void => {
    const video = videoRefs.current.get(item.id);
    if (!video) return;
    setLoadingIds((prev) => new Set(prev).add(item.id));
    const promise = video.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        setLoadingIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      });
    }
  };

  return (
    <section
      ref={sectionRef}
      className="bg-brand-primaryLight px-4 py-16 dark:bg-dark-bgSecondary sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{sec.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">
            {sec.headline}
          </h2>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {videoItems.map((item) => {
            const isPlaying = playingIds.has(item.id);
            const isLoading = loadingIds.has(item.id);
            const isErrored = erroredIds.has(item.id);
            const showOverlay = !isPlaying && !isErrored;

            return (
              <figure
                key={item.id}
                className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 dark:bg-dark-card dark:ring-gray-800"
              >
                <div className={`relative ${aspectClasses(item.aspectRatio)}`}>
                  {/* Poster image — always visible as a substrate. Video composites on top
                      when it starts playing. If video errors, poster stays as the fallback. */}
                  <img
                    src={item.posterUrl}
                    alt={item.posterAlt}
                    loading="lazy"
                    className={`absolute inset-0 h-full w-full ${objectFitClass(item.aspectRatio)}`}
                  />

                  {/* Video element — mounted only after section scrolls into view */}
                  {isInView && !isErrored && (
                    <video
                      ref={(el) => {
                        if (el) videoRefs.current.set(item.id, el);
                        else videoRefs.current.delete(item.id);
                      }}
                      poster={item.posterUrl}
                      preload="metadata"
                      playsInline
                      controls={isPlaying}
                      controlsList="nodownload"
                      aria-label={`Testimonial from ${item.name || item.role}: ${item.summary}`}
                      className={`absolute inset-0 h-full w-full ${objectFitClass(item.aspectRatio)} transition-opacity duration-200 ${isPlaying ? 'opacity-100' : 'opacity-0'}`}
                      onPlay={handlePlay(item)}
                      onPause={handlePause(item)}
                      onTimeUpdate={handleTimeUpdate(item)}
                      onEnded={handleEnded(item)}
                      onError={handleError(item)}
                      onPlaying={() => {
                        setLoadingIds((prev) => {
                          const next = new Set(prev);
                          next.delete(item.id);
                          return next;
                        });
                      }}
                    >
                      {item.videoWebmUrl && <source src={item.videoWebmUrl} type="video/webm" />}
                      <source src={item.videoMp4Url} type="video/mp4" />
                    </video>
                  )}

                  {/* Custom play overlay — shown until playback starts */}
                  {showOverlay && (
                    <button
                      type="button"
                      onClick={startPlayback(item)}
                      aria-label={`Play ${item.name || 'testimonial'} video`}
                      className="group absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/35 via-black/10 to-transparent transition hover:from-black/50 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary/60"
                    >
                      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 shadow-lg ring-1 ring-black/10 transition group-hover:scale-105 group-hover:bg-white">
                        {isLoading ? (
                          <svg className="h-6 w-6 animate-spin text-brand-primary" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
                          </svg>
                        ) : (
                          <svg className="ml-1 h-6 w-6 text-brand-primary" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M7 5.5a1 1 0 011.54-.84l10 6.5a1 1 0 010 1.68l-10 6.5A1 1 0 017 18.5v-13z" />
                          </svg>
                        )}
                      </span>
                    </button>
                  )}

                  {/* Duration chip (optional) */}
                  {item.durationSeconds && showOverlay && (
                    <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                      {Math.floor(item.durationSeconds / 60)}:{String(item.durationSeconds % 60).padStart(2, '0')}
                    </span>
                  )}

                  {/* Error fallback overlay */}
                  {isErrored && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/60 to-transparent p-4 pt-10 text-white">
                      <p className="text-sm font-medium">Video couldn&rsquo;t load.</p>
                      <p className="mt-1 text-xs text-white/80">{item.summary}</p>
                    </div>
                  )}
                </div>

                <figcaption className="flex flex-1 flex-col gap-2 p-4">
                  {item.name && (
                    <p className="font-serif text-lg font-semibold text-brand-text dark:text-dark-text">
                      {item.name}
                    </p>
                  )}
                  <p className="text-xs font-medium uppercase tracking-wider text-brand-primary">{item.role}</p>
                  <p className="mt-1 text-sm leading-relaxed text-gray-700 dark:text-gray-300">{item.summary}</p>
                  {item.quote && (
                    <blockquote className="mt-2 border-l-2 border-brand-primary/30 pl-3 font-serif text-sm italic text-gray-600 dark:text-gray-400">
                      &ldquo;{item.quote}&rdquo;
                    </blockquote>
                  )}
                </figcaption>
              </figure>
            );
          })}
        </div>

        {sec.microDisclaimer && (
          <p className="mx-auto mt-8 max-w-2xl text-center text-xs italic text-gray-500 dark:text-gray-500">
            {sec.microDisclaimer}
          </p>
        )}

        {onCta && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={onCta}
              className="inline-flex items-center gap-2 rounded-full bg-brand-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-primaryDark"
            >
              Join Them — Start Today
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default LandingVideoTestimonials;
