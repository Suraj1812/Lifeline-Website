/**
 * The pre-redesign workshop detail page, preserved verbatim behind the
 * `new_workshop_page` feature flag.
 *
 * This file is an exact copy of pages/WorkshopDetailPage.tsx as it stood before the
 * redesign, with only the component renamed. Do not edit it — it exists so that
 * flipping the flag off restores today's behaviour provably rather than
 * approximately. Delete it, and the flag, once the new page has soaked.
 */
import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Calendar, Clock, ArrowLeft, Share2, ExternalLink, ChevronRight, Home } from 'lucide-react';
import { motion } from 'framer-motion';
import SEOHead from '@/components/seo/SEOHead';
import WorkshopStatusBadge from '@/components/workshops/WorkshopStatusBadge';
import WorkshopRegistrationForm from '@/components/workshops/WorkshopRegistrationForm';
import { useWorkshopById } from '@/hooks/useWorkshops';
import {
  computeWorkshopStatus,
  formatWorkshopDateTime,
  getTimezoneLabel,
  getWorkshopEndTime,
  getWorkshopHosts,
  buildMetaDescription,
} from '@/utils/workshopStatus';
import type { WorkshopStatus } from '@/types/workshop';
import { trackWorkshopRegisterClicked } from '@/services/analytics';

export default function WorkshopDetailPageLegacy() {
  const { workshopId } = useParams<{ workshopId: string }>();
  const { workshop, loading, error } = useWorkshopById(workshopId);
  const [now, setNow] = useState(() => new Date());
  const [shareSuccess, setShareSuccess] = useState(false);
  const [regCount, setRegCount] = useState<number | null>(null);
  const handleRegistered = useCallback(() => {
    // Optimistically update the registration count shown in the sidebar
    setRegCount(prev => (prev ?? workshop?.registeredCount ?? 0) + 1);
  }, [workshop?.registeredCount]);

  // 30s interval for status recomputation
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const status: WorkshopStatus | null = workshop ? computeWorkshopStatus(workshop, now) : null;
  const tz = getTimezoneLabel();

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: workshop?.title, url });
      } catch { /* user cancelled */ }
    } else {
      await navigator.clipboard.writeText(url);
      setShareSuccess(true);
      setTimeout(() => setShareSuccess(false), 2000);
    }
  };

  // Loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-bg dark:bg-dark-bg">
        <div className="w-12 h-12 border-4 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Error / Not Found
  if (error || !workshop) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-brand-bg dark:bg-dark-bg px-4 text-center">
        <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text mb-2">
          {error ? 'Something went wrong' : 'Workshop not found'}
        </h1>
        <p className="text-brand-textLight dark:text-dark-textLight mb-6">
          {error || "The workshop you're looking for doesn't exist or has been removed."}
        </p>
        <Link
          to="/workshops"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-brand-primary text-white hover:bg-brand-primaryDark transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Workshops
        </Link>
      </div>
    );
  }

  const endTime = getWorkshopEndTime(workshop);
  const hosts = getWorkshopHosts(workshop);

  const displayRegCount = regCount ?? workshop.registeredCount;

  function getCTAProps() {
    if (status === 'live' && workshop!.meetingLink) {
      return { label: 'Join Live', href: workshop!.meetingLink, external: true, variant: 'green' as const };
    }
    if (status === 'past' && workshop!.videoUrl) {
      return { label: 'Watch Recording', href: workshop!.videoUrl, external: true, variant: 'outline' as const };
    }
    return null;
  }

  const cta = getCTAProps();
  const showRegistrationForm = status === 'upcoming';

  const ctaVariantClasses = {
    green: 'bg-green-600 hover:bg-green-700 text-white',
    primary: 'bg-brand-primary hover:bg-brand-primaryDark text-white',
    outline: 'border border-brand-primary text-brand-primary hover:bg-brand-primary/10 dark:border-brand-accent dark:text-brand-accent dark:hover:bg-brand-accent/10',
  };

  return (
    <>
      <SEOHead
        title={`${workshop.title} | Workshops | Lifeline Wellness Institute`}
        description={buildMetaDescription(workshop.shortDescription || workshop.description)}
        image={workshop.thumbnailUrl}
        pathname={`/workshops/${workshop.id}`}
      />

      {/* Hero Banner */}
      <section className="relative bg-gray-900 text-white overflow-hidden">
        {workshop.thumbnailUrl && (
          <img
            src={workshop.thumbnailUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-gray-900/70 to-gray-900/40" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-12">
          {/* Breadcrumbs */}
          <nav className="flex items-center gap-2 text-sm text-white/60 mb-6">
            <Link to="/" className="hover:text-white transition-colors"><Home className="w-4 h-4" /></Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link to="/workshops" className="hover:text-white transition-colors">Workshops</Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-white/90 truncate max-w-[200px]">{workshop.title}</span>
          </nav>

          {status && <WorkshopStatusBadge status={status} className="mb-4" />}

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl sm:text-4xl lg:text-5xl font-bold max-w-3xl"
          >
            {workshop.title}
          </motion.h1>

          {workshop.shortDescription && (
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="mt-4 text-lg text-white/80 max-w-2xl"
            >
              {workshop.shortDescription}
            </motion.p>
          )}
        </div>
      </section>

      {/* Main Content — single centered column */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        {/* Info Card */}
        <div className="p-6 rounded-2xl bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border shadow-sm space-y-5">
          {/* Date/Time */}
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="w-5 h-5 text-brand-primary dark:text-brand-accent shrink-0" />
              <div>
                <p className="font-medium text-brand-text dark:text-dark-text">
                  {formatWorkshopDateTime(workshop.scheduledDate)}
                </p>
                {tz && <p className="text-xs text-brand-textLight dark:text-dark-textLight">{tz}</p>}
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <Clock className="w-5 h-5 text-brand-primary dark:text-brand-accent shrink-0" />
              <div>
                <p className="font-medium text-brand-text dark:text-dark-text">{workshop.durationMinutes} minutes</p>
                <p className="text-xs text-brand-textLight dark:text-dark-textLight">
                  Ends at {new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).format(endTime)}
                </p>
              </div>
            </div>
          </div>

          {/* Registration form for upcoming workshops */}
          {showRegistrationForm && (
            <WorkshopRegistrationForm workshop={{ ...workshop, registeredCount: displayRegCount }} onRegistered={handleRegistered} />
          )}

          {/* CTA for live/past */}
          {cta && (
            <a
              href={cta.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (status === 'live') {
                  trackWorkshopRegisterClicked(workshop.id, workshop.title, 'detail');
                }
              }}
              className={`w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition-colors ${ctaVariantClasses[cta.variant]}`}
            >
              {cta.label}
              <ExternalLink className="w-4 h-4" />
            </a>
          )}

          {/* Share */}
          <button
            onClick={handleShare}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-gray-200 dark:border-dark-border text-brand-textLight dark:text-dark-textLight hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
          >
            <Share2 className="w-4 h-4" />
            {shareSuccess ? 'Link copied!' : 'Share'}
          </button>
        </div>

        {/* About */}
        {workshop.description.trim() && (
          <div>
            <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-3">About This Workshop</h3>
            <p className="text-sm leading-relaxed text-brand-textLight dark:text-dark-textLight whitespace-pre-line">
              {workshop.description}
            </p>
          </div>
        )}

        {/* Hosts */}
        <div className="p-6 rounded-2xl bg-gray-50 dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border">
          <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-4">
            {hosts.length > 1 ? 'Hosts' : 'Host'}
          </h3>
          <div className="space-y-6">
            {hosts.map((host, i) => (
              <div
                key={`${host.name}-${i}`}
                className={`flex items-start gap-4 ${i > 0 ? 'pt-6 border-t border-gray-200 dark:border-dark-border' : ''}`}
              >
                {host.avatarUrl ? (
                  <img
                    src={host.avatarUrl}
                    alt={host.name}
                    className="w-14 h-14 rounded-full object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-brand-primary/10 dark:bg-brand-accent/10 flex items-center justify-center text-xl font-semibold text-brand-primary dark:text-brand-accent flex-shrink-0">
                    {host.name.charAt(0)}
                  </div>
                )}
                <div>
                  <p className="font-semibold text-brand-text dark:text-dark-text">{host.name}</p>
                  {host.title && (
                    <p className="text-sm text-brand-textLight dark:text-dark-textLight">{host.title}</p>
                  )}
                  {host.bio && (
                    <p className="mt-2 text-sm text-brand-textLight dark:text-dark-textLight whitespace-pre-line">{host.bio}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tags */}
        {workshop.tags.length > 0 && (
          <div>
            <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-3">Topics</h3>
            <div className="flex flex-wrap gap-2">
              {workshop.tags.map(tag => (
                <span
                  key={tag}
                  className="px-3 py-1.5 text-sm rounded-full bg-gray-100 dark:bg-dark-bg text-brand-textLight dark:text-dark-textLight"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Back */}
        <Link
          to="/workshops"
          className="inline-flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight hover:text-brand-text dark:hover:text-dark-text transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          All Workshops
        </Link>
      </section>

      {/* Mobile Sticky Bottom CTA (live/past only — upcoming uses inline form) */}
      {cta && (
        <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white dark:bg-dark-bgSecondary border-t border-gray-200 dark:border-dark-border px-4 py-3 safe-area-bottom">
          <a
            href={cta.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition-colors ${ctaVariantClasses[cta.variant]}`}
          >
            {cta.label}
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      )}
    </>
  );
}
