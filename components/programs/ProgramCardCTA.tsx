import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Calendar, MapPin, ArrowRight, Phone, CreditCard, Play, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Program } from "../../types/program";
import { ProgramSchedule } from "../../types/programSchedule";
import { firestoreSchedulesApi } from "../../services/firestoreSchedules";
import ProgramLeadForm from "../ProgramLeadForm";
import { useKyhCampDates, groupKyhCamps, campRowsByEvent } from "../../hooks/useKyhCampDates";
import { formatCampDateRanges, toLocalDateKey } from "@/utils/campDates";
import { bufferEvent } from "@/services/journeyEventBuffer";
import { formatBatchDay, formatEnrollBy, getPublicScheduleText, type BatchLike } from "@/utils/programSchedule";

interface ProgramCardCTAProps {
  program: Program;
  variant?: "card" | "expanded";
  source?: string;
  /** The next batch a visitor can still join, when the page already has it loaded. */
  nextBatch?: BatchLike | null;
}

// Parse ISO date string to Date object in local timezone.
function parseISODate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// Short range format for the scheduled-session row (e.g. "May 3").
function formatShortDate(dateStr: string): string {
  const date = parseISODate(dateStr);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default function ProgramCardCTA({
  program,
  variant = "card",
  source = "program-card",
  nextBatch = null,
}: ProgramCardCTAProps) {
  const navigate = useNavigate();
  const [nextSchedule, setNextSchedule] = useState<ProgramSchedule | null>(null);
  const [loading, setLoading] = useState(false);
  const { camps: kyhCamps, loading: kyhLoading } = useKyhCampDates();

  const enrollmentModel = program.enrollmentConfig?.model ||
    (program.type === "residential" ? "contact" : "payment");

  // Fetch next schedule for scheduled programs
  useEffect(() => {
    const fetchSchedule = async () => {
      if (enrollmentModel === "scheduled") {
        setLoading(true);
        try {
          const programIdentifier = program.slug || program.id;
          const schedules = await firestoreSchedulesApi.getUpcomingByProgram(programIdentifier, 1);
          if (schedules.length > 0) {
            setNextSchedule(schedules[0]);
          }
        } catch (error) {
          console.error("Error fetching schedule:", error);
        } finally {
          setLoading(false);
        }
      }
    };
    fetchSchedule();
  }, [program.id, program.slug, enrollmentModel]);

  const handleRegister = (scheduleId: string) => {
    navigate(`/programs/${program.slug}/enroll?scheduleId=${scheduleId}`);
  };

  const handleEnroll = () => {
    bufferEvent('cta_clicked', {
      metadata: { programSlug: program.slug, ctaType: 'card_enroll', pageUrl: window.location.href },
    });
    navigate(`/programs/${program.slug}/enroll`);
  };

  // SCHEDULED MODEL - Show next date with Register button
  if (enrollmentModel === "scheduled") {
    if (loading) {
      return (
        <div className="flex items-center justify-center py-4">
          <Loader2 className="w-5 h-5 animate-spin text-brand-primary" />
        </div>
      );
    }

    if (nextSchedule) {
      return (
        <div className="space-y-3">
          {/* Next Session Card */}
          <div className="bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-xl p-4 border border-brand-primary/20">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-brand-primary dark:text-brand-accent font-medium uppercase tracking-wide mb-1">
                  Next Session
                </p>
                <div className="flex items-center gap-2 text-brand-text dark:text-dark-text font-semibold">
                  <Calendar className="w-4 h-4 text-brand-primary" />
                  <span>{formatShortDate(nextSchedule.startDate)} - {formatShortDate(nextSchedule.endDate)}</span>
                </div>
                {nextSchedule.location && (
                  <div className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight mt-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{nextSchedule.location}</span>
                  </div>
                )}
              </div>
              <motion.button
                onClick={() => handleRegister(nextSchedule.id)}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                className="px-5 py-2.5 bg-brand-primary text-white rounded-full text-sm font-semibold hover:bg-brand-primaryDark transition-colors flex items-center gap-1.5"
              >
                Register
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            </div>
            {nextSchedule.capacity > 0 && (
              <p className="text-xs text-brand-textLight dark:text-dark-textLight mt-2">
                {nextSchedule.capacity - nextSchedule.enrolledCount} spots remaining
              </p>
            )}
          </div>
        </div>
      );
    }

    // No schedules - show enquiry option
    return (
      <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 border border-amber-200 dark:border-amber-800">
        <p className="text-sm text-amber-700 dark:text-amber-400 mb-3">
          New sessions being scheduled
        </p>
        <motion.a
          href="/contact"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 text-white rounded-full text-sm font-semibold hover:bg-amber-600 transition-colors"
        >
          <Phone className="w-4 h-4" />
          Enquire for Dates
        </motion.a>
      </div>
    );
  }

  // KYH-BOOKING MODEL - Show upcoming camp dates grouped by Care Partner.
  // Compact variant: cap at 2 CPs, up to 2 dates per CP (≤ 4 rows max).
  if (enrollmentModel === 'kyh-booking') {
    if (kyhLoading) {
      return (
        <div className="flex items-center justify-center py-4">
          <Loader2 className="w-5 h-5 animate-spin text-brand-primary" />
        </div>
      );
    }

    if (kyhCamps.length > 0) {
      const displayGroups = groupKyhCamps(kyhCamps).slice(0, 2);
      return (
        <div className="space-y-3">
          {displayGroups.map((group) => {
            const currencySymbol = group.currency === 'inr' ? '₹' : '$';
            return (
              <div
                key={group.key}
                role="group"
                aria-label={`${group.cpDisplayName} booking options`}
                className="bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-xl border border-brand-primary/20 overflow-hidden"
              >
                <div className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-brand-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {group.cpAvatarUrl ? (
                        <img src={group.cpAvatarUrl} alt={group.cpDisplayName} className="w-full h-full object-cover" />
                      ) : (
                        <span aria-hidden="true" className="text-sm font-bold text-brand-primary">{group.cpDisplayName.charAt(0)}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-brand-text dark:text-dark-text truncate">{group.cpDisplayName}</p>
                      <p className="text-xs text-brand-textLight dark:text-dark-textLight flex items-center gap-1">
                        <MapPin className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{group.location}</span>
                      </p>
                    </div>
                    {group.price != null && (
                      <span className="text-sm font-semibold text-brand-primary flex-shrink-0">
                        {currencySymbol}{(group.price / 100).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
                <ul className="border-t border-brand-primary/15 divide-y divide-brand-primary/10">
                  {campRowsByEvent(group.camps).map((row) => {
                    return (
                      <li
                        key={row.eventTypeId}
                        className="flex items-center justify-between gap-3 px-3 py-2 bg-white/40 dark:bg-dark-bg/20"
                      >
                        <span className="flex items-start gap-2 text-sm text-brand-text dark:text-dark-text min-w-0">
                          <Calendar className="w-3.5 h-3.5 mt-0.5 text-brand-primary flex-shrink-0" />
                          <span>{formatCampDateRanges(row.dates)}</span>
                        </span>
                        <motion.a
                          href={row.bookingUrl}
                          onClick={(e: React.MouseEvent) => {
                            e.preventDefault();
                            navigate(row.bookingUrl);
                          }}
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.98 }}
                          aria-label={`Book a camp date with ${group.cpDisplayName}`}
                          className="px-3 py-1.5 bg-brand-primary text-white rounded-full text-sm font-semibold hover:bg-brand-primaryDark transition-colors flex items-center gap-1.5 flex-shrink-0"
                        >
                          Book
                          <ArrowRight className="w-3.5 h-3.5" />
                        </motion.a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      );
    }

    // No camps - show enquiry option
    return (
      <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 border border-amber-200 dark:border-amber-800">
        <p className="text-sm text-amber-700 dark:text-amber-400 mb-3">
          New camps being scheduled
        </p>
        <motion.a
          href="/contact"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 text-white rounded-full text-sm font-semibold hover:bg-amber-600 transition-colors"
        >
          <Phone className="w-4 h-4" />
          Enquire for Dates
        </motion.a>
      </div>
    );
  }

  // PAYMENT MODEL - Show Enroll Now / Start Anytime button
  if (enrollmentModel === "payment") {
    const hasPrice = program.enrollmentConfig?.priceInCents;
    // A program with schedule text (Detox: "Starts every Sunday") names its start, not "start anytime".
    const scheduleText = getPublicScheduleText(program);
    const enrollBy = nextBatch ? formatEnrollBy(nextBatch.lastEnrollmentDate, toLocalDateKey(new Date())) : undefined;

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <motion.button
            onClick={handleEnroll}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex-1 px-5 py-3 bg-brand-primary text-white rounded-xl font-semibold hover:bg-brand-primaryDark transition-colors flex items-center justify-center gap-2"
          >
            <CreditCard className="w-4 h-4" />
            {program.enrollmentConfig?.paymentButtonText || "Enroll Now"}
          </motion.button>
        </div>
        {scheduleText ? (
          <div className="flex flex-wrap items-center justify-center gap-x-2 text-sm text-brand-textLight dark:text-dark-textLight">
            <Calendar className="w-4 h-4 text-brand-primary dark:text-brand-accent" />
            {nextBatch ? (
              <>
                <span>Next batch: {formatBatchDay(nextBatch.startDate)}</span>
                {enrollBy && <span>• {enrollBy}</span>}
              </>
            ) : (
              <span>{scheduleText}</span>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
            <Play className="w-4 h-4 text-brand-accent" />
            <span>Start anytime • Instant access</span>
          </div>
        )}
      </div>
    );
  }

  // CONTACT MODEL (default) - Show lead capture form
  return (
    <ProgramLeadForm
      programId={program.slug || program.id}
      programName={program.name}
      variant={variant}
      source={source}
    />
  );
}
