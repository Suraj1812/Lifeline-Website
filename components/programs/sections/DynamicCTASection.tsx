import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Calendar, Phone, CreditCard, Loader2, MapPin } from "lucide-react";
import MotionInView from '../../MotionInView';
import { useNavigate } from "react-router-dom";
import { Program, EnrollmentConfig } from "../../../types/program";
import { ProgramSchedule } from "../../../types/programSchedule";
import { firestoreSchedulesApi } from "../../../services/firestoreSchedules";
import { bufferEvent } from "@/services/journeyEventBuffer";
import { trackProgramEnrollCtaClicked } from "@/services/analytics";
import { useKyhCampDates, groupKyhCamps, campRowsByEvent } from "../../../hooks/useKyhCampDates";
import { useProgramSchedule } from "@/hooks/useProgramSchedule";
import { formatNextBatchSentence } from "@/utils/programSchedule";
import { formatCampDateRanges } from "@/utils/campDates";
import { useAutoSale } from "@/hooks/useAutoSale";
import StayCTA from "@/components/programs/sections/StayCTA";
import ProgramCrossLinkLine from "@/components/programs/ProgramCrossLinkLine";
import { formatSaleDollars, parseDollarString, programSalePrice, residentialSaleLine } from "@/utils/programSale";
import { useHoldPage } from "@/hooks/usePageLoading";

interface DynamicCTASectionProps {
  program: Program;
  sectionStyle?: 'dark' | 'primary' | 'accent' | 'warm' | 'cream';
}

const themes: Record<string, { bg: string; text: string; subtext: string; primaryBtn: string; secondaryBtn: string; badge: string }> = {
  dark: {
    bg: "bg-brand-text dark:bg-dark-bgTertiary",
    text: "text-white",
    subtext: "text-white/70",
    primaryBtn: "bg-brand-accent text-brand-text hover:bg-brand-accent/90",
    secondaryBtn: "bg-white/10 text-white border border-white/20 hover:bg-white/20",
    badge: "bg-white/10 text-white",
  },
  primary: {
    bg: "bg-brand-primary dark:bg-brand-primaryDark",
    text: "text-white",
    subtext: "text-white/80",
    primaryBtn: "bg-white text-brand-primary hover:bg-brand-primaryLight",
    secondaryBtn: "bg-white/10 text-white border border-white/20 hover:bg-white/20",
    badge: "bg-white/20 text-white",
  },
  accent: {
    bg: "bg-brand-accent dark:bg-brand-accent",
    text: "text-brand-text dark:text-brand-text",
    subtext: "text-brand-text/70",
    primaryBtn: "bg-brand-primary text-white hover:bg-brand-primaryDark",
    secondaryBtn: "bg-brand-text/10 text-brand-text border border-brand-text/20 hover:bg-brand-text/20",
    badge: "bg-brand-text/10 text-brand-text",
  },
  warm: {
    bg: "bg-brand-secondary dark:bg-brand-secondary",
    text: "text-white",
    subtext: "text-white/80",
    primaryBtn: "bg-white text-brand-secondary hover:bg-brand-secondaryLight",
    secondaryBtn: "bg-white/10 text-white border border-white/20 hover:bg-white/20",
    badge: "bg-white/20 text-white",
  },
  cream: {
    bg: "bg-brand-primaryLight dark:bg-dark-primaryLight",
    text: "text-brand-text dark:text-dark-text",
    subtext: "text-brand-textLight dark:text-dark-textLight",
    primaryBtn: "bg-brand-primary text-white hover:bg-brand-primaryDark",
    secondaryBtn: "bg-brand-text/10 text-brand-text dark:text-dark-text border border-brand-text/20 dark:border-dark-border hover:bg-brand-text/20",
    badge: "bg-brand-text/10 text-brand-text",
  },
};

// Parse ISO date string to Date object in local timezone
function parseISODate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(dateStr: string): string {
  const date = parseISODate(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

// Contact-based CTA (Talk to Us)
function ContactCTA({
  program,
  theme,
  config
}: {
  program: Program;
  theme: typeof themes.primary;
  config: EnrollmentConfig;
}) {
  const buttonText = config.contactButtonText || 'Talk to Us';

  return (
    <div className="text-center">
      <h2 className={`text-2xl md:text-3xl font-serif font-bold mb-3 ${theme.text}`}>
        Ready to Transform Your Life?
      </h2>
      <p className={`mb-6 max-w-2xl mx-auto ${theme.subtext}`}>
        Connect with our team to learn more about {program.name} and find the perfect time for your transformation journey.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <motion.a
          href="/contact"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.98 }}
          className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold shadow-lg transition-all ${theme.primaryBtn}`}
        >
          <Phone className="w-4 h-4" />
          {buttonText}
        </motion.a>
      </div>
    </div>
  );
}

// Scheduled CTA with upcoming dates - falls back to enquiry when no dates available
function ScheduledCTA({
  program,
  theme,
  config
}: {
  program: Program;
  theme: typeof themes.primary;
  config: EnrollmentConfig;
}) {
  const [schedules, setSchedules] = useState<ProgramSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSchedules = async () => {
      try {
        const maxDates = config.maxDatesToShow || 3;
        // Query by slug first (what ScheduleForm saves), fall back to id
        const programIdentifier = program.slug || program.id;
        const upcoming = await firestoreSchedulesApi.getUpcomingByProgram(programIdentifier, maxDates);
        setSchedules(upcoming);
      } catch (error) {
        console.error('Error fetching schedules:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchSchedules();
  }, [program.id, config.maxDatesToShow]);

  const handleRegister = (scheduleId: string) => {
    bufferEvent('cta_clicked', {
      metadata: { programSlug: program.slug, ctaType: 'register_schedule', scheduleId, pageUrl: window.location.href },
    });
    // GA4: program_enroll_cta_clicked (taxonomy §3.3)
    trackProgramEnrollCtaClicked(program.slug, program.name, 'section');
    // Navigate to enrollment page with schedule ID for payment
    navigate(`/programs/${program.slug}/enroll?scheduleId=${scheduleId}`);
  };

  // Show loading state
  if (loading) {
    return (
      <div className="text-center">
        <div className="flex justify-center py-8">
          <Loader2 className={`w-6 h-6 animate-spin ${theme.subtext}`} />
        </div>
      </div>
    );
  }

  // No schedules available - show enquiry CTA instead
  if (schedules.length === 0) {
    return (
      <div className="text-center">
        <h2 className={`text-2xl md:text-3xl font-serif font-bold mb-3 ${theme.text}`}>
          Interested in {program.name}?
        </h2>
        <p className={`mb-6 max-w-2xl mx-auto ${theme.subtext}`}>
          New sessions are being scheduled. Enquire now to be notified when dates are available and to learn more about the program.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <motion.a
            href="/contact"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold shadow-lg transition-all ${theme.primaryBtn}`}
          >
            <Phone className="w-4 h-4" />
            Enquire Now
          </motion.a>
        </div>
      </div>
    );
  }

  // Schedules available - show schedule list with registration
  return (
    <div className="text-center">
      <h2 className={`text-2xl md:text-3xl font-serif font-bold mb-3 ${theme.text}`}>
        Join an Upcoming Session
      </h2>
      <p className={`mb-6 max-w-2xl mx-auto ${theme.subtext}`}>
        Choose a date that works best for you and begin your transformation journey.
      </p>

      <div className="max-w-xl mx-auto mb-6">
        <div className="space-y-3">
          {schedules.map((schedule) => (
            <div
              key={schedule.id}
              className={`flex items-center justify-between p-4 rounded-xl ${theme.badge} backdrop-blur-sm`}
            >
              <div className="flex items-center gap-3">
                <Calendar className="w-5 h-5" />
                <div className="text-left">
                  <p className={`font-medium ${theme.text}`}>
                    {formatDate(schedule.startDate)} - {formatDate(schedule.endDate)}
                  </p>
                  {schedule.location && (
                    <p className={`text-sm flex items-center gap-1 ${theme.subtext}`}>
                      <MapPin className="w-3 h-3" />
                      {schedule.location}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                {schedule.capacity > 0 && (
                  <span className={`text-sm ${theme.subtext}`}>
                    {schedule.capacity - schedule.enrolledCount} spots left
                  </span>
                )}
                <motion.button
                  onClick={() => handleRegister(schedule.id)}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  className={`px-4 py-2 rounded-full text-sm font-semibold ${theme.primaryBtn}`}
                >
                  Register
                </motion.button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <motion.a
          href="/contact"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.98 }}
          className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold transition-all ${theme.secondaryBtn}`}
        >
          <Phone className="w-4 h-4" />
          Have Questions?
        </motion.a>
      </div>
    </div>
  );
}

// Payment CTA (Stripe checkout)
function PaymentCTA({
  program,
  theme,
  config
}: {
  program: Program;
  theme: typeof themes.primary;
  config: EnrollmentConfig;
}) {
  const navigate = useNavigate();
  const buttonText = config.paymentButtonText || 'Enroll Now';
  const price = config.priceInCents ? formatPrice(config.priceInCents) : program.price;
  // A program with schedule text names its next batch here, not "at your own pace".
  const scheduleInfo = useProgramSchedule();
  // The automatic sale (utils/programSale.ts): on 30 Nov the price the checkout charges.
  const { phase: salePhase } = useAutoSale();
  const sale = programSalePrice(
    {
      type: program.type,
      slug: program.slug,
      name: program.name,
      price: (config.priceInCents ? config.priceInCents / 100 : parseDollarString(program.price)) ?? 0,
    },
    salePhase,
  );

  const handleEnroll = () => {
    bufferEvent('cta_clicked', {
      metadata: { programSlug: program.slug, ctaType: 'enroll_now', pageUrl: window.location.href },
    });
    // GA4: program_enroll_cta_clicked (taxonomy §3.3)
    trackProgramEnrollCtaClicked(program.slug, program.name, 'pricing');
    navigate(`/programs/${program.slug}/enroll`);
  };

  return (
    <div className="text-center">
      <h2 className={`text-2xl md:text-3xl font-serif font-bold mb-3 ${theme.text}`}>
        Start Your Journey Today
      </h2>
      <p className={`mb-4 max-w-2xl mx-auto ${theme.subtext}`}>
        {scheduleInfo ? (
          <>
            Join {program.name}.{' '}
            {scheduleInfo.nextBatch
              ? formatNextBatchSentence(scheduleInfo.nextBatch, scheduleInfo.todayKey)
              : `${scheduleInfo.text}.`}
          </>
        ) : (
          <>Get instant access to {program.name} and begin your transformation at your own pace.</>
        )}
      </p>

      {price && (
        <div className={`mb-6 ${theme.text}`}>
          <span className="text-3xl font-bold">{sale ? formatSaleDollars(sale.sale) : price}</span>
          {sale ? (
            <>
              <span className={`ml-2 text-lg line-through ${theme.subtext}`}>
                {price}
              </span>
              <span className="ml-2 inline-block align-middle px-2 py-0.5 bg-red-600 text-white text-sm font-semibold rounded-full">
                {sale.label}
              </span>
              {program.type === 'residential' && (
                <p className="mt-2 text-sm font-medium">{residentialSaleLine(program)}</p>
              )}
            </>
          ) : program.originalPrice && (
            <span className={`ml-2 text-lg line-through ${theme.subtext}`}>
              {program.originalPrice}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        <motion.button
          onClick={handleEnroll}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.98 }}
          className={`inline-flex items-center gap-2 px-8 py-3 rounded-full font-semibold shadow-lg transition-all ${theme.primaryBtn}`}
        >
          <CreditCard className="w-4 h-4" />
          {buttonText}
          <ArrowRight className="w-4 h-4" />
        </motion.button>
        <motion.a
          href="/contact"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.98 }}
          className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold transition-all ${theme.secondaryBtn}`}
        >
          Have Questions?
        </motion.a>
      </div>

      <p className={`mt-4 text-sm ${theme.subtext}`}>
        Secure payment powered by Stripe
      </p>
      <ProgramCrossLinkLine program={program} className={theme.text} />
    </div>
  );
}

// KYH Booking CTA - Show upcoming camp dates with booking links
function KyhBookingCTA({
  program,
  theme,
  config
}: {
  program: Program;
  theme: typeof themes.primary;
  config: EnrollmentConfig;
}) {
  const { camps, loading } = useKyhCampDates();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="text-center">
        <div className="flex justify-center py-8">
          <Loader2 className={`w-6 h-6 animate-spin ${theme.subtext}`} />
        </div>
      </div>
    );
  }

  if (camps.length === 0) {
    return (
      <div className="text-center">
        <h2 className={`text-2xl md:text-3xl font-serif font-bold mb-3 ${theme.text}`}>
          Interested in {program.name}?
        </h2>
        <p className={`mb-6 max-w-2xl mx-auto ${theme.subtext}`}>
          New camps are being scheduled. Enquire now to be notified when dates are available.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <motion.a
            href="/contact"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold shadow-lg transition-all ${theme.primaryBtn}`}
          >
            <Phone className="w-4 h-4" />
            Enquire Now
          </motion.a>
        </div>
      </div>
    );
  }

  // One card per camp event (care partner + venue), its dates as ranges, one Book button.
  const displayCards = groupKyhCamps(camps)
    .flatMap((group) => campRowsByEvent(group.camps).map((row) => ({ group, row })))
    .slice(0, 3);

  return (
    <div className="text-center">
      <h2 className={`text-2xl md:text-3xl font-serif font-bold mb-3 ${theme.text}`}>
        Book a KYH Assessment
      </h2>
      <p className={`mb-6 max-w-2xl mx-auto ${theme.subtext}`}>
        Choose a location and date that works for you.
      </p>

      <div className="max-w-xl mx-auto mb-6">
        <div className="space-y-3">
          {displayCards.map(({ group, row }) => (
            <div
              key={row.eventTypeId}
              className={`flex items-center justify-between gap-4 p-4 rounded-xl ${theme.badge} backdrop-blur-sm`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {group.cpAvatarUrl ? (
                    <img src={group.cpAvatarUrl} alt={group.cpDisplayName} className="w-full h-full object-cover" />
                  ) : (
                    <span className={`text-sm font-bold ${theme.text}`}>{group.cpDisplayName.charAt(0)}</span>
                  )}
                </div>
                <div className="text-left min-w-0">
                  <p className={`font-medium ${theme.text}`}>
                    {group.cpDisplayName}
                  </p>
                  <p className={`text-sm flex items-start gap-1 ${theme.subtext}`}>
                    <MapPin className="w-3 h-3 mt-1 flex-shrink-0" />
                    <span>{group.location}</span>
                  </p>
                  <p className={`text-sm flex items-start gap-1 ${theme.subtext}`}>
                    <Calendar className="w-3 h-3 mt-1 flex-shrink-0" />
                    <span>Camp dates: {formatCampDateRanges(row.dates)}</span>
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 flex-shrink-0">
                {group.price != null && (
                  <span className={`font-semibold ${theme.text}`}>
                    {group.currency === 'inr' ? '\u20B9' : '$'}{(group.price / 100).toLocaleString()}
                  </span>
                )}
                <motion.button
                  onClick={() => {
                    bufferEvent('cta_clicked', {
                      metadata: { programSlug: program.slug, ctaType: 'book_kyh_camp', campDate: row.dates[0], pageUrl: window.location.href },
                    });
                    navigate(row.bookingUrl);
                  }}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  aria-label={`Book a camp date with ${group.cpDisplayName}`}
                  className={`px-4 py-2 rounded-full text-sm font-semibold ${theme.primaryBtn}`}
                >
                  Book
                </motion.button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <motion.a
          href="/contact"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.98 }}
          className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold transition-all ${theme.secondaryBtn}`}
        >
          <Phone className="w-4 h-4" />
          Have Questions?
        </motion.a>
      </div>
    </div>
  );
}

export default function DynamicCTASection({
  program,
  sectionStyle = 'primary'
}: DynamicCTASectionProps) {
  const theme = themes[sectionStyle] || themes.primary;

  // Get enrollment config with defaults
  const config: EnrollmentConfig = program.enrollmentConfig || {
    model: program.type === 'residential' ? 'contact' : 'payment',
  };

  return (
    <section className={`py-14 md:py-16 px-4 ${theme.bg}`}>
      <div className="max-w-4xl mx-auto">
        <MotionInView
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
        >
          {config.model === 'kyh-booking' && (
            <KyhBookingCTA program={program} theme={theme} config={config} />
          )}
          {config.model === 'contact' && (
            <ContactCTA program={program} theme={theme} config={config} />
          )}
          {config.model === 'scheduled' && (
            <ScheduledCTA program={program} theme={theme} config={config} />
          )}
          {config.model === 'payment' && !config.stay && (
            <PaymentCTA program={program} theme={theme} config={config} />
          )}
          {config.model === 'payment' && config.stay && (
            <StayCTA program={program} stay={config.stay} theme={theme} />
          )}
        </MotionInView>
      </div>
    </section>
  );
}
