import React, { useState, useEffect } from 'react';
import { Calendar, Users, MapPin, ArrowRight, Phone } from 'lucide-react';
import MotionInView from '../MotionInView';
import { Link } from 'react-router-dom';
import { firestoreSchedulesApi } from '../../services/firestoreSchedules';
import { ProgramSchedule } from '../../types/programSchedule';
import ScheduleBookingModal from './ScheduleBookingModal';
import { useHoldPage } from '@/hooks/usePageLoading';

interface ProgramDatesSectionProps {
  programId: string;
  programName: string;
  className?: string;
}

// Parse ISO date string to Date object in local timezone
const parseISODate = (dateStr: string): Date => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
};

// Format date range for display
const formatDateRange = (startDate: string, endDate: string): string => {
  const start = parseISODate(startDate);
  const end = parseISODate(endDate);
  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  const yearOptions: Intl.DateTimeFormatOptions = { ...options, year: 'numeric' };

  if (start.getFullYear() === end.getFullYear()) {
    return `${start.toLocaleDateString('en-US', options)} – ${end.toLocaleDateString('en-US', yearOptions)}`;
  }
  return `${start.toLocaleDateString('en-US', yearOptions)} – ${end.toLocaleDateString('en-US', yearOptions)}`;
};

const ProgramDatesSection: React.FC<ProgramDatesSectionProps> = ({
  programId,
  programName,
  className = '',
}) => {
  const [schedules, setSchedules] = useState<ProgramSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const [selectedSchedule, setSelectedSchedule] = useState<ProgramSchedule | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);

  useEffect(() => {
    const fetchSchedules = async () => {
      try {
        const data = await firestoreSchedulesApi.getUpcomingByProgram(programId, 3);
        setSchedules(data);
      } catch (error) {
        console.error('Failed to fetch schedules:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchSchedules();
  }, [programId]);

  const handleReserve = (schedule: ProgramSchedule) => {
    setSelectedSchedule(schedule);
    setShowBookingModal(true);
  };

  const handleBookingSuccess = () => {
    setShowBookingModal(false);
    // Refresh schedules to update enrollment counts
    firestoreSchedulesApi.getUpcomingByProgram(programId, 3).then(setSchedules);
  };

  // Loading skeleton
  if (loading) {
    return (
      <section className={`py-16 px-4 bg-white dark:bg-dark-bgSecondary ${className}`}>
        <div className="max-w-6xl mx-auto">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-4" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-64 mb-8" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-gray-100 dark:bg-dark-bg rounded-2xl p-6 h-52" />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Empty state
  if (schedules.length === 0) {
    return (
      <section className={`py-16 px-4 bg-white dark:bg-dark-bgSecondary ${className}`}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center py-12">
            <Calendar className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              No Upcoming Dates
            </h3>
            <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-md mx-auto">
              There are no scheduled dates for this program at the moment. Contact us to inquire about availability.
            </p>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-xl font-semibold hover:bg-brand-primaryDark transition-all"
            >
              <Phone className="w-5 h-5" />
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className={`py-16 px-4 bg-white dark:bg-dark-bgSecondary ${className}`}>
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <MotionInView
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="mb-10"
          >
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-3">
              Upcoming Dates
            </h2>
            <p className="text-brand-textLight dark:text-dark-textLight">
              Reserve your spot in an upcoming {programName} session
            </p>
          </MotionInView>

          {/* Date Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {schedules.map((schedule, index) => {
              const spotsLeft = schedule.capacity - schedule.enrolledCount;
              const isFull = spotsLeft <= 0;
              const isAlmostFull = spotsLeft > 0 && spotsLeft <= 3;

              return (
                <MotionInView
                  key={schedule.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  whileHover={{ y: -5 }}
                  className="bg-brand-bg dark:bg-dark-bg rounded-2xl p-6 border border-brand-text/5 dark:border-dark-border shadow-sm hover:shadow-lg transition-all"
                >
                  {/* Date Badge */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-brand-primary/10 flex items-center justify-center">
                        <Calendar className="w-6 h-6 text-brand-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-brand-text dark:text-dark-text">
                          {formatDateRange(schedule.startDate, schedule.endDate)}
                        </p>
                        {schedule.location && (
                          <p className="text-sm text-brand-textLight dark:text-dark-textLight flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {schedule.location}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Capacity */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 text-sm">
                        <Users className="w-4 h-4 text-brand-textLight dark:text-dark-textLight" />
                        <span className="text-brand-textLight dark:text-dark-textLight">
                          {schedule.enrolledCount} / {schedule.capacity} enrolled
                        </span>
                      </div>
                      {isFull ? (
                        <span className="text-xs font-semibold text-red-500 bg-red-100 dark:bg-red-900/30 px-2 py-0.5 rounded-full">
                          FULL
                        </span>
                      ) : isAlmostFull ? (
                        <span className="text-xs font-semibold text-amber-600 bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 rounded-full">
                          {spotsLeft} LEFT
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-brand-accent">
                          {spotsLeft} spots available
                        </span>
                      )}
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-dark-border rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-all ${
                          isFull
                            ? 'bg-red-500'
                            : isAlmostFull
                            ? 'bg-amber-500'
                            : 'bg-brand-primary'
                        }`}
                        style={{
                          width: `${Math.min((schedule.enrolledCount / schedule.capacity) * 100, 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* CTA Button */}
                  <button
                    onClick={() => handleReserve(schedule)}
                    disabled={isFull}
                    className={`w-full py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 ${
                      isFull
                        ? 'bg-gray-100 dark:bg-dark-bgTertiary text-gray-400 cursor-not-allowed'
                        : 'bg-brand-primary text-white hover:bg-brand-primaryDark'
                    }`}
                  >
                    {isFull ? 'Fully Booked' : 'Reserve Your Spot'}
                    {!isFull && <ArrowRight className="w-4 h-4" />}
                  </button>
                </MotionInView>
              );
            })}
          </div>

          {/* More dates link */}
          <MotionInView
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-center mt-8"
          >
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 text-brand-primary font-medium hover:gap-3 transition-all"
            >
              Need a different date? Contact us
              <ArrowRight className="w-4 h-4" />
            </Link>
          </MotionInView>
        </div>
      </section>

      {/* Booking Modal */}
      {selectedSchedule && (
        <ScheduleBookingModal
          isOpen={showBookingModal}
          onClose={() => setShowBookingModal(false)}
          schedule={selectedSchedule}
          onSuccess={handleBookingSuccess}
        />
      )}
    </>
  );
};

export default ProgramDatesSection;
