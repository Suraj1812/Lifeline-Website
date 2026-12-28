import React, { useEffect, useState } from "react";
import ProgramCrossLinkLine from "@/components/programs/ProgramCrossLinkLine";
import { Check, Sparkles, Calendar, MapPin, ArrowRight, Loader2 } from "lucide-react";
import MotionInView from '../../MotionInView';
import { useNavigate } from "react-router-dom";
import { OutcomesSection, Program } from "../../../types/program";
import { ProgramSchedule } from "../../../types/programSchedule";
import { firestoreSchedulesApi } from "../../../services/firestoreSchedules";
import ProgramLeadForm from "../../ProgramLeadForm";
import { ProgramOffersDisplay } from "../offers";
import { bufferEvent } from "@/services/journeyEventBuffer";
import { trackProgramEnrollCtaClicked } from "@/services/analytics";
import { useKyhCampDates, groupKyhCamps, campRowsByEvent } from "../../../hooks/useKyhCampDates";
import { useProgramSchedule } from "@/hooks/useProgramSchedule";
import { formatBatchDay, formatEnrollBy } from "@/utils/programSchedule";
import { formatCampDateRanges } from "@/utils/campDates";
import { useAutoSale } from "@/hooks/useAutoSale";
import { formatSaleDollars, parseDollarString, programSalePrice, residentialSaleLine } from "@/utils/programSale";
import { useHoldPage } from "@/hooks/usePageLoading";

interface OutcomesSectionRendererProps {
  section: OutcomesSection;
  program: Program;
}

// Short-form date used for scheduled-program rows (different format than KYH).
function parseISODate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatScheduleDate(dateStr: string): string {
  const date = parseISODate(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export default function OutcomesSectionRenderer({
  section,
  program,
}: OutcomesSectionRendererProps) {
  const navigate = useNavigate();
  const [schedules, setSchedules] = useState<ProgramSchedule[]>([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  useHoldPage(loadingSchedules);

  const isScheduledModel = program.enrollmentConfig?.model === 'scheduled';
  const isPaymentModel = program.enrollmentConfig?.model === 'payment';
  const isKyhBookingModel = program.enrollmentConfig?.model === 'kyh-booking';
  const { camps: kyhCamps, loading: kyhLoading } = useKyhCampDates();

  // A pay-and-start program that has schedule text (Detox: "Starts every Sunday") names its
  // real next batch beside the button, in place of the "instant access" wording.
  const scheduleInfo = useProgramSchedule();
  const batchSchedule = isPaymentModel ? scheduleInfo : null;
  const nextBatch = batchSchedule?.nextBatch ?? null;
  const enrollBy = nextBatch && batchSchedule
    ? formatEnrollBy(nextBatch.lastEnrollmentDate, batchSchedule.todayKey)
    : undefined;

  // The automatic sale (utils/programSale.ts): 10% digital, 5% residential on 30 Nov.
  const { phase: salePhase } = useAutoSale();
  const sale = programSalePrice(
    { type: program.type, slug: program.slug, name: program.name, price: parseDollarString(program.price) ?? 0 },
    salePhase,
  );

  // Fetch schedules for scheduled programs
  useEffect(() => {
    const fetchSchedules = async () => {
      if (isScheduledModel && section.showLeadForm) {
        setLoadingSchedules(true);
        try {
          const programIdentifier = program.slug || program.id;
          const upcoming = await firestoreSchedulesApi.getUpcomingByProgram(programIdentifier, 3);
          setSchedules(upcoming);
        } catch (error) {
          console.error('Error fetching schedules:', error);
        } finally {
          setLoadingSchedules(false);
        }
      }
    };
    fetchSchedules();
  }, [program.id, program.slug, isScheduledModel, section.showLeadForm]);

  const handleRegister = (scheduleId: string) => {
    bufferEvent('cta_clicked', {
      metadata: { programSlug: program.slug, ctaType: 'register_schedule', scheduleId, pageUrl: window.location.href },
    });
    navigate(`/programs/${program.slug}/enroll?scheduleId=${scheduleId}`);
  };

  return (
    <section className="py-16 md:py-20 bg-brand-bg dark:bg-dark-bg overflow-hidden">
      <div className="max-w-6xl mx-auto px-6 md:px-12">
        <div
          className={`grid grid-cols-1 ${
            section.showLeadForm ? "lg:grid-cols-2 gap-12 items-start" : ""
          }`}
        >
          {/* Outcomes Content */}
          <MotionInView
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {/* Eyebrow */}
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-brand-secondary" />
              <span className="text-xs font-medium uppercase tracking-widest text-brand-secondary">
                Expected Results
              </span>
            </div>

            {/* Heading */}
            <h2 className="text-3xl md:text-4xl font-serif text-brand-text dark:text-dark-text mb-3 leading-tight">
              {section.heading}
            </h2>

            {section.subheading && (
              <p className="text-base text-brand-textLight dark:text-dark-textLight mb-8 max-w-lg">
                {section.subheading}
              </p>
            )}

            {/* Outcomes Grid */}
            <div className="space-y-3">
              {section.outcomes.map((outcome, idx) => (
                <MotionInView
                  key={idx}
                  initial={{ opacity: 0, x: -15 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4, delay: idx * 0.05 }}
                  className="group"
                >
                  <div className="flex items-start gap-3 p-4 bg-white dark:bg-dark-bgSecondary rounded-xl border border-brand-primary/10 dark:border-dark-border hover:border-brand-primary/30 dark:hover:border-brand-accent/30 hover:shadow-md transition-all duration-300">
                    {/* Check Icon */}
                    <div className="w-8 h-8 rounded-lg bg-brand-primary dark:bg-brand-primaryDark flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300">
                      <Check className="w-4 h-4 text-white" />
                    </div>

                    {/* Content */}
                    <span className="text-brand-text dark:text-dark-text font-medium leading-relaxed pt-1">
                      {outcome}
                    </span>
                  </div>
                </MotionInView>
              ))}
            </div>
          </MotionInView>

          {/* Lead Form or Schedule Card */}
          {section.showLeadForm && (
            <MotionInView
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className="relative">
                {/* Card */}
                <div id="enrollment" tabIndex={-1} className="scroll-mt-28 outline-none bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 md:p-8 shadow-xl border border-brand-primary/10 dark:border-dark-border">
                  {/* Header */}
                  <div className="text-center mb-6">
                    <div className="inline-flex items-center gap-2 bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary dark:text-brand-accent px-3 py-1.5 rounded-full text-xs font-medium mb-3">
                      <Sparkles className="w-3.5 h-3.5" />
                      {isKyhBookingModel ? 'Upcoming Camps' : isScheduledModel ? 'Upcoming Sessions' : isPaymentModel ? 'Enroll Now' : 'Get Started'}
                    </div>
                    <h3 className="text-xl md:text-2xl font-serif text-brand-text dark:text-dark-text mb-2">
                      {isKyhBookingModel ? 'Book Your Assessment' : isScheduledModel ? 'Reserve Your Spot' : isPaymentModel ? 'Start Your Journey' : 'Ready to Transform?'}
                    </h3>
                    {/* The schedule wording is the fact to notice here, so it is bold and dark */}
                    <p className={isPaymentModel && batchSchedule ? "text-base font-bold text-brand-text dark:text-dark-text" : "text-sm text-brand-textLight dark:text-dark-textLight"}>
                      {isKyhBookingModel
                        ? 'Choose a camp location and book your slot.'
                        : isScheduledModel
                        ? 'Choose a date and begin your transformation journey.'
                        : isPaymentModel
                        ? (batchSchedule ? batchSchedule.text : 'Get instant access and begin your transformation.')
                        : 'Leave your details for complete program information.'}
                    </p>
                  </div>

                  {/* Price, duration, and offers (shared across models) */}
                  {(program.price || program.duration || program.type) && (
                    <div className="mb-6 space-y-4">
                      {/* Price display (skip for payment model which has its own) */}
                      {!isPaymentModel && program.price && (
                        <div className="text-center">
                          <span className="text-3xl font-bold text-brand-text dark:text-dark-text">{sale ? formatSaleDollars(sale.sale) : program.price}</span>
                          {sale ? (
                            <>
                              <span className="ml-2 text-base line-through text-brand-textLight dark:text-dark-textLight">
                                {program.price}
                              </span>
                              <span className="ml-2 inline-block align-middle px-2 py-0.5 bg-red-600 text-white text-xs font-semibold rounded-full">
                                {sale.label}
                              </span>
                              {program.type === 'residential' && (
                                <p className="mt-2 text-sm font-medium text-brand-text dark:text-dark-text">{residentialSaleLine(program)}</p>
                              )}
                            </>
                          ) : program.originalPrice && (
                            <span className="ml-2 text-base line-through text-brand-textLight dark:text-dark-textLight">
                              {program.originalPrice}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Duration & type chips */}
                      {(program.duration || program.type) && (
                        <div className="flex items-center justify-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
                          {program.duration && <span>{program.duration}</span>}
                          {program.duration && program.type && <span>·</span>}
                          {program.type && <span className="capitalize">{program.type}</span>}
                        </div>
                      )}

                      {/* Active offers */}
                      <ProgramOffersDisplay program={program} location="pricing" />
                    </div>
                  )}

                  {/* Show schedules for scheduled model, payment for payment model, otherwise show lead form */}
                  {isKyhBookingModel ? (
                    <div className="space-y-3">
                      {kyhLoading ? (
                        <div className="flex justify-center py-6">
                          <Loader2 className="w-6 h-6 animate-spin text-brand-primary" />
                        </div>
                      ) : kyhCamps.length > 0 ? (
                        <>
                          {groupKyhCamps(kyhCamps).slice(0, 3).map((group) => {
                            const currencySymbol = group.currency === 'inr' ? '₹' : '$';
                            return (
                              <div
                                key={group.key}
                                role="group"
                                aria-label={`${group.cpDisplayName} booking options`}
                                className="bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-xl border border-brand-primary/20 dark:border-brand-accent/20 overflow-hidden"
                              >
                                {/* CP header — shown once per group */}
                                <div className="p-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-brand-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                                      {group.cpAvatarUrl ? (
                                        <img src={group.cpAvatarUrl} alt={group.cpDisplayName} className="w-full h-full object-cover" />
                                      ) : (
                                        <span aria-hidden="true" className="text-sm font-bold text-brand-primary dark:text-brand-accent">{group.cpDisplayName.charAt(0)}</span>
                                      )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-semibold text-brand-text dark:text-dark-text truncate">{group.cpDisplayName}</p>
                                      <p className="text-xs text-brand-textLight dark:text-dark-textLight flex items-center gap-1">
                                        <MapPin className="w-3 h-3 flex-shrink-0" />
                                        <span className="truncate">{group.location}</span>
                                      </p>
                                    </div>
                                    {(group.price != null || group.duration > 0) && (
                                      <div className="text-right flex-shrink-0">
                                        {group.price != null && (
                                          <p className="text-sm font-semibold text-brand-primary dark:text-brand-accent">
                                            {currencySymbol}{(group.price / 100).toLocaleString()}
                                          </p>
                                        )}
                                        {group.duration > 0 && (
                                          <p className="text-xs text-brand-textLight dark:text-dark-textLight">{group.duration} min</p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Inner rows — one per camp event under this CP+location, its dates as ranges */}
                                <ul className="border-t border-brand-primary/15 dark:border-brand-accent/15 divide-y divide-brand-primary/10 dark:divide-brand-accent/10">
                                  {campRowsByEvent(group.camps).map((row) => {
                                    return (
                                      <li
                                        key={row.eventTypeId}
                                        className="flex items-center justify-between gap-3 px-4 py-3 bg-white/40 dark:bg-dark-bg/20"
                                      >
                                        <span className="flex items-start gap-2 text-sm text-brand-text dark:text-dark-text min-w-0">
                                          <Calendar className="w-3.5 h-3.5 mt-0.5 text-brand-primary dark:text-brand-accent flex-shrink-0" />
                                          <span>Camp dates: {formatCampDateRanges(row.dates)}</span>
                                        </span>
                                        <button
                                          onClick={() => {
                                            bufferEvent('cta_clicked', {
                                              metadata: { programSlug: program.slug, ctaType: 'book_kyh_camp', campDate: row.dates[0], pageUrl: window.location.href },
                                            });
                                            navigate(row.bookingUrl);
                                          }}
                                          aria-label={`Book a camp date with ${group.cpDisplayName}`}
                                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-primary text-white rounded-full text-sm font-medium hover:bg-brand-primaryDark transition-colors flex-shrink-0"
                                        >
                                          Book
                                          <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            );
                          })}
                          <a
                            href="/contact"
                            className="block text-center text-sm text-brand-primary dark:text-brand-accent hover:underline mt-4"
                          >
                            Have questions? Contact us
                          </a>
                        </>
                      ) : (
                        <div className="text-center py-4">
                          <p className="text-brand-textLight dark:text-dark-textLight mb-4">
                            New camps are being scheduled. Enquire to be notified.
                          </p>
                          <a
                            href="/contact"
                            className="inline-flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-full font-medium hover:bg-brand-primaryDark transition-colors"
                          >
                            Enquire Now
                          </a>
                        </div>
                      )}
                    </div>
                  ) : isScheduledModel ? (
                    <div className="space-y-3">
                      {loadingSchedules ? (
                        <div className="flex justify-center py-6">
                          <Loader2 className="w-6 h-6 animate-spin text-brand-primary" />
                        </div>
                      ) : schedules.length > 0 ? (
                        <>
                          {schedules.map((schedule) => (
                            <div
                              key={schedule.id}
                              className="p-4 bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-xl border border-brand-primary/20 dark:border-brand-accent/20"
                            >
                              <div className="flex items-center gap-2 text-brand-text dark:text-dark-text font-medium mb-1">
                                <Calendar className="w-4 h-4 text-brand-primary dark:text-brand-accent" />
                                <span>{formatScheduleDate(schedule.startDate)} - {formatScheduleDate(schedule.endDate)}</span>
                              </div>
                              {schedule.location && (
                                <div className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight mb-3">
                                  <MapPin className="w-3.5 h-3.5" />
                                  <span>{schedule.location}</span>
                                </div>
                              )}
                              <div className="flex items-center justify-between">
                                <span className="text-sm text-brand-textLight dark:text-dark-textLight">
                                  {schedule.capacity - schedule.enrolledCount} spots left
                                </span>
                                <button
                                  onClick={() => handleRegister(schedule.id)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-primary text-white rounded-full text-sm font-medium hover:bg-brand-primaryDark transition-colors"
                                >
                                  Register
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                          <a
                            href="/contact"
                            className="block text-center text-sm text-brand-primary dark:text-brand-accent hover:underline mt-4"
                          >
                            Have questions? Contact us
                          </a>
                        </>
                      ) : (
                        <div className="text-center py-4">
                          <p className="text-brand-textLight dark:text-dark-textLight mb-4">
                            New sessions are being scheduled. Enquire to be notified.
                          </p>
                          <a
                            href="/contact"
                            className="inline-flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-full font-medium hover:bg-brand-primaryDark transition-colors"
                          >
                            Enquire Now
                          </a>
                        </div>
                      )}
                    </div>
                  ) : isPaymentModel ? (
                    <div id="enroll-action" tabIndex={-1} className="scroll-mt-28 outline-none text-center">
                      {/* When the program starts, the next batch and its deadline, in one highlighted
                          box above the price. The box keeps its height while the batch loads. */}
                      {batchSchedule && (
                        <div className="mb-5 min-h-[104px] flex items-center gap-3.5 rounded-xl border-2 border-brand-primary/40 dark:border-brand-accent/50 bg-brand-primaryLight dark:bg-dark-primaryLight px-4 py-4 text-left">
                          <Calendar className="w-6 h-6 flex-shrink-0 text-brand-primary dark:text-brand-accent" />
                          <div>
                            <p className="text-base md:text-lg font-bold leading-snug text-brand-text dark:text-dark-text">
                              {batchSchedule.text}
                            </p>
                            {nextBatch && (
                              <p className="mt-0.5 text-sm font-semibold text-brand-text dark:text-dark-text">
                                Next batch: {formatBatchDay(nextBatch.startDate)}
                              </p>
                            )}
                            {enrollBy && (
                              <p className="text-sm text-brand-textLight dark:text-dark-textLight">{enrollBy}</p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Price Display */}
                      {program.price && (
                        <div className="mb-6">
                          <span className="text-4xl font-bold text-brand-text dark:text-dark-text">{sale ? formatSaleDollars(sale.sale) : program.price}</span>
                          {sale ? (
                            <>
                              <span className="ml-2 text-lg line-through text-brand-textLight dark:text-dark-textLight">
                                {program.price}
                              </span>
                              <span className="ml-2 inline-block align-middle px-2 py-0.5 bg-red-600 text-white text-sm font-semibold rounded-full">
                                {sale.label}
                              </span>
                              {program.type === 'residential' && (
                                <p className="mt-2 text-sm font-medium text-brand-text dark:text-dark-text">{residentialSaleLine(program)}</p>
                              )}
                            </>
                          ) : program.originalPrice && (
                            <span className="ml-2 text-lg line-through text-brand-textLight dark:text-dark-textLight">
                              {program.originalPrice}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Enroll Button */}
                      <button
                        onClick={() => {
                          bufferEvent('cta_clicked', {
                            metadata: { programSlug: program.slug, ctaType: 'enroll_now', pageUrl: window.location.href },
                          });
                          trackProgramEnrollCtaClicked(program.slug, program.name, 'section');
                          navigate(`/programs/${program.slug}/enroll`);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-8 py-4 bg-brand-primary text-white rounded-full font-semibold text-lg hover:bg-brand-primaryDark transition-colors shadow-lg"
                      >
                        {program.enrollmentConfig?.paymentButtonText || 'Enroll Now'}
                        <ArrowRight className="w-5 h-5" />
                      </button>
                      <div className="mt-2 text-center">
                        <ProgramCrossLinkLine program={program} className="text-brand-primaryDark dark:text-brand-accent" />
                      </div>

                      {/* Trust indicators */}
                      <div className="mt-6 pt-4 border-t border-brand-primary/10 dark:border-dark-border">
                        <div className="flex items-center justify-center gap-4 text-xs text-brand-textLight dark:text-dark-textLight">
                          <div className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-brand-primary dark:text-brand-accent" />
                            Secure payment
                          </div>
                          {!batchSchedule && (
                            <div className="flex items-center gap-1.5">
                              <Check className="w-3.5 h-3.5 text-brand-primary dark:text-brand-accent" />
                              Instant access
                            </div>
                          )}
                        </div>
                      </div>

                      <a
                        href="/contact"
                        className="block text-center text-sm text-brand-primary dark:text-brand-accent hover:underline mt-4"
                      >
                        Have questions? Contact us
                      </a>
                    </div>
                  ) : (
                    <>
                      {/* Form */}
                      <ProgramLeadForm
                        programId={program.slug}
                        programName={program.name}
                        variant="card"
                        source="program-detail"
                      />

                      {/* Trust indicators */}
                      <div className="mt-6 pt-4 border-t border-brand-primary/10 dark:border-dark-border">
                        <div className="flex items-center justify-center gap-4 text-xs text-brand-textLight dark:text-dark-textLight">
                          <div className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-brand-primary dark:text-brand-accent" />
                            No spam
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-brand-primary dark:text-brand-accent" />
                            Free consultation
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </MotionInView>
          )}
        </div>
      </div>
    </section>
  );
}
