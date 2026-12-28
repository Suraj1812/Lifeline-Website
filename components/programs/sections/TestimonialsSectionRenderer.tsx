import React, { useEffect, useMemo, useRef, useState } from "react";
import { Star, Quote, Play } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { Program, TestimonialsSection } from "../../../types/program";
import { AnimatedSection } from "../../AnimatedText";
import { TESTIMONIALS, PROGRAM_PAGE_TESTIMONIALS } from "../../../constants";
import MotionInView from '../../MotionInView';
import ErrorBoundary from '@/components/ErrorBoundary';
import VideoPopup, { type PopupVideo } from '@/components/VideoPopup';
import StoryCard, { StoryCardSkeleton } from '@/components/programs/StoryCard';
import { useSiteStories } from '@/hooks/useSiteStories';
import { seededShuffle } from '@/utils/shuffle';
import { pickStoriesForProgram, resolvePinnedStories, type SiteStory } from '@/utils/stories';
import { getYouTubeId, takeOverPlayClick, youTubeThumbnail } from '@/utils/youtube';
import { trackProgramStoriesShown, trackTestimonialVideoClick } from '@/services/analytics';

interface TestimonialsSectionRendererProps {
  section: TestimonialsSection;
  /** The page's program. The site-wide stories use it to put its own stories first. */
  program?: Program;
  /**
   * Whether the site-wide stories are on for this page view. The program page gives the answer
   * it got when it was first drawn, so this block is never swapped under the visitor.
   * Not given: off, and the block is the one from before the site-wide stories.
   */
  isStoriesOn?: boolean;
}

interface RatingStarsProps {
  rating: number;
}

function RatingStars({ rating }: RatingStarsProps) {
  return (
    <div className="flex gap-1 mb-3">
      {[...Array(5)].map((_, i) => (
        <Star
          key={i}
          className={`w-4 h-4 ${
            i < rating
              ? "text-brand-secondary fill-brand-secondary"
              : "text-gray-300"
          }`}
        />
      ))}
    </div>
  );
}

// The block as it was before the site-wide stories. It is what the page shows while that
// switch is off, so nothing in it changes.
function LegacyTestimonialsBlock({
  section,
}: TestimonialsSectionRendererProps) {
  const [video, setVideo] = useState<PopupVideo | null>(null);

  // Get testimonials - either specific IDs or shuffle and limit
  const testimonials = useMemo(() => {
    let items = TESTIMONIALS;

    if (section.testimonialIds?.length) {
      // Picked stories come from both lists and keep the order the ids were given in.
      const pool = [...TESTIMONIALS, ...PROGRAM_PAGE_TESTIMONIALS];
      const wantedIds = [...new Set(section.testimonialIds.map(String))];
      items = wantedIds.flatMap((id) => pool.find((t) => String(t.id) === id) ?? []);
    } else {
      items = seededShuffle(items, section.heading);
    }

    if (section.limit) {
      items = items.slice(0, section.limit);
    }

    return items;
  }, [section.testimonialIds, section.heading, section.limit]);

  // A block can be saved on a program page before its stories exist in the code.
  // It then shows nothing, not a heading with no stories under it.
  if (testimonials.length === 0) return null;

  return (
    <section className="py-16 md:py-20 px-4 bg-white dark:bg-dark-bgSecondary">
      <div className="max-w-6xl mx-auto">
        <AnimatedSection className="text-center mb-12">
          {/* Eyebrow */}
          <div className="flex items-center justify-center gap-2 mb-4">
            <Quote className="w-4 h-4 text-brand-secondary" />
            <span className="text-xs font-medium uppercase tracking-widest text-brand-secondary">
              Real stories
            </span>
          </div>

          {/* Heading */}
          <h2 className="text-3xl md:text-4xl font-serif text-brand-text dark:text-dark-text leading-tight">
            {section.heading}
          </h2>
        </AnimatedSection>

        <div
          className={
            testimonials.length === 2
              ? "grid grid-cols-1 gap-8 md:grid-cols-2 max-w-4xl mx-auto"
              : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          }
        >
          {testimonials.map((testimonial, idx) => {
            const videoId = getYouTubeId(testimonial.videoUrl);

            // A YouTube story leads with its video
            if (videoId) {
              return (
                <MotionInView
                  key={testimonial.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1, duration: 0.5 }}
                  className="flex flex-col overflow-hidden rounded-3xl bg-brand-bg dark:bg-dark-bg border border-brand-text/5 dark:border-dark-border"
                >
                  {/* Video thumbnail */}
                  <a
                    href={testimonial.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(event) => {
                      trackTestimonialVideoClick(testimonial.name, testimonial.videoUrl || '');
                      const id = takeOverPlayClick(event, testimonial.videoUrl);
                      if (id) setVideo({ id, title: testimonial.name, subtitle: testimonial.program });
                    }}
                    aria-label={`Watch ${testimonial.name}'s story`}
                    className="relative block w-full aspect-video bg-brand-text/10 group"
                  >
                    <img
                      src={youTubeThumbnail(videoId)}
                      alt=""
                      loading="lazy"
                      // Out of the flow, so the 4:3 still cannot stretch the 16:9 tile and its black bars are cut off.
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/5 group-hover:bg-black/20 transition-colors flex items-end justify-end p-3">
                      <div className="play-mark w-11 h-11 md:w-12 md:h-12 bg-white rounded-full flex items-center justify-center shadow-xl">
                        <Play className="w-5 h-5 text-brand-primary fill-brand-primary ml-0.5" />
                      </div>
                    </div>
                  </a>

                  <div className="p-6 flex flex-col flex-1">
                    {/* Rating */}
                    <RatingStars rating={testimonial.rating} />

                    {/* Testimonial text */}
                    <p className="text-brand-text/80 dark:text-dark-text/80 leading-relaxed italic flex-1">
                      "{testimonial.text}"
                    </p>

                    {/* Author info */}
                    <div className="mt-4 pt-4 border-t border-brand-text/10 dark:border-dark-border flex items-center gap-3">
                      <img
                        src={testimonial.image}
                        alt={testimonial.name}
                        loading="lazy"
                        className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                      />
                      <p className="font-semibold text-sm text-brand-text dark:text-dark-text flex-1 min-w-0">
                        {testimonial.name}
                      </p>
                      {testimonial.outcome && (
                        <span className="text-xs bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary dark:text-brand-accent px-3 py-1 rounded-full font-medium flex-shrink-0">
                          {testimonial.outcome}
                        </span>
                      )}
                    </div>
                  </div>
                </MotionInView>
              );
            }

            return (
              <MotionInView
                key={testimonial.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1, duration: 0.5 }}
                className="bg-brand-bg dark:bg-dark-bg rounded-2xl p-6 border border-brand-text/5 dark:border-dark-border relative"
              >
                <Quote className="w-10 h-10 text-brand-primary/20 absolute top-4 right-4" />

                {/* Author info */}
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-14 h-14 rounded-full overflow-hidden flex-shrink-0">
                    <img
                      src={testimonial.image}
                      alt={testimonial.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="font-semibold text-brand-text dark:text-dark-text">
                      {testimonial.name}
                    </h3>
                    <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                      {testimonial.program}
                    </p>
                  </div>
                </div>

                {/* Rating */}
                <RatingStars rating={testimonial.rating} />

                {/* Testimonial text */}
                <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed mb-4">
                  "{testimonial.text}"
                </p>

                {/* Outcome badge */}
                {testimonial.outcome && (
                  <span className="inline-block bg-brand-primary/10 text-brand-primary px-3 py-1 rounded-full text-sm font-medium">
                    {testimonial.outcome}
                  </span>
                )}

                {/* Video link (not YouTube, so it opens where it points) */}
                {testimonial.videoUrl && (
                  <a
                    href={testimonial.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 mt-4 text-sm text-brand-primary hover:underline"
                  >
                    <Play className="w-4 h-4" />
                    Watch video testimonial
                  </a>
                )}
              </MotionInView>
            );
          })}
        </div>
      </div>

      <VideoPopup
        videoId={video?.id ?? null}
        onClose={() => setVideo(null)}
        title={video?.title}
        subtitle={video?.subtitle}
      />
    </section>
  );
}

// ---------------------------------------------------------------------------
// The block while the site-wide stories switch is on
// ---------------------------------------------------------------------------

const DEFAULT_STORY_COUNT = 3;
const MAX_STORIES = 6;
const HONESTY_NOTE =
  "Stories are personal experiences from Lifeline programs. They are not medical cures and do not replace medical treatment.";

// Below desktop width the cards are one row that slides sideways, with the next card peeking in.
// The row runs out to the screen edges (-mx-4) and holds its own overflow, so the page itself
// never scrolls sideways. From lg up the same element is a grid.
const SLIDING_ROW =
  "flex gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-mandatory scroll-px-4 -mx-4 px-4 pt-1 pb-4 " +
  "lg:grid lg:gap-6 lg:overflow-x-visible lg:overflow-y-visible lg:p-0 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary dark:focus-visible:ring-brand-accent";
// A cell holds two things in the same place: an unseen placeholder and, in front of it, the
// card. The cell is as tall as the taller of the two.
const SLIDING_ITEM = "grid shrink-0 snap-start w-[85%] lg:w-auto";
const IN_CELL = "col-start-1 row-start-1 flex min-w-0";

interface RowLayout {
  row: string;
  item: string;
}

// One card stands alone in the middle. Two cards share the row from tablet width up. Three or
// more slide below desktop width and fill three columns from there.
function rowLayout(count: number): RowLayout {
  if (count <= 1) return { row: "max-w-md mx-auto", item: "grid" };
  if (count === 2) {
    return {
      row: `${SLIDING_ROW} lg:grid-cols-2 lg:max-w-4xl lg:mx-auto`,
      item: `${SLIDING_ITEM} md:w-[calc(50%-0.5rem)]`,
    };
  }
  return { row: `${SLIDING_ROW} lg:grid-cols-3 lg:mx-0`, item: `${SLIDING_ITEM} md:w-[46%]` };
}

// The block's own limit. It comes from a program record, so it is checked before use.
function storyLimit(section: TestimonialsSection): number {
  const { limit } = section;
  return typeof limit === "number" && Number.isInteger(limit) && limit > 0 ? limit : DEFAULT_STORY_COUNT;
}

// How many cards to hold room for while the list loads: the picked stories when staff picked
// some, else the limit.
function expectedCount(section: TestimonialsSection): number {
  const picks = Array.isArray(section.testimonialIds) ? new Set(section.testimonialIds.map(String)).size : 0;
  return Math.min(MAX_STORIES, picks || storyLimit(section));
}

interface BlockHeadingProps {
  heading: string;
}

function BlockHeading({ heading }: BlockHeadingProps) {
  const reduceMotion = useReducedMotion();

  const content = (
    <>
      {/* Eyebrow. The darker brand green: the gold and the lighter green are too faint as small text on white. */}
      <div className="flex items-center justify-center gap-2 mb-4">
        <Quote aria-hidden="true" className="w-4 h-4 text-brand-secondary" />
        <span className="text-xs font-medium uppercase tracking-widest text-brand-primaryDark dark:text-brand-accent">
          Real stories
        </span>
      </div>

      {/* Heading */}
      <h2 className="text-3xl md:text-4xl font-serif text-brand-text dark:text-dark-text leading-tight">
        {heading}
      </h2>
    </>
  );

  // A visitor who asked for less motion gets the heading in its place.
  if (reduceMotion) return <div className="text-center mb-12">{content}</div>;
  return <AnimatedSection className="text-center mb-12">{content}</AnimatedSection>;
}

interface StoriesRowProps {
  stories: SiteStory[];
  onPlay: (event: React.MouseEvent<HTMLAnchorElement>, story: SiteStory) => void;
}

function StoriesRow({ stories, onPlay }: StoriesRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [slides, setSlides] = useState(false);
  const layout = rowLayout(stories.length);

  // A row that slides takes keyboard focus, so the arrow keys reach a card that has no video
  // link. A row that shows all its cards is not a stop for the Tab key.
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => setSlides(row.scrollWidth > row.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [stories.length]);

  return (
    <div
      ref={rowRef}
      role="list"
      aria-label="Participant stories"
      tabIndex={slides ? 0 : undefined}
      className={layout.row}
    >
      {stories.map((story, index) => (
        <div key={story.id} role="listitem" className={layout.item}>
          {/* The placeholder held room for a card with a video. A card without one is shorter,
              and the sign-up box under the block would jump up when the stories arrive. The
              unseen placeholder keeps every card at least that tall. */}
          <div aria-hidden="true" className={`${IN_CELL} invisible`}>
            <StoryCardSkeleton isStill />
          </div>
          <div className={IN_CELL}>
            <StoryCard story={story} index={index} onPlay={onPlay} />
          </div>
        </div>
      ))}
    </div>
  );
}

interface StoriesRowSkeletonProps {
  count: number;
}

function StoriesRowSkeleton({ count }: StoriesRowSkeletonProps) {
  const layout = rowLayout(count);

  return (
    <div className={layout.row}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={layout.item}>
          <div className={IN_CELL}>
            <StoryCardSkeleton />
          </div>
        </div>
      ))}
    </div>
  );
}

function StoriesBlock({ section, program }: TestimonialsSectionRendererProps) {
  const { stories, ready } = useSiteStories();
  const [video, setVideo] = useState<PopupVideo | null>(null);
  const blockRef = useRef<HTMLElement>(null);
  // The program whose stories were already reported, so one page view reports once.
  const reportedFor = useRef<string | null>(null);

  const programSlug = program?.slug ?? "";
  const programName = program?.name;
  const programType = program?.type;
  const limit = storyLimit(section);

  // The stories staff picked for this block. None picked, or none of the picks found: the
  // page's own choice, so the block is never empty.
  const { shown, isPinned } = useMemo(() => {
    const pinned = resolvePinnedStories(section.testimonialIds, stories);
    const chosen =
      pinned.length > 0
        ? pinned
        : pickStoriesForProgram(stories, { slug: programSlug, name: programName, type: programType }, limit);
    return { shown: chosen.slice(0, MAX_STORIES), isPinned: pinned.length > 0 };
  }, [stories, section.testimonialIds, limit, programSlug, programName, programType]);

  // Report which stories the visitor was shown, the first time the block is on screen.
  useEffect(() => {
    const block = blockRef.current;
    if (!block || shown.length === 0 || reportedFor.current === programSlug) return;
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (reportedFor.current === programSlug || !entries.some((entry) => entry.isIntersecting)) return;
        reportedFor.current = programSlug;
        observer.disconnect();
        trackProgramStoriesShown(programSlug, shown.map((story) => story.id), isPinned ? "pinned" : "automatic");
      },
      { threshold: 0.1 },
    );
    observer.observe(block);
    return () => observer.disconnect();
  }, [shown, isPinned, programSlug]);

  if (ready && shown.length === 0) return null;

  const handlePlay = (event: React.MouseEvent<HTMLAnchorElement>, story: SiteStory) => {
    trackTestimonialVideoClick(story.name, story.videoUrl);
    const id = takeOverPlayClick(event, story.videoUrl);
    if (id) setVideo({ id, title: story.name, subtitle: story.program });
  };

  return (
    // Until the list is here the block is only a placeholder of its own size. It is hidden from
    // screen readers, and the page below it does not move when the stories arrive.
    <section
      ref={blockRef}
      aria-hidden={ready ? undefined : true}
      className="py-16 md:py-20 px-4 bg-white dark:bg-dark-bgSecondary"
    >
      <div className="max-w-6xl mx-auto">
        <BlockHeading heading={section.heading} />

        {ready ? (
          <StoriesRow stories={shown} onPlay={handlePlay} />
        ) : (
          <StoriesRowSkeleton count={expectedCount(section)} />
        )}

        <p className="mt-6 lg:mt-10 max-w-2xl mx-auto text-center text-sm text-brand-textLight dark:text-dark-textLight">
          {HONESTY_NOTE}
        </p>
      </div>

      <VideoPopup
        videoId={video?.id ?? null}
        onClose={() => setVideo(null)}
        title={video?.title}
        subtitle={video?.subtitle}
      />
    </section>
  );
}

export default function TestimonialsSectionRenderer({
  section,
  program,
  isStoriesOn = false,
}: TestimonialsSectionRendererProps) {
  if (!isStoriesOn) return <LegacyTestimonialsBlock section={section} />;

  // A broken story record takes down this block only, never the page. The empty fallback is
  // on purpose: with `null` the boundary shows its full-screen error panel.
  return (
    <ErrorBoundary fallback={<></>}>
      <StoriesBlock section={section} program={program} />
    </ErrorBoundary>
  );
}
