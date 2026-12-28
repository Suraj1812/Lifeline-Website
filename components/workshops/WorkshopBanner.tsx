import { useState, useEffect, useMemo } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useWorkshops } from '@/hooks/useWorkshops';
import { computeWorkshopStatus, formatWorkshopDateTime, getTimezoneLabel } from '@/utils/workshopStatus';
import WorkshopStatusBadge from './WorkshopStatusBadge';
import { isQuietPage } from '@/utils/quietPages';
import { usePageOpen } from '@/hooks/usePageLoading';
import { lightPhoto } from '@/utils/lightPhoto';

const DISMISS_KEY = 'workshop_banner_dismissed';
const SHOW_DELAY_MS = 700;
/** Pages with their main buttons at the bottom left of the hero, where this card would cover them. */
const PAGES_WITH_HERO_BUTTONS = /^\/($|programs($|\/)|health\/|app($|\/))/;

export default function WorkshopBanner() {
  const { live, upcoming, past, loading } = useWorkshops();
  const location = useLocation();
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(DISMISS_KEY) === 'true');
  const [delayPassed, setDelayPassed] = useState(false);
  const isPageOpen = usePageOpen();
  const hasHeroButtons = PAGES_WITH_HERO_BUTTONS.test(location.pathname);
  const [isPastHero, setIsPastHero] = useState(false);
  const [isAtFooter, setIsAtFooter] = useState(false);

  // Brief delay before showing the card for a polished entrance
  useEffect(() => {
    if (!isPageOpen) return;
    const timer = setTimeout(() => setDelayPassed(true), SHOW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isPageOpen]);

  // On those pages the card waits until the visitor has scrolled past the hero. The home page hero has its own
  // workshop line (components/hero/HeroWorkshopLine.tsx).
  useEffect(() => {
    if (!hasHeroButtons) return;
    const onScroll = () => setIsPastHero(window.scrollY > window.innerHeight * 0.6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [hasHeroButtons, location.pathname]);

  // At the end of the page the card would lie over the footer's giving and language rows, so it steps aside there.
  useEffect(() => {
    const footer = document.querySelector('.site-foot');
    if (!footer) return;
    const watcher = new IntersectionObserver(([entry]) => setIsAtFooter(entry.isIntersecting), { rootMargin: '0px 0px -45% 0px' });
    watcher.observe(footer);
    return () => watcher.disconnect();
  }, [location.pathname]);

  // Pick the best workshop to feature: first live, else next upcoming (no past fallback)
  const featured = useMemo(() => {
    if (live.length > 0) return live[0];
    if (upcoming.length > 0) return upcoming[0];
    return null;
  }, [live, upcoming, past]);

  const status = featured ? computeWorkshopStatus(featured) : null;
  const isLive = status === 'live';

  // Hide on workshop pages, when dismissed, or when nothing to show
  const isWorkshopPage = location.pathname.startsWith('/workshops');
  // In the store and at the checkout the card would lie over the categories, the cart bar and the form.
  const isBuying = /^\/(checkout|store)(\/|$)/.test(location.pathname);
  const isVisible = !isWorkshopPage && !isBuying && !isQuietPage(location.pathname) && !dismissed && !loading && !!featured && delayPassed && !isAtFooter && (!hasHeroButtons || isPastHero);

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem(DISMISS_KEY, 'true');
  };

  const tz = getTimezoneLabel();

  // Determine CTA — always links to detail page
  const ctaElement = (() => {
    if (!featured) return null;

    const baseClasses = 'flex items-center justify-center gap-1.5 w-full px-4 py-2 rounded-lg text-sm font-semibold transition-colors';
    const label = isLive ? 'Join Now' : status === 'upcoming' ? 'Register' : 'View Details';
    const colorClass = isLive ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-teal-600 text-white hover:bg-teal-700';

    return (
      <Link
        to={`/workshops/${featured.id}`}
        className={`${baseClasses} ${colorClass}`}
      >
        {label}
      </Link>
    );
  })();

  return (
    <AnimatePresence>
      {isVisible && featured && status && (
        <motion.div
          initial={{ x: -100, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -100, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          className="ws-pop hidden md:flex fixed bottom-6 left-4 z-40 bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-2xl border border-brand-text/10 dark:border-dark-border overflow-hidden"
        >
          {/* Dismiss button */}
          <button
            onClick={handleDismiss}
            className="ws-pop-close"
            aria-label="Dismiss workshop banner"
          >
            <X size={18} aria-hidden="true" />
          </button>

          {/* Workshop image, whole, and its status */}
          <div className="ws-pop-poster">
            {featured.thumbnailUrl ? (
              <img
                src={lightPhoto(featured.thumbnailUrl)}
                alt={featured.title}
              />
            ) : (
              <div className={`h-24 rounded-lg ${isLive ? 'bg-red-600' : 'bg-teal-700'}`} />
            )}
            <WorkshopStatusBadge status={status} />
          </div>

          {/* Content */}
          <div className="ws-pop-text">
            <h3 className="font-bold text-brand-text dark:text-dark-text">
              {featured.title}
            </h3>

            <p className="text-brand-textLight dark:text-dark-textLight">
              {formatWorkshopDateTime(featured.scheduledDate)}
              {tz && ` (${tz})`}
            </p>

            {ctaElement}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
