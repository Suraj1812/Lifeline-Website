import { useState, useEffect, useMemo, useRef } from 'react';
import { flushSync } from 'react-dom';
import { motion } from 'framer-motion';
import { RefreshCw, CalendarX, Search } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/services/firebase';
import PageHero from '@/components/PageHero';
import SEOHead from '@/components/seo/SEOHead';
import WorkshopCard from '@/components/workshops/WorkshopCard';
import WorkshopCardSkeleton from '@/components/workshops/WorkshopCardSkeleton';
import WorkshopFeaturedCard from '@/components/workshops/WorkshopFeaturedCard';
import WorkshopSubscribeForm from '@/components/workshops/WorkshopSubscribeForm';
import { useWorkshops } from '@/hooks/useWorkshops';
import type { WorkshopStatus } from '@/types/workshop';
import { trackWorkshopsFilterApplied } from '@/services/analytics';

type FilterStatus = 'all' | WorkshopStatus;

const STATUS_TABS: { value: FilterStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'live', label: 'Live' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
];

const HERO_DEFAULTS = {
  title: 'Workshops',
  subtitle: 'Live & Interactive Sessions',
  description:
    'Join our expert-led workshops to deepen your wellness journey. Learn practical techniques, ask questions, and connect with our community.',
  backgroundImage: undefined as string | undefined,
};

export default function WorkshopsPage() {
  const { live, upcoming, past, loading, error, refetch } = useWorkshops();
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [hero, setHero] = useState(HERO_DEFAULTS);
  // True when the first loaded render had no live or upcoming workshop. null until then.
  const [settledHasNoFeatured, setSettledHasNoFeatured] = useState<boolean | null>(null);

  useEffect(() => {
    async function fetchHero() {
      try {
        if (!db) return;
        const snap = await getDoc(doc(db, 'lifeline_page_content', 'workshops'));
        if (snap.exists()) {
          const data = snap.data();
          setHero({
            title: data.title || HERO_DEFAULTS.title,
            subtitle: data.subtitle || HERO_DEFAULTS.subtitle,
            description: data.description || HERO_DEFAULTS.description,
            backgroundImage: data.backgroundImage || HERO_DEFAULTS.backgroundImage,
          });
        }
      } catch (err: unknown) {
        console.error('Failed to load workshops hero content:', err);
      }
    }
    fetchHero();
  }, []);

  const allWorkshops = useMemo(() => [...live, ...upcoming, ...past], [live, upcoming, past]);

  const applyTagFilter = (workshops: typeof allWorkshops) => {
    if (!tagFilter) return workshops;
    return workshops.filter(w => w.tags.includes(tagFilter));
  };

  const filteredLive = useMemo(() => applyTagFilter(live), [live, tagFilter]);
  const filteredUpcoming = useMemo(() => applyTagFilter(upcoming), [upcoming, tagFilter]);
  const filteredPast = useMemo(() => applyTagFilter(past), [past, tagFilter]);

  const showLive = statusFilter === 'all' || statusFilter === 'live';
  const showUpcoming = statusFilter === 'all' || statusFilter === 'upcoming';
  const showPast = statusFilter === 'all' || statusFilter === 'past';

  const totalVisible =
    (showLive ? filteredLive.length : 0) +
    (showUpcoming ? filteredUpcoming.length : 0) +
    (showPast ? filteredPast.length : 0);

  // "All" leads with the next workshop (on air first, else the soonest upcoming) and
  // puts every other workshop in one grid: live, then upcoming, then past.
  const isAllTab = statusFilter === 'all';
  const featured = isAllTab ? (filteredLive[0] ?? filteredUpcoming[0] ?? null) : null;
  // The list the featured workshop came from. The card uses this, not its own clock.
  const featuredStatus = filteredLive.length > 0 ? 'live' : 'upcoming';
  const gridWorkshops = [...filteredLive, ...filteredUpcoming, ...filteredPast].filter(
    w => w.id !== featured?.id
  );

  // The subscribe form's place under "All" is decided once per page view, at the first
  // render that has data: on top when nothing is live or upcoming, at the bottom
  // otherwise. A later 30-second re-sort never moves it; only a tab change does.
  if (settledHasNoFeatured === null && !loading && !error) {
    setSettledHasNoFeatured(filteredLive.length === 0 && filteredUpcoming.length === 0);
  }
  const isFormOnTop = isAllTab && settledHasNoFeatured === true && filteredPast.length > 0;
  const recordingCount = filteredPast.filter(
    w => typeof w.videoUrl === 'string' && w.videoUrl.trim() !== ''
  ).length;

  const now = new Date();

  return (
    <>
      <SEOHead
        pathname="/workshops"
        title="Workshops | Lifeline Wellness Institute"
        description="Join our live and upcoming wellness workshops. Expert-led sessions on health transformation, nutrition, detox, and holistic wellbeing."
        keywords={['workshops', 'wellness workshops', 'live workshops', 'health webinars']}
      />

      <PageHero
        title={hero.title}
        subtitle={hero.subtitle}
        description={hero.description}
        backgroundImage={hero.backgroundImage}
        breadcrumbs={[{ label: 'Workshops', href: '/workshops' }]}
        height="short"
      />

      {/* One flex column, so CSS `order` can place the subscribe form under the tabs or after the grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 flex flex-col">
        {/* Filter Bar */}
        <div className="order-1 flex flex-col sm:flex-row sm:items-center gap-4 mb-8">
          {/* Status Tabs */}
          <div className="flex gap-1 bg-gray-100 dark:bg-dark-bg rounded-xl p-1">
            {STATUS_TABS.map(tab => (
              <button
                key={tab.value}
                onClick={() => {
                  setStatusFilter(tab.value);
                  trackWorkshopsFilterApplied(tab.value, tagFilter ? [tagFilter] : []);
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  statusFilter === tab.value
                    ? 'bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text shadow-sm'
                    : 'text-brand-textLight dark:text-dark-textLight hover:text-brand-text dark:hover:text-dark-text'
                }`}
              >
                {tab.label}
                {tab.value === 'live' && live.length > 0 && (
                  <span className="ml-1.5 inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold leading-none rounded-full bg-red-500 text-white">
                    {live.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="order-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <WorkshopCardSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="order-3 text-center py-16">
            <p className="text-red-500 dark:text-red-400 mb-4">{error}</p>
            <button
              onClick={refetch}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-brand-primary text-white hover:bg-brand-primaryDark transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && totalVisible === 0 && (
          <div className="order-3 text-center py-16">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 dark:bg-dark-bg mb-4">
              {statusFilter !== 'all' || tagFilter ? (
                <Search className="w-7 h-7 text-gray-400" />
              ) : (
                <CalendarX className="w-7 h-7 text-gray-400" />
              )}
            </div>
            <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-2">
              {statusFilter !== 'all' || tagFilter ? 'No workshops match your filters' : 'No workshops yet'}
            </h3>
            <p className="text-sm text-brand-textLight dark:text-dark-textLight">
              {statusFilter !== 'all' || tagFilter
                ? 'Try adjusting your filters or check back later.'
                : 'Check back soon for upcoming workshops.'}
            </p>
            {(statusFilter !== 'all' || tagFilter) && (
              <button
                onClick={() => { setStatusFilter('all'); setTagFilter(null); }}
                className="mt-4 text-sm font-medium text-brand-primary dark:text-brand-accent hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* Workshop Sections */}
        {!loading && !error && (
          <div className="order-3 space-y-12">
            {isAllTab ? (
              <>
                {/* Next workshop */}
                {featured && (
                  <WorkshopFeaturedCard key={featured.id} workshop={featured} status={featuredStatus} now={now} />
                )}

                {/* Everything else */}
                {gridWorkshops.length > 0 && (
                  <WorkshopSection title="All workshops" isTitleHidden workshops={gridWorkshops} now={now} />
                )}
              </>
            ) : (
              <>
                {/* Happening Now */}
                {showLive && filteredLive.length > 0 && (
                  <WorkshopSection title="Happening Now" workshops={filteredLive} now={now} />
                )}

                {/* Upcoming */}
                {showUpcoming && filteredUpcoming.length > 0 && (
                  <WorkshopSection title="Upcoming Workshops" workshops={filteredUpcoming} now={now} />
                )}

                {/* Past */}
                {showPast && filteredPast.length > 0 && (
                  <WorkshopSection title="Past Workshops" workshops={filteredPast} now={now} />
                )}
              </>
            )}
          </div>
        )}

        {/* Subscribe form. ONE instance for the whole page view: this element and the div
            around the form keep their place in the tree on every tab and in every state.
            Only their classes and the heading beside the form change, so the typed text
            and the "You're subscribed!" state are never lost. */}
        <div
          className={
            isFormOnTop
              ? 'order-2 mb-12 grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-10 items-center rounded-2xl bg-white dark:bg-dark-bgSecondary shadow-sm border border-gray-200 dark:border-dark-border p-5 lg:p-10'
              : 'order-last w-full max-w-2xl mx-auto pt-12'
          }
        >
          {isFormOnTop && <NotifyCopy recordingCount={recordingCount} />}
          <div className={isFormOnTop ? 'lg:col-span-2' : undefined}>
            <WorkshopSubscribeForm embedded={isFormOnTop} />
          </div>
        </div>
      </section>
    </>
  );
}

interface NotifyCopyProps {
  /** Past workshops that have a recording to watch. */
  recordingCount: number;
}

/** Heading and sentence beside the subscribe form when it leads the "All" tab. */
function NotifyCopy({ recordingCount }: NotifyCopyProps) {
  const recordingsNote =
    recordingCount === 0 ? '' :
    recordingCount === 1 ? ' Until then, 1 past workshop is ready to watch below.' :
    ` Until then, ${recordingCount} past workshops are ready to watch below.`;

  return (
    <div className="lg:col-span-3">
      <h2 className="text-2xl lg:text-3xl font-bold text-brand-text dark:text-dark-text">The next workshop is being scheduled</h2>
      <p className="mt-3 text-base text-brand-textLight dark:text-dark-textLight">
        {`Leave your details and we'll send you the date as soon as it's set.${recordingsNote}`}
      </p>
    </div>
  );
}

interface SectionProps {
  title: string;
  /** Keeps the heading for screen readers only. The merged "All" grid has no visible title. */
  isTitleHidden?: boolean;
  workshops: import('@/types/workshop').Workshop[];
  now: Date;
}

/** A phone shows this many cards of a list first (styles/pages.css), the rest after a tap on the button under them. */
const FIRST_ON_PHONE = 6;

function WorkshopSection({ title, isTitleHidden = false, workshops, now }: SectionProps) {
  const [isFolded, setIsFolded] = useState(true);
  const list = useRef<HTMLDivElement>(null);
  const unfold = () => {
    // The button goes away, so the keyboard goes on at the first card that was hidden.
    flushSync(() => setIsFolded(false));
    list.current?.children[FIRST_ON_PHONE]?.querySelector('a')?.focus({ preventScroll: true });
  };
  return (
    <div>
      <h2 className={isTitleHidden ? 'sr-only' : 'text-xl font-bold text-brand-text dark:text-dark-text mb-6'}>{title}</h2>
      <div ref={list} className={`${isFolded ? 'phone-fold ' : ''}grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`}>
        {workshops.map((workshop, i) => (
          <motion.div
            key={workshop.id}
            className="flex"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            // Capped, so the last cards of a long grid do not wait more than 0.6s.
            transition={{ duration: 0.3, delay: Math.min(i, 12) * 0.05 }}
          >
            <WorkshopCard workshop={workshop} now={now} />
          </motion.div>
        ))}
      </div>
      {isFolded && workshops.length > FIRST_ON_PHONE && (
        <button type="button" onClick={unfold} className="btn btn--ghost w-full mt-6">Show all workshops</button>
      )}
    </div>
  );
}
