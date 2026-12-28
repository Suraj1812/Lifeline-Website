import { useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Clock, ArrowRight } from 'lucide-react';
import SEOHead from '@/components/seo/SEOHead';
import WorkshopRegistrationForm from '@/components/workshops/WorkshopRegistrationForm';
import { useWorkshopById } from '@/hooks/useWorkshops';
import {
  computeWorkshopStatus,
  formatWorkshopDateTime,
  getTimezoneLabel,
  getWorkshopHosts,
  formatHostNames,
  buildMetaDescription,
} from '@/utils/workshopStatus';
import { WorkshopTextProvider, spanishWhenText } from '@/components/workshops/WorkshopTextContext';
import { WORKSHOP_TEXT, toWorkshopLanguage } from '@/functions/src/shared/workshopText';

export default function WorkshopRegisterPage() {
  const { workshopId } = useParams<{ workshopId: string }>();
  const { workshop, loading, error } = useWorkshopById(workshopId);
  const [regCount, setRegCount] = useState<number | null>(null);

  const handleRegistered = useCallback(() => {
    setRegCount(prev => (prev ?? workshop?.registeredCount ?? 0) + 1);
  }, [workshop?.registeredCount]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-10 h-10 border-4 border-green-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !workshop) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 text-center">
        {/* Both languages: the workshop's language is unknown here (same as the detail page). */}
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          {error ? 'Algo salió mal · Something went wrong' : 'Taller no encontrado · Workshop not found'}
        </h1>
        <p className="text-gray-500 mb-6">
          {error || 'Este taller no existe o fue retirado. · This workshop doesn’t exist or has been removed.'}
        </p>
        <Link
          to="/workshops"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-green-600 text-white hover:bg-green-700 transition-colors"
        >
          Ver talleres · Browse Workshops
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const status = computeWorkshopStatus(workshop, new Date());
  const lang = toWorkshopLanguage(workshop.language);
  const t = WORKSHOP_TEXT[lang];
  const tz = getTimezoneLabel();
  const hosts = getWorkshopHosts(workshop);
  const displayRegCount = regCount ?? workshop.registeredCount;
  const isFull = workshop.maxCapacity ? displayRegCount >= workshop.maxCapacity : false;
  const isPast = status === 'past';
  const showForm = status === 'upcoming' && !isFull;

  return (
    <WorkshopTextProvider language={workshop.language}>
      <SEOHead
        title={`Register: ${workshop.title} | Lifeline Wellness`}
        description={buildMetaDescription(workshop.shortDescription || workshop.description)}
        image={workshop.thumbnailUrl}
        pathname={`/workshops/${workshop.id}/register`}
      />

      <div className="min-h-screen bg-gray-50" lang={lang === 'es' ? 'es' : undefined}>
        {/* Hero */}
        <section className="relative bg-gray-900 text-white overflow-hidden">
          {workshop.thumbnailUrl && (
            <img
              src={workshop.thumbnailUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-cover opacity-25"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-gray-900/60 via-gray-900/80 to-gray-900" />

          <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20 pb-24 sm:pb-32 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              {hosts.length > 0 && (
                <p className="text-green-400 text-sm font-medium mb-3 tracking-wide uppercase">
                  {t.register.with(formatHostNames(workshop))}
                </p>
              )}
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight">
                {workshop.title}
              </h1>
              {workshop.shortDescription && (
                <p className="mt-4 text-lg text-white/75 max-w-xl mx-auto">
                  {workshop.shortDescription}
                </p>
              )}
            </motion.div>

            {/* Info pills */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm text-sm text-white/90">
                <Calendar className="w-4 h-4" />
                {lang === 'es' ? spanishWhenText(workshop.scheduledDate) : formatWorkshopDateTime(workshop.scheduledDate)}
              </span>
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm text-sm text-white/90">
                <Clock className="w-4 h-4" />
                {t.register.min(workshop.durationMinutes)}
              </span>
{}
            </motion.div>
          </div>
        </section>

        {/* Form Card */}
        <div className="max-w-lg mx-auto px-4 sm:px-6 -mt-16 relative z-10 pb-16">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8"
          >
            {isPast ? (
              <div className="text-center py-4">
                <p className="text-lg font-semibold text-gray-900 mb-2">{t.register.endedTitle}</p>
                <p className="text-gray-500 text-sm mb-6">{t.register.endedDetail}</p>
                {workshop.videoUrl && (
                  <a
                    href={workshop.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-green-600 text-white hover:bg-green-700 transition-colors"
                  >
                    {t.ctaWatchRecording}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                )}
                <Link
                  to="/workshops"
                  className="block mt-4 text-sm text-green-600 hover:text-green-700"
                >
                  {t.register.browseUpcoming}
                </Link>
              </div>
            ) : isFull ? (
              <div className="text-center py-4">
                <p className="text-lg font-semibold text-gray-900 mb-2">{t.form.full}</p>
                <p className="text-gray-500 text-sm mb-6">
                  {t.form.fullDetail(workshop.maxCapacity ?? 0)}
                </p>
                <Link
                  to="/workshops"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-green-600 text-white hover:bg-green-700 transition-colors"
                >
                  {t.register.browseOther}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : showForm ? (
              <WorkshopRegistrationForm
                workshop={{ ...workshop, registeredCount: displayRegCount }}
                onRegistered={handleRegistered}
              />
            ) : (
              <div className="text-center py-4">
                <p className="text-lg font-semibold text-gray-900 mb-2">{t.register.liveTitle}</p>
                <p className="text-gray-500 text-sm">{t.register.liveDetail}</p>
                {workshop.meetingLink && (
                  <a
                    href={workshop.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-xl text-sm font-medium bg-green-600 text-white hover:bg-green-700 transition-colors"
                  >
                    {t.ctaJoinLive}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                )}
              </div>
            )}
          </motion.div>

          {/* Desktop info sidebar content (below card on standalone page) */}
          {showForm && hosts.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="mt-6 flex items-center justify-center gap-3 text-sm text-gray-500"
            >
              <div className="flex items-center flex-shrink-0">
                {hosts.map((host, i) => (
                  host.avatarUrl ? (
                    <img
                      key={`${host.name}-${i}`}
                      src={host.avatarUrl}
                      alt=""
                      className={`w-8 h-8 rounded-full object-cover ${i > 0 ? '-ml-2 ring-2 ring-white' : ''}`}
                    />
                  ) : (
                    <div
                      key={`${host.name}-${i}`}
                      className={`w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-semibold text-xs ${i > 0 ? '-ml-2 ring-2 ring-white' : ''}`}
                    >
                      {host.name.charAt(0)}
                    </div>
                  )
                ))}
              </div>
              <span>
                {t.register.hostedBy('')}<strong className="text-gray-700">{formatHostNames(workshop)}</strong>
                {hosts.length === 1 && workshop.instructor.title && ` — ${workshop.instructor.title}`}
              </span>
            </motion.div>
          )}
        </div>

        {/* Footer */}
        <footer className="border-t border-gray-200 bg-white py-6 text-center">
          <Link to="/" className="text-sm text-gray-400 hover:text-green-600 transition-colors">
            Lifeline Wellness Institute
          </Link>
          {/* Spanish pages name the time zone in the date itself (hora del centro). */}
          {tz && lang !== 'es' && <p className="text-xs text-gray-300 mt-1">{t.register.timesShownIn(tz)}</p>}
        </footer>
      </div>
    </WorkshopTextProvider>
  );
}
