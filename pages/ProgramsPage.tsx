import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { Check, Clock, ArrowRight, Star, Sparkles, Home, Info, Users, Loader2, MapPin, Gift } from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection, AnimatedText, cardReveal, staggerContainer, premiumEase } from '../components/AnimatedText';
import { TESTIMONIALS } from '../constants';
import { seededShuffle } from '@/utils/shuffle';
import { Link } from 'react-router-dom';
import UpcomingEvents from '../components/UpcomingEvents';
import ProgramQuiz from '../components/ProgramQuiz';
import ProgramLeadForm from '../components/ProgramLeadForm';
import ProgramCardCTA from '../components/programs/ProgramCardCTA';
import { usePrograms } from '../hooks/usePrograms';
import { useUpcomingSchedules } from '../hooks/useUpcomingSchedules';
import { useAutoSale } from '@/hooks/useAutoSale';
import { formatSaleDollars, parseDollarString, programSalePrice } from '@/utils/programSale';
import { Program, FeaturesSection, OutcomesSection } from '../types/program';
import SEOHead from '@/components/seo/SEOHead';
import UpcomingProgramsCalendar from '@/components/calendar';
import OfferBadge from '@/components/programs/OfferBadge';
import { getPrimaryOffer } from '@/utils/offerUtils';
import { getPublicScheduleText } from '@/utils/programSchedule';
import { pickNextOpenBatch } from '@/hooks/useProgramSchedule';
import { toLocalDateKey } from '@/utils/campDates';
import { takeOverPlayClick, videoTilePicture } from '@/utils/youtube';
import VideoPopup, { type PopupVideo } from '@/components/VideoPopup';
import StoryVideoTile, { StoryVideoTileRoom } from '@/components/StoryVideoTile';
import { trackTestimonialVideoClick } from '@/services/analytics';
import { bufferEvent } from '@/services/journeyEventBuffer';
import ErrorBoundary from '@/components/ErrorBoundary';
import StoriesSwitchGate, { BELOW_THE_FOLD_WAIT_MS, useStoriesSwitch } from '@/components/StoriesSwitchGate';
import { useSiteStories } from '@/hooks/useSiteStories';
import { pickGeneralStories, storyInitials, type SiteStory } from '@/utils/stories';
import { lightPhoto } from '@/utils/lightPhoto';
import SwipeDots from '@/components/common/SwipeDots';

// Helper to extract features from a Program's sections
const getProgramFeatures = (program: Program): string[] => {
    const featuresSection = program.sections?.find(
        (s): s is FeaturesSection => s.type === 'features'
    );
    if (featuresSection) {
        return featuresSection.features.slice(0, 3).map((f) => f.title);
    }
    return [];
};

// Helper to extract outcomes from a Program's sections
const getProgramOutcomes = (program: Program): string[] => {
    const outcomesSection = program.sections?.find(
        (s): s is OutcomesSection => s.type === 'outcomes'
    );
    if (outcomesSection) {
        return outcomesSection.outcomes;
    }
    return [];
};

// Helper to check if program is featured (either from isFeatured flag or color property)
const isProgramFeatured = (program: Program): boolean => {
    return program.isFeatured;
};

const formatDurationLabel = (duration: string): string =>
    duration.replace(/(\d[\d-]*)\s*Days?/i, '$1-Day Program');

type FixedStory = (typeof TESTIMONIALS)[number];

// The three stories of the fixed list. The page showed these before the site-wide stories,
// and shows them still while the switch for those is off.
const fixedSuccessStories = (): FixedStory[] => seededShuffle(TESTIMONIALS, 'programs').slice(0, 3);

const SUCCESS_STORY_FRAME = 'bg-white/10 backdrop-blur-sm rounded-3xl p-6 border border-white/10';
// The video tile fills the top of the card, out to its rounded edge.
const SUCCESS_STORY_TILE_PLACE = '-mx-6 -mt-6 mb-5 rounded-t-3xl';

interface SuccessStoryCardProps {
    testimonial: FixedStory | SiteStory;
    idx: number;
    // True for a story of the site-wide list. False: a story of the fixed list, with the photo and the pill as before that list.
    isSiteStory: boolean;
    // True for a card that only holds its place while the stories are on their way.
    isPlaceholder?: boolean;
    // Opens the page's video pop-up.
    onPlayVideo?: (video: PopupVideo) => void;
}

const SuccessStoryCard: React.FC<SuccessStoryCardProps> = ({ testimonial, idx, isSiteStory, isPlaceholder = false, onPlayVideo }) => {
    // A site-wide story's photo that does not load gives way to the initials.
    const [isPhotoBroken, setIsPhotoBroken] = React.useState(false);

    const content = (
        <>
            {/* A story with a video leads with it. A placeholder always holds the room of a video:
                the three site-wide stories are chosen video first. */}
            {isPlaceholder ? (
                <StoryVideoTileRoom className={SUCCESS_STORY_TILE_PLACE} />
            ) : testimonial.videoUrl ? (
                <StoryVideoTile
                    videoUrl={testimonial.videoUrl}
                    picture={videoTilePicture(testimonial.videoUrl, testimonial.image)}
                    name={testimonial.name}
                    onClick={(event) => {
                        trackTestimonialVideoClick(testimonial.name, testimonial.videoUrl);
                        const id = takeOverPlayClick(event, testimonial.videoUrl);
                        if (id) onPlayVideo?.({ id, title: testimonial.name, subtitle: testimonial.program });
                    }}
                    className={SUCCESS_STORY_TILE_PLACE}
                />
            ) : null}

            <div className="flex items-center gap-4 mb-4">
                {isPlaceholder ? (
                    // The room of the photo. A placeholder asks for no picture.
                    <div className="w-14 h-14 flex-shrink-0 rounded-full" />
                ) : isSiteStory && (!testimonial.image || isPhotoBroken) ? (
                    <div
                        aria-hidden="true"
                        className="w-14 h-14 flex-shrink-0 rounded-full border-2 border-brand-accent bg-white/10 flex items-center justify-center font-semibold text-white"
                    >
                        {storyInitials(testimonial.name)}
                    </div>
                ) : (
                    <img
                        src={testimonial.image}
                        alt={testimonial.name}
                        loading={isSiteStory ? 'lazy' : undefined}
                        onError={isSiteStory ? () => setIsPhotoBroken(true) : undefined}
                        className="w-14 h-14 rounded-full object-cover border-2 border-brand-accent"
                    />
                )}
                <div>
                    <h4 className="font-semibold text-white">{testimonial.name}</h4>
                    <p className="text-white/60 text-sm">{testimonial.program}</p>
                </div>
            </div>

            <div className="flex gap-1 mb-3">
                {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} size={14} className="text-brand-secondary fill-brand-secondary" />
                ))}
            </div>

            <p className="text-white/80 text-sm mb-4">
                "{testimonial.text}"
            </p>

            <div className="flex items-center justify-between">
                {/* A site-wide story with no result gets no pill. */}
                {(!isSiteStory || testimonial.outcome) && (
                    <span className="text-brand-accent text-xs font-semibold bg-brand-accent/20 px-3 py-1 rounded-full">
                        {testimonial.outcome}
                    </span>
                )}
            </div>
        </>
    );

    if (isPlaceholder) {
        // The card with nothing in it shown: as tall as the card itself, plus the room of a video tile.
        return (
            <div aria-hidden="true" className={`${SUCCESS_STORY_FRAME} animate-pulse motion-reduce:animate-none`}>
                <div className="invisible">{content}</div>
            </div>
        );
    }

    return (
        <MotionInView
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className={SUCCESS_STORY_FRAME}
        >
            {content}
        </MotionInView>
    );
};

// Hold the place of the cards while the stories switch, or the list, is on its way. Each holds
// the room of a video tile, because the three site-wide stories have a video: with the switch on
// the page does not move when they take over. The page cannot know the switch while it waits.
// With the switch off, the fixed-list cards have no video and the block gets shorter once.
const SuccessStoryPlaceholders: React.FC = () => (
    <>
        {fixedSuccessStories().map((testimonial, idx) => (
            <SuccessStoryCard key={testimonial.id} testimonial={testimonial} idx={idx} isSiteStory={false} isPlaceholder />
        ))}
    </>
);

interface SuccessStoryCardsProps {
    // Opens the page's video pop-up.
    onPlayVideo: (video: PopupVideo) => void;
}

// The cards from the one site-wide list. This component reads the site content, which changes
// many times while a page loads, so it is kept apart from the page: only the cards redraw.
const SiteSuccessStoryCards: React.FC<SuccessStoryCardsProps> = ({ onPlayVideo }) => {
    const { stories, ready: isStoriesReady } = useSiteStories();
    if (!isStoriesReady) return <SuccessStoryPlaceholders />;

    return (
        <>
            {pickGeneralStories(stories, 3).map((story, idx) => (
                <SuccessStoryCard key={story.id} testimonial={story} idx={idx} isSiteStory onPlayVideo={onPlayVideo} />
            ))}
        </>
    );
};

// The cards of the "Success Stories" section. Drawn inside a StoriesSwitchGate.
const SuccessStoryCards: React.FC<SuccessStoryCardsProps> = ({ onPlayVideo }) => {
    const isSiteStoriesOn = useStoriesSwitch();

    if (!isSiteStoriesOn) {
        // The fixed list, as before the site-wide stories.
        return (
            <>
                {fixedSuccessStories().map((testimonial, idx) => (
                    <SuccessStoryCard key={testimonial.id} testimonial={testimonial} idx={idx} isSiteStory={false} onPlayVideo={onPlayVideo} />
                ))}
            </>
        );
    }

    // A record that cannot be drawn leaves the cards out. It does not take the page down.
    return (
        <ErrorBoundary fallback={<></>}>
            <SiteSuccessStoryCards onPlayVideo={onPlayVideo} />
        </ErrorBoundary>
    );
};

const ProgramsPage: React.FC = () => {
    const [activeTab, setActiveTab] = React.useState<'digital' | 'residential'>('digital');
    // The testimonial video that is playing in the pop-up, if any.
    const [video, setVideo] = React.useState<PopupVideo | null>(null);

    // Fetch programs from Firestore (with fallback to constants)
    const { programs: residentialPrograms, loading: residentialLoading } = usePrograms({
        type: 'residential',
        published: true,
    });
    const { programs: digitalPrograms, loading: digitalLoading } = usePrograms({
        type: 'digital',
        published: true,
    });
    const { scheduleMap } = useUpcomingSchedules();
    const { phase: salePhase } = useAutoSale();

    const loading = residentialLoading || digitalLoading;

    // The two choices under the title: open the matching tab and go to the list.
    const listRef = React.useRef<HTMLElement>(null);
    const openList = (tab: 'digital' | 'residential') => {
        setActiveTab(tab);
        bufferEvent('cta_clicked', { metadata: { cta: 'programs_hero', choice: tab } });
        listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    return (
        <div className="min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/programs" />
            <PageHero
                title="Structured Wellness Programs at Home and Through Residential Stays"
                subtitle="Lifeline Wellness Institute"
                description="At Lifeline Wellness Institute, health transformation isn't a quick fix—it's a structured journey. For over 20 years, we've guided thousands through lifestyle-based programs rooted in the Natural Laws of Wellness."
                backgroundImage="/photos/three-friends.webp"
                breadcrumbs={[{ label: 'Programs', href: '/programs' }]}
                height="medium"
                isCompactOnPhone
                actions={
                    <>
                        <button type="button" onClick={() => openList('digital')} className="inline-flex items-center gap-2 px-4 py-3 md:px-8 md:py-4 rounded-full font-semibold text-[15px] md:text-lg whitespace-nowrap text-white transition-all bg-brand-primary hover:bg-brand-primaryDark">
                            At Home
                            <ArrowRight size={18} />
                        </button>
                        <button type="button" onClick={() => openList('residential')} className="inline-flex items-center gap-2 px-4 py-3 md:px-8 md:py-4 rounded-full font-semibold text-[15px] md:text-lg whitespace-nowrap text-white transition-all bg-white/10 backdrop-blur-sm border-2 border-white/40 hover:bg-white hover:text-brand-text">
                            Residential Stays
                            <ArrowRight size={18} />
                        </button>
                    </>
                }
            />

            {/* Programs Content */}
            <section ref={listRef} className="py-20 px-4">
                <div className="max-w-7xl mx-auto">
                    {/* Section Header */}
                    <AnimatedSection className="text-center mb-12">
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="Explore All Programs" />
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Browse our complete program offerings or use the quiz above to find your perfect match.
                        </p>
                    </AnimatedSection>

                    {/* Tabs */}
                    <MotionInView
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        className="flex justify-center mb-12"
                    >
                        <div className="inline-flex bg-white dark:bg-dark-bgSecondary p-1.5 rounded-2xl shadow-sm">
                            <motion.button
                                onClick={() => setActiveTab('residential')}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className={`px-8 py-3 rounded-xl font-semibold transition-all duration-300 flex items-center gap-2 ${activeTab === 'residential'
                                    ? 'bg-brand-primary text-white shadow-lg'
                                    : 'text-brand-textLight dark:text-dark-textLight hover:text-brand-text'
                                    }`}
                            >
                                <Home size={18} />
                                Residential Programs
                            </motion.button>
                            <motion.button
                                onClick={() => setActiveTab('digital')}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className={`px-8 py-3 rounded-xl font-semibold transition-all duration-300 flex items-center gap-2 ${activeTab === 'digital'
                                    ? 'bg-brand-primary text-white shadow-lg'
                                    : 'text-brand-textLight dark:text-dark-textLight hover:text-brand-text'
                                    }`}
                            >
                                <Sparkles size={18} />
                                At Home Programs
                            </motion.button>
                        </div>
                    </MotionInView>

                    {/* Program Cards */}
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
                        </div>
                    ) : activeTab === 'residential' ? (
                        /* Residential Programs - Premium Image Cards */
                        <motion.div
                            key="residential"
                            initial={{ opacity: 0, y: 30 }}
                            animate={{ opacity: 1, y: 0 }}
                        >
                        <div className="swipe-row grid grid-cols-1 md:grid-cols-2 gap-8">
                            {residentialPrograms.map((program, idx) => {
                                const features = getProgramFeatures(program);
                                const outcomes = getProgramOutcomes(program);
                                const primaryOffer = getPrimaryOffer(program.offers);
                                const upcomingSchedule = scheduleMap.get(program.slug || program.id);
                                // Default images for residential programs
                                const defaultImages: { [key: string]: string } = {
                                    'life-transformation-program': '/photos/three-friends.webp',
                                    'cancer-wellness-package': '/photos/hug.webp',
                                    'life-refresh-program': '/photos/walk.webp',
                                    '4-day-boost': '/photos/stretching.webp',
                                };
                                const programImage = program.heroImage || defaultImages[program.slug] || '/photos/dining-hall.webp';

                                return (
                                    <MotionInView
                                        key={program.id}
                                        initial={{ opacity: 0, y: 30 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.1 }}
                                        whileHover={{ y: -6 }}
                                        className="group relative bg-white dark:bg-dark-bgTertiary rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-500"
                                    >
                                        {/* Starting Soon Banner */}
                                        {upcomingSchedule && (
                                            <div className="bg-gradient-to-r from-brand-primary to-brand-primaryDark text-white text-center py-2 px-4 text-sm font-semibold tracking-wide">
                                                {formatDurationLabel(program.duration)} | Starting Soon
                                            </div>
                                        )}

                                        {/* Image Section */}
                                        <div className="relative h-56 overflow-hidden">
                                            <motion.img
                                                src={lightPhoto(programImage)}
                                                alt={program.name}
                                                className="w-full h-full object-cover"
                                                whileHover={{ scale: 1.05 }}
                                                transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
                                            />
                                            {/* Gradient Overlay */}
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

                                            {/* Badges */}
                                            <div className="absolute top-4 left-4 flex items-center gap-2 flex-wrap">
                                                <span className="inline-flex items-center gap-1.5 bg-white/95 backdrop-blur-sm text-brand-text px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm">
                                                    <Home size={12} className="text-brand-primary" />
                                                    {formatDurationLabel(program.duration)}
                                                </span>
                                                {program.alumni && (
                                                    <span className="inline-flex items-center bg-brand-secondary text-brand-text px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm">
                                                        Alumni Only
                                                    </span>
                                                )}
                                            </div>

                                            {/* Offer Badge */}
                                            {primaryOffer && (
                                                <OfferBadge
                                                    offer={primaryOffer}
                                                    className="absolute top-4 right-4"
                                                />
                                            )}

                                            {/* Title on Image */}
                                            <div className="absolute bottom-4 left-4 right-4">
                                                <h3 className="text-xl md:text-2xl font-bold text-white drop-shadow-lg">
                                                    {program.name}
                                                </h3>
                                                <p className="text-white/90 text-sm mt-1 italic drop-shadow-md">
                                                    "{program.tagline}"
                                                </p>
                                            </div>
                                        </div>

                                        {/* Content Section */}
                                        <div className="p-6">
                                            {/* Who is this for */}
                                            {program.forWhom && (
                                                <div className="flex items-center gap-2 mb-4 text-sm bg-brand-bg dark:bg-dark-bg rounded-lg px-3 py-2">
                                                    <Users size={14} className="text-brand-primary flex-shrink-0" />
                                                    <span className="text-brand-text/80 dark:text-dark-text/80">{program.forWhom}</span>
                                                </div>
                                            )}

                                            {/* Features */}
                                            {features.length > 0 && (
                                                <ul className="space-y-2.5 mb-5">
                                                    {features.map((feature, i) => (
                                                        <MotionInView
                                                            as="li"
                                                            key={i}
                                                            className="flex items-start gap-2.5 text-sm text-brand-text/80 dark:text-dark-text/80"
                                                            initial={{ opacity: 0, x: -10 }}
                                                            whileInView={{ opacity: 1, x: 0 }}
                                                            transition={{ delay: 0.2 + i * 0.05 }}
                                                        >
                                                            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-brand-primary/10 flex items-center justify-center mt-0.5">
                                                                <Check size={12} className="text-brand-primary" />
                                                            </span>
                                                            {feature}
                                                        </MotionInView>
                                                    ))}
                                                </ul>
                                            )}

                                            {/* Outcomes */}
                                            {outcomes.length > 0 && (
                                                <div className="bg-gradient-to-r from-brand-primaryLight/50 to-brand-bg dark:from-dark-primaryLight/30 dark:to-dark-bg rounded-xl p-4 mb-5 border border-brand-primary/10">
                                                    <p className="text-xs font-semibold text-brand-primary uppercase tracking-wide mb-2">Expected Outcomes</p>
                                                    <div className="space-y-1">
                                                        {outcomes.slice(0, 3).map((outcome, i) => (
                                                            <p key={i} className="text-sm text-brand-text dark:text-dark-text flex items-center gap-2">
                                                                <Sparkles size={10} className="text-brand-accent flex-shrink-0" />
                                                                {outcome}
                                                            </p>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Dynamic CTA based on enrollment model */}
                                            <ProgramCardCTA
                                                program={program}
                                                variant="card"
                                                source="residential-program-card"
                                            />

                                            {/* View Full Details Link */}
                                            <Link
                                                to={`/programs/${program.slug || program.id}`}
                                                className="mt-4 flex items-center gap-2 text-brand-primary hover:text-brand-primaryDark text-sm font-medium transition-colors group-hover:gap-3"
                                            >
                                                View Full Details <ArrowRight size={14} />
                                            </Link>
                                        </div>
                                    </MotionInView>
                                );
                            })}
                        </div>
                        <SwipeDots />
                        </motion.div>
                    ) : (
                        <motion.div
                            key="digital"
                            initial={{ opacity: 0, y: 30 }}
                            animate={{ opacity: 1, y: 0 }}
                        >
                        <div className="swipe-row grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
                            {digitalPrograms.map((program, idx) => {
                                const features = getProgramFeatures(program);
                                const featured = isProgramFeatured(program);
                                // The automatic sale (utils/programSale.ts): 10% off digital programs on 30 Nov, never KYH.
                                const sale = programSalePrice(
                                    { type: program.type, slug: program.slug, name: program.name, price: parseDollarString(program.price) ?? 0 },
                                    salePhase,
                                );
                                const primaryOffer = getPrimaryOffer(program.offers);
                                const upcomingSchedule = scheduleMap.get(program.slug || program.id);
                                // The program's own schedule text wins over the generic "Starting Soon".
                                const stripLabel = getPublicScheduleText(program) || (upcomingSchedule ? 'Starting Soon' : null);
                                // Only a batch the checkout would also offer (open, not full, not started).
                                const nextBatch = upcomingSchedule
                                    ? pickNextOpenBatch([upcomingSchedule], toLocalDateKey(new Date()))
                                    : null;
                                return (
                                    <MotionInView
                                        key={program.id}
                                        initial={{ opacity: 0, y: 30 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.1 }}
                                        whileHover={{ y: -8 }}
                                        className={`relative bg-white dark:bg-dark-bgTertiary rounded-3xl ${stripLabel ? 'overflow-hidden' : ''} border transition-all duration-300 ${featured
                                            ? 'border-brand-primary shadow-xl ring-2 ring-brand-primary/20'
                                            : 'border-brand-text/10 dark:border-dark-border shadow-sm'
                                            }`}
                                    >
                                        {/* Schedule / Starting Soon Banner */}
                                        {stripLabel && (
                                            <div className="bg-gradient-to-r from-brand-primary to-brand-primaryDark text-white text-center py-2 px-4 text-sm font-semibold tracking-wide">
                                                {formatDurationLabel(program.duration)} | {stripLabel}
                                            </div>
                                        )}

                                        <div className="p-6">
                                        {featured && !stripLabel && (
                                            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand-primary text-white px-4 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                                                <Star size={12} fill="white" />
                                                Most Popular
                                            </div>
                                        )}

                                        <div className="flex items-center gap-2 flex-wrap mb-2">
                                            {program.shortName && (
                                                <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary">
                                                    {program.shortName}
                                                </span>
                                            )}
                                            <div className="flex items-center gap-1 text-sm text-brand-text dark:text-dark-text">
                                                <Clock size={14} className="text-brand-primary" />
                                                {formatDurationLabel(program.duration)}
                                            </div>
                                            {program.price && !sale && (
                                                <div className="text-lg font-bold text-brand-primary">{program.price}</div>
                                            )}
                                            {sale && (
                                                <div className="flex items-baseline gap-2 flex-wrap">
                                                    <span className="text-sm text-brand-textLight dark:text-dark-textLight line-through">{program.price}</span>
                                                    <span className="text-lg font-bold text-brand-primary">{formatSaleDollars(sale.sale)}</span>
                                                    <span className="px-2 py-0.5 bg-red-600 text-white text-xs font-semibold rounded-full">{sale.label}</span>
                                                </div>
                                            )}
                                        </div>

                                        <h3 className="text-xl font-bold text-brand-text dark:text-dark-text">{program.name}</h3>
                                        <p className="text-brand-textLight dark:text-dark-textLight mb-3 text-sm italic">"{program.tagline}"</p>

                                        {/* Who is this for */}
                                        {program.forWhom && (
                                            <div className="flex items-center gap-2 mb-4 text-sm">
                                                <Users size={14} className="text-brand-primary" />
                                                <span className="text-brand-textLight dark:text-dark-textLight">{program.forWhom}</span>
                                            </div>
                                        )}

                                        <ul className="space-y-2 mb-4">
                                            {features.map((feature, i) => (
                                                <li key={i} className="flex items-start gap-2 text-sm text-brand-text/80 dark:text-dark-text/80">
                                                    <Check size={16} className="text-brand-primary flex-shrink-0 mt-0.5" />
                                                    {feature}
                                                </li>
                                            ))}
                                        </ul>

                                        {/* Prominent Offer Banner */}
                                        {primaryOffer && (
                                            <div className="mb-4 p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200 dark:border-amber-700/50 rounded-xl">
                                                <div className="flex items-start gap-3">
                                                    <div className="flex-shrink-0 w-10 h-10 bg-amber-500 rounded-full flex items-center justify-center">
                                                        <Gift size={20} className="text-white" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="font-bold text-amber-700 dark:text-amber-400">{primaryOffer.shortLabel || primaryOffer.title}</span>
                                                            <span className="text-xs bg-amber-500 text-white px-2 py-0.5 rounded-full font-semibold">LIMITED OFFER</span>
                                                        </div>
                                                        <p className="text-sm text-amber-800/80 dark:text-amber-300/80 mt-1">{primaryOffer.description}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Dynamic CTA based on enrollment model */}
                                        <ProgramCardCTA
                                            program={program}
                                            variant="expanded"
                                            source="digital-program-card"
                                            nextBatch={nextBatch}
                                        />

                                        {/* View Full Details Link */}
                                        <Link
                                            to={`/programs/${program.slug || program.id}`}
                                            className="mt-4 flex items-center gap-2 text-brand-primary hover:text-brand-primaryDark text-sm font-medium transition-colors"
                                        >
                                            View Full Details <ArrowRight size={14} />
                                        </Link>
                                        </div>
                                    </MotionInView>
                                );
                            })}
                        </div>
                        <SwipeDots />
                        </motion.div>
                    )}
                </div>
            </section>

            {/* Testimonials */}
            <section className="py-20 px-4 bg-gradient-to-br from-brand-text to-brand-text/90 dark:from-dark-bgTertiary dark:to-dark-bg">
                <div className="max-w-7xl mx-auto">
                    <AnimatedSection className="text-center mb-12">
                        <span className="inline-block bg-white/10 text-white px-4 py-1 rounded-full text-sm font-semibold mb-4">
                            Success Stories
                        </span>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-white mb-4">
                            <AnimatedText text="Real Results from Real People" />
                        </h2>
                        <p className="text-white/70 max-w-2xl mx-auto">
                            Hear from participants who have transformed their health through our programs.
                        </p>
                    </AnimatedSection>

                    <div className="swipe-row grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <StoriesSwitchGate fallback={<SuccessStoryPlaceholders />} waitMs={BELOW_THE_FOLD_WAIT_MS}>
                            <SuccessStoryCards onPlayVideo={setVideo} />
                        </StoriesSwitchGate>
                    </div>
                    <SwipeDots />

                    <MotionInView
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        className="text-center mt-10"
                    >
                        <Link
                            to="/testimonials"
                            className="inline-flex items-center gap-2 text-brand-accent font-semibold hover:gap-3 transition-all"
                        >
                            View All Success Stories <ArrowRight size={18} />
                        </Link>
                    </MotionInView>
                </div>
            </section>

            {/* Program Quiz - Decision Funnel */}
            <ProgramQuiz />

            {/* Upcoming Programs - Featured Cards */}
            <UpcomingEvents hideViewAllLink />

            {/* Program Calendar - Full Schedule View */}
            <UpcomingProgramsCalendar
                variant="full"
                showHeader={true}
                showFilters={true}
                className="bg-gray-50 dark:bg-dark-bgSecondary"
            />

            {/* Bottom CTA */}
            <section className="py-16 px-4 bg-brand-primary">
                <div className="max-w-4xl mx-auto text-center">
                    <h2 className="text-3xl font-serif font-bold text-white mb-4">
                        Still Have Questions?
                    </h2>
                    <p className="text-white/80 mb-8">
                        Our wellness consultants are here to help you find the perfect program for your goals.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4 justify-center">
                        <Link to="/contact">
                            <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                className="bg-white text-brand-primary px-8 py-4 rounded-full font-semibold shadow-lg hover:shadow-xl transition-all inline-flex items-center gap-2"
                            >
                                Talk to Us
                                <ArrowRight size={18} />
                            </motion.button>
                        </Link>
                        <a href={`tel:+1-309-289-2150`}>
                            <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                className="bg-white/10 text-white px-8 py-4 rounded-full font-semibold border border-white/30 hover:bg-white/20 transition-all inline-flex items-center gap-2"
                            >
                                Call +1-309-289-2150
                            </motion.button>
                        </a>
                    </div>
                </div>
            </section>

            <VideoPopup
                videoId={video?.id ?? null}
                onClose={() => setVideo(null)}
                title={video?.title}
                subtitle={video?.subtitle}
            />
        </div>
    );
};

export default ProgramsPage;
