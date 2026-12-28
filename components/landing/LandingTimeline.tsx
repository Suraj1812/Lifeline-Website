/**
 * LandingTimeline — day-by-day transformation timeline.
 *
 * Renders the full phase-by-phase journey (each with a "what your body
 * experiences" list). When config.timeline.video is set, a course-preview
 * player is shown beside the phases (reference: "How each day will look").
 * Renders only when config.timeline is set (DYH); replaces the WhatChanges grid.
 */
import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
}

export const LandingTimeline: React.FC<Props> = ({ config }) => {
  const tl = config.timeline;
  if (!tl) return null;
  const video = tl.video;

  const phaseCards = (
    <ol className={video ? 'grid gap-5 sm:grid-cols-2' : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-4'}>
      {tl.phases.map((p, i) => (
        <li
          key={i}
          className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-dark-border dark:bg-dark-card"
        >
          <p className="text-xs font-bold uppercase tracking-widest text-brand-primary">{p.dayRange}</p>
          <h3 className="mt-1 font-serif text-lg font-semibold text-brand-text dark:text-dark-text">{p.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{p.body}</p>
          {p.experiences.length > 0 && (
            <>
              {p.experiencesLabel && (
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  {p.experiencesLabel}
                </p>
              )}
              <ul className="mt-2 space-y-1.5">
                {p.experiences.map((e, j) => (
                  <li key={j} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-primary" />
                    <span>{e}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {p.note && <p className="mt-3 text-sm italic leading-relaxed text-gray-500 dark:text-gray-500">{p.note}</p>}
        </li>
      ))}
    </ol>
  );

  return (
    <section className="bg-white px-4 py-16 dark:bg-dark-bg sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">{tl.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">{tl.headline}</h2>
          {tl.subline && <p className="mx-auto mt-3 max-w-2xl text-lg text-gray-600 dark:text-gray-400">{tl.subline}</p>}
        </div>

        {video ? (
          <div
            className={
              video.orientation === 'portrait'
                ? 'mt-12 grid gap-8 lg:grid-cols-[minmax(0,300px)_1fr]'
                : 'mt-12 grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]'
            }
          >
            <div className="lg:sticky lg:top-6 lg:self-start">
              <video
                className={
                  video.orientation === 'portrait'
                    ? 'mx-auto w-full max-w-[300px] rounded-2xl bg-black shadow-md'
                    : 'w-full rounded-2xl shadow-md'
                }
                controls
                playsInline
                preload="none"
                poster={video.posterUrl}
                aria-label={video.posterAlt}
              >
                {video.webmUrl && <source src={video.webmUrl} type="video/webm" />}
                <source src={video.mp4Url} type="video/mp4" />
              </video>
              {video.label && <p className="mt-3 text-center text-sm text-gray-600 dark:text-gray-400">{video.label}</p>}
            </div>
            {phaseCards}
          </div>
        ) : (
          <div className="mt-12">{phaseCards}</div>
        )}
      </div>
    </section>
  );
};

export default LandingTimeline;
