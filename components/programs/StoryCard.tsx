import React, { useState } from "react";
import { Play, Star } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import MotionInView from "@/components/MotionInView";
import { storyInitials, type SiteStory } from "@/utils/stories";

interface StoryCardProps {
  story: SiteStory;
  /** The card's place in the block. Cards in one row of three come in one after the other. */
  index: number;
  onPlay: (event: React.MouseEvent<HTMLAnchorElement>, story: SiteStory) => void;
}

// A card and its placeholder are built from the same parts, so a card takes exactly the room
// its placeholder held and the page does not move when the stories arrive.
const FRAME =
  "flex w-full flex-col overflow-hidden rounded-3xl bg-brand-bg dark:bg-dark-bg border border-brand-text/5 dark:border-dark-border";
const VIDEO_TILE = "relative block w-full aspect-video bg-brand-text/10 dark:bg-dark-bgTertiary";
const BODY = "flex flex-1 flex-col p-6";
// The stars, with the result chip beside them. One height with or without a chip.
const RATING_ROW = "flex items-center justify-between gap-3 h-6 mb-3";
// Room for six lines of the quote (leading-relaxed is 1.625rem a line). A shorter quote keeps it.
const QUOTE_AREA = "flex-1 min-h-[9.75rem]";
const FOOTER = "mt-4 pt-4 border-t border-brand-text/10 dark:border-dark-border flex items-center gap-3";
const AVATAR = "w-10 h-10 rounded-full flex-shrink-0";
// The name, and under it the program line on up to two lines. The room for two lines is always
// kept, so a long program name does not make one card taller than its placeholder.
const WHO = "min-w-0 flex-1 min-h-[3.25rem] flex flex-col justify-center";
const PLACEHOLDER = "bg-brand-text/10 dark:bg-dark-bgTertiary";

// "TYH Residential · 14 days". The admin form writes "-" for a story with no length. No page
// chooses a story with no program line by itself; one that staff picked still gets a label.
function programLine(story: SiteStory): string {
  const length = story.duration && story.duration !== "-" ? story.duration : "";
  return [story.program || "Lifeline program", length].filter(Boolean).join(" · ");
}

/** One story. A story with a video leads with its video; the rest of the card is the same. */
export default function StoryCard({ story, index, onPlay }: StoryCardProps) {
  const reduceMotion = useReducedMotion();
  // A photo that does not load gives way to the initials.
  const [isPhotoBroken, setIsPhotoBroken] = useState(false);
  const line = programLine(story);

  const card = (
    <>
      {story.videoUrl && story.videoPoster && (
        <a
          href={story.videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => onPlay(event, story)}
          aria-label={`Watch ${story.name}'s story`}
          className={`${VIDEO_TILE} group focus-visible:outline-none`}
        >
          <img
            src={story.videoPoster}
            alt=""
            loading="lazy"
            // Out of the flow, so a 4:3 still cannot stretch the 16:9 tile and its black bars are cut off.
            className="absolute inset-0 w-full h-full object-cover"
          />
          {/* The focus ring is drawn inside this top layer. A ring around the link would be cut off by the card's rounded edge. */}
          <div className="absolute inset-0 flex items-end justify-end rounded-t-3xl p-3 bg-black/5 transition-colors group-hover:bg-black/20 group-focus-visible:bg-black/30 group-focus-visible:ring-4 group-focus-visible:ring-inset group-focus-visible:ring-white">
            <div className="play-mark w-11 h-11 md:w-12 md:h-12 bg-white rounded-full flex items-center justify-center shadow-xl">
              <Play aria-hidden="true" className="w-5 h-5 text-brand-primary fill-brand-primary ml-0.5" />
            </div>
          </div>
        </a>
      )}

      <div className={BODY}>
        {/* Rating, and the result. The chip sits here and not beside the name: on a phone the
            name's row has no room for both, and one of them would be cut off. */}
        <div className={RATING_ROW}>
          <div role="img" aria-label={`${story.rating} out of 5 stars`} className="flex flex-shrink-0 gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                aria-hidden="true"
                className={`w-4 h-4 ${
                  star <= story.rating ? "text-brand-secondary fill-brand-secondary" : "text-gray-300 dark:text-gray-600"
                }`}
              />
            ))}
          </div>
          {story.outcome && (
            <span className="min-w-0 truncate rounded-full bg-brand-primaryLight dark:bg-dark-primaryLight px-3 py-1 text-xs font-medium text-brand-primaryDark dark:text-brand-accent">
              {story.outcome}
            </span>
          )}
        </div>

        {/* Story text */}
        <div className={QUOTE_AREA}>
          {/* break-words: a record with one very long "word" still wraps inside the card. */}
          <p className="line-clamp-6 break-words italic leading-relaxed text-brand-text/80 dark:text-dark-text/80">
            "{story.text}"
          </p>
        </div>

        {/* Who said it, and on which program */}
        <div className={FOOTER}>
          {story.image && !isPhotoBroken ? (
            <img
              src={story.image}
              alt=""
              loading="lazy"
              width={40}
              height={40}
              onError={() => setIsPhotoBroken(true)}
              className={`${AVATAR} object-cover`}
            />
          ) : (
            <div
              aria-hidden="true"
              className={`${AVATAR} flex items-center justify-center bg-brand-primaryLight dark:bg-dark-primaryLight text-xs font-semibold text-brand-primaryDark dark:text-brand-accent`}
            >
              {storyInitials(story.name)}
            </div>
          )}
          <div className={WHO}>
            <p className="truncate text-sm font-semibold text-brand-text dark:text-dark-text">{story.name}</p>
            <p className="line-clamp-2 break-words text-xs text-brand-text/70 dark:text-dark-text/70">{line}</p>
          </div>
        </div>
      </div>
    </>
  );

  // A visitor who asked for less motion gets the card in its place, with no slide-in.
  if (reduceMotion) return <div className={FRAME}>{card}</div>;

  return (
    <MotionInView
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ delay: (index % 3) * 0.1, duration: 0.5 }}
      className={FRAME}
    >
      {card}
    </MotionInView>
  );
}

interface StoryCardSkeletonProps {
  /** No pulse. For the copy that only holds a card's height and is never seen. */
  isStill?: boolean;
}

/** The room one card with a video takes. Drawn while the stories load, and kept unseen behind each card. */
export function StoryCardSkeleton({ isStill = false }: StoryCardSkeletonProps) {
  return (
    <div className={FRAME}>
      <div className={`${VIDEO_TILE} ${isStill ? "" : "motion-safe:animate-pulse"}`} />
      <div className={BODY}>
        <div className={RATING_ROW}>
          <div className={`h-4 w-24 rounded ${PLACEHOLDER}`} />
        </div>
        <div className={`${QUOTE_AREA} space-y-3`}>
          <div className={`h-3 rounded ${PLACEHOLDER}`} />
          <div className={`h-3 rounded ${PLACEHOLDER}`} />
          <div className={`h-3 w-2/3 rounded ${PLACEHOLDER}`} />
        </div>
        <div className={FOOTER}>
          <div className={`${AVATAR} ${PLACEHOLDER}`} />
          <div className={`${WHO} gap-2`}>
            <div className={`h-3 w-1/2 rounded ${PLACEHOLDER}`} />
            <div className={`h-3 w-2/3 rounded ${PLACEHOLDER}`} />
          </div>
        </div>
      </div>
    </div>
  );
}
