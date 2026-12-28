import React, { useRef, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Star, ArrowRight, ArrowLeft, Quote, Shield, CheckCircle } from 'lucide-react';
import { HealthCondition } from '../../types/healthCondition';
import { TESTIMONIALS } from '../../constants';
import { AnimatedSection, staggerContainer, cardReveal, premiumEase } from '../AnimatedText';
import MotionInView from '../MotionInView';
import { seededShuffle } from '@/utils/shuffle';
import { takeOverPlayClick, videoTilePicture } from '@/utils/youtube';
import { trackTestimonialVideoClick } from '@/services/analytics';
import VideoPopup, { type PopupVideo } from '@/components/VideoPopup';
import StoryVideoTile, { StoryVideoTileRoom } from '@/components/StoryVideoTile';
import ErrorBoundary from '@/components/ErrorBoundary';
import StoriesSwitchGate, { BELOW_THE_FOLD_WAIT_MS, useStoriesSwitch } from '@/components/StoriesSwitchGate';
import { useSiteStories } from '@/hooks/useSiteStories';
import { pickStoriesForCondition, storyInitials, type SiteStory } from '@/utils/stories';

interface ConditionTestimonialsProps {
  condition: HealthCondition;
}

type FixedStory = (typeof TESTIMONIALS)[number];

const STORY_CARD_FRAME = 'min-w-[min(350px,86vw)] md:min-w-[400px] lg:min-w-[calc((100%-3rem)/3)] bg-white dark:bg-dark-bgSecondary p-6 rounded-[2rem] snap-center flex flex-col shadow-sm';
// The video tile fills the top of the card, out to its rounded edge.
const STORY_TILE_PLACE = '-mx-6 -mt-6 mb-5 rounded-t-[2rem]';
// The room a placeholder card holds for a tile. Two or three placeholder cards share the row and
// can be wider than a card of the full row, so the room is sized for a card of the full row
// (350 px wide, 400 px from the md width) and not for the placeholder card it is in.
const STORY_TILE_ROOM = '-mx-6 -mt-6 mb-5 w-[350px] md:w-[400px]';

interface ConditionStoryCardProps {
  story: FixedStory | SiteStory;
  // The colour of the health page.
  color: string;
  // True for a story of the site-wide list. False: a story of the fixed list, with the photo and the columns as before that list.
  isSiteStory: boolean;
  // True for a card that only holds its place while the stories are on their way.
  isPlaceholder?: boolean;
  // Opens the block's video pop-up.
  onPlayVideo?: (video: PopupVideo) => void;
}

const ConditionStoryCard: React.FC<ConditionStoryCardProps> = ({ story: t, color, isSiteStory, isPlaceholder = false, onPlayVideo }) => {
  // A site-wide story's photo that does not load gives way to the initials.
  const [isPhotoBroken, setIsPhotoBroken] = useState(false);
  // The admin form writes "-" for a story with no length.
  const hasLength = Boolean(t.duration) && t.duration !== '-';

  const content = (
    <>
      {/* A story with a video leads with it. A placeholder holds the room of a video when its own
          fixed-list story has one: the people who set the height of the row are in both lists. */}
      {isPlaceholder ? (
        t.videoUrl ? <StoryVideoTileRoom className={STORY_TILE_ROOM} /> : null
      ) : t.videoUrl ? (
        <StoryVideoTile
          videoUrl={t.videoUrl}
          picture={videoTilePicture(t.videoUrl, t.image)}
          name={t.name}
          onClick={(event) => {
            trackTestimonialVideoClick(t.name, t.videoUrl || '');
            const id = takeOverPlayClick(event, t.videoUrl);
            if (id) onPlayVideo?.({ id, title: t.name, subtitle: t.program });
          }}
          className={STORY_TILE_PLACE}
        />
      ) : null}

      {/* Header */}
      <div className="flex items-center gap-4 mb-4">
        {isPlaceholder ? (
          // The room of the photo. A placeholder asks for no picture.
          <div className="w-14 h-14 flex-shrink-0 rounded-full" />
        ) : isSiteStory && (!t.image || isPhotoBroken) ? (
          <div
            aria-hidden="true"
            className="w-14 h-14 flex-shrink-0 rounded-full border-2 shadow-md flex items-center justify-center font-bold"
            style={{ borderColor: color, backgroundColor: color + '20', color }}
          >
            {storyInitials(t.name)}
          </div>
        ) : (
          <motion.img
            src={t.image}
            alt={t.name}
            onError={isSiteStory ? () => setIsPhotoBroken(true) : undefined}
            className="w-14 h-14 rounded-full object-cover border-2 shadow-md"
            style={{ borderColor: color }}
          />
        )}
        <div className="flex-1">
          <h4 className="font-bold text-brand-text dark:text-dark-text">{t.name}</h4>
          <div className="flex text-brand-secondary">
            {[...Array(t.rating)].map((_, i) => (
              <Star key={i} size={12} fill="currentColor" />
            ))}
          </div>
        </div>
      </div>

      {/* Quote */}
      <p className="text-brand-text/80 dark:text-dark-text/80 leading-relaxed italic flex-1 mb-4">
        "{t.text}"
      </p>

      {/* Stats. A site-wide story with no result, or no length, does not get that column. */}
      <div className="grid grid-cols-3 gap-2 pt-4 border-t border-brand-text/10 dark:border-dark-border">
        <div>
          <p className="text-xs text-brand-textLight dark:text-dark-textLight mb-0.5">Program</p>
          <p className="font-bold text-xs" style={{ color }}>{t.program}</p>
        </div>
        {(!isSiteStory || t.outcome) && (
          <div>
            <p className="text-xs text-brand-textLight dark:text-dark-textLight mb-0.5">Outcome</p>
            <p className="font-bold text-xs text-brand-text dark:text-dark-text">{t.outcome}</p>
          </div>
        )}
        {(!isSiteStory || hasLength) && (
          <div>
            <p className="text-xs text-brand-textLight dark:text-dark-textLight mb-0.5">Duration</p>
            <p className="font-bold text-xs text-brand-text dark:text-dark-text">{t.duration}</p>
          </div>
        )}
      </div>
    </>
  );

  if (isPlaceholder) {
    // The card with nothing in it shown: as tall as the card itself (its tile room is that of a full-row card).
    return (
      <div aria-hidden="true" className={`${STORY_CARD_FRAME} animate-pulse motion-reduce:animate-none`}>
        <div className="invisible flex flex-1 flex-col">{content}</div>
      </div>
    );
  }

  return (
    <motion.div
      variants={cardReveal}
      whileHover={{ y: -5 }}
      className={STORY_CARD_FRAME}
    >
      {content}
    </motion.div>
  );
};

interface ConditionStoryPlaceholdersProps {
  // The fixed-list stories of this health page.
  stories: FixedStory[];
  color: string;
}

// Hold the place of the cards while the stories switch, or the list, is on its way. They are
// drawn from the fixed list, so the row keeps its height when the cards take over: the tallest
// cards of the row are of people who are in both lists.
const ConditionStoryPlaceholders: React.FC<ConditionStoryPlaceholdersProps> = ({ stories, color }) => (
  <>
    {stories.map((story) => (
      <ConditionStoryCard key={story.id} story={story} color={color} isSiteStory={false} isPlaceholder />
    ))}
  </>
);

interface ConditionStoryCardsProps {
  // The fixed-list stories of this health page, in the order the page showed them before.
  fixedStories: FixedStory[];
  // The program names of this health page. The site-wide stories are chosen by them.
  programNames: string[];
  color: string;
  onPlayVideo: (video: PopupVideo) => void;
}

// The cards from the one site-wide list, in the order the list gives (no shuffle).
const SiteConditionStoryCards: React.FC<ConditionStoryCardsProps> = ({ fixedStories, programNames, color, onPlayVideo }) => {
  const { stories, ready: isStoriesReady } = useSiteStories();
  if (!isStoriesReady) return <ConditionStoryPlaceholders stories={fixedStories} color={color} />;

  return (
    <>
      {pickStoriesForCondition(stories, programNames).map((story) => (
        <ConditionStoryCard key={story.id} story={story} color={color} isSiteStory onPlayVideo={onPlayVideo} />
      ))}
    </>
  );
};

// The cards of the carousel. Drawn inside a StoriesSwitchGate.
const ConditionStoryCards: React.FC<ConditionStoryCardsProps> = (props) => {
  const isSiteStoriesOn = useStoriesSwitch();

  if (!isSiteStoriesOn) {
    // The fixed list, as before the site-wide stories.
    return (
      <>
        {props.fixedStories.map((story) => (
          <ConditionStoryCard key={story.id} story={story} color={props.color} isSiteStory={false} onPlayVideo={props.onPlayVideo} />
        ))}
      </>
    );
  }

  // A record that cannot be drawn leaves the cards out. It does not take the page down.
  return (
    <ErrorBoundary fallback={<></>}>
      <SiteConditionStoryCards {...props} />
    </ErrorBoundary>
  );
};

const ConditionTestimonials: React.FC<ConditionTestimonialsProps> = ({ condition }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [video, setVideo] = useState<PopupVideo | null>(null);

  // Filter testimonials based on condition's programs
  const relevantPrograms = [
    condition.primaryProgram.name,
    condition.primaryProgram.shortName,
    ...condition.secondaryPrograms.map(p => p.name),
    ...condition.secondaryPrograms.map(p => p.shortName),
  ];

  // Get relevant testimonials or fall back to all if none match
  const filteredTestimonials = TESTIMONIALS.filter(t =>
    relevantPrograms.some(program =>
      t.program.toLowerCase().includes(program.toLowerCase()) ||
      program.toLowerCase().includes(t.program.toLowerCase())
    )
  );

  const baseTestimonials = filteredTestimonials.length >= 2 ? filteredTestimonials : TESTIMONIALS;
  const displayTestimonials = useMemo(
    () => seededShuffle(baseTestimonials, condition.slug),
    [condition.slug, baseTestimonials]
  );

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = 420;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  return (
    <section className="py-20 px-4 bg-brand-bg dark:bg-dark-bg overflow-hidden">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6">
          <AnimatedSection>
            <MotionInView
              initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
              whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.6, ease: premiumEase }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4"
              style={{ backgroundColor: condition.color + '20' }}
            >
              <Quote className="w-4 h-4" style={{ color: condition.color }} />
              <span className="text-sm font-semibold" style={{ color: condition.color }}>
                Success Stories
              </span>
            </MotionInView>

            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
              Real Transformations
            </h2>

            <p className="text-brand-textLight dark:text-dark-textLight max-w-lg">
              See how others have transformed their health through our programs
            </p>
          </AnimatedSection>

          <MotionInView
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="flex gap-3"
          >
            <motion.button
              onClick={() => scroll('left')}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              className="w-12 h-12 rounded-full border-2 border-brand-text/10 dark:border-dark-border flex items-center justify-center hover:bg-white dark:hover:bg-dark-bgSecondary transition-colors"
            >
              <ArrowLeft size={20} className="text-brand-text dark:text-dark-text" />
            </motion.button>
            <motion.button
              onClick={() => scroll('right')}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              className="w-12 h-12 rounded-full flex items-center justify-center text-white transition-colors shadow-lg"
              style={{ backgroundColor: condition.color }}
            >
              <ArrowRight size={20} />
            </motion.button>
          </MotionInView>
        </div>

        {/* Testimonials Carousel */}
        <MotionInView
          ref={scrollRef}
          className="flex gap-6 overflow-x-auto hide-scrollbar pb-8 snap-x snap-mandatory -mx-4 px-4"
          initial="hidden"
          whileInView="visible"
          variants={staggerContainer(0.1)}
        >
          <StoriesSwitchGate
            fallback={<ConditionStoryPlaceholders stories={displayTestimonials} color={condition.color} />}
            waitMs={BELOW_THE_FOLD_WAIT_MS}
          >
            <ConditionStoryCards
              fixedStories={displayTestimonials}
              programNames={relevantPrograms}
              color={condition.color}
              onPlayVideo={setVideo}
            />
          </StoriesSwitchGate>
        </MotionInView>

        {/* Honesty Guardrails */}
        <AnimatedSection className="mt-12" delay={0.2}>
          <div className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 md:p-10 shadow-sm">
            <div className="flex items-start gap-4 mb-6">
              <motion.div
                className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: condition.color + '20' }}
                whileHover={{ rotate: 10 }}
              >
                <Shield className="w-6 h-6" style={{ color: condition.color }} />
              </motion.div>
              <div>
                <h3 className="text-xl font-bold text-brand-text dark:text-dark-text mb-1">Our Commitment to Honesty</h3>
                <p className="text-brand-textLight dark:text-dark-textLight">We believe in transparency and responsible wellness</p>
              </div>
            </div>

            <MotionInView
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
              initial="hidden"
              whileInView="visible"
              variants={staggerContainer(0.05)}
            >
              {[
                { positive: true, text: "Support natural healing through lifestyle change" },
                { positive: true, text: "Help manage symptoms and build resilience" },
                { positive: false, text: "Are not medical cures for chronic disease" },
                { positive: false, text: "Do not replace medical treatment" },
              ].map((item, idx) => (
                <motion.div
                  key={idx}
                  className="flex items-center gap-3"
                  variants={cardReveal}
                >
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                    item.positive ? '' : 'bg-red-100 text-red-500'
                  }`}
                    style={item.positive ? { backgroundColor: condition.color + '20', color: condition.color } : {}}>
                    {item.positive ? (
                      <CheckCircle size={14} />
                    ) : (
                      <span className="text-xs font-bold">✕</span>
                    )}
                  </div>
                  <p className="text-sm text-brand-text/80 dark:text-dark-text/80">{item.text}</p>
                </motion.div>
              ))}
            </MotionInView>
          </div>
        </AnimatedSection>
      </div>

      <VideoPopup
        videoId={video?.id ?? null}
        onClose={() => setVideo(null)}
        title={video?.title}
        subtitle={video?.subtitle}
      />
    </section>
  );
};

export default ConditionTestimonials;
