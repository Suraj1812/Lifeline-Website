/**
 * UpcomingProgramsCalendar Component
 * Main calendar component showing all upcoming program schedules
 *
 * Features:
 * - Hybrid view: Month grid on desktop, timeline on mobile
 * - Filter by program type (All/Residential/Digital)
 * - Quick preview modal with CTA
 * - Reusable across multiple pages
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Loader2, RefreshCw, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ProgramSchedule } from '@/types/programSchedule';
import { useCalendarSchedules } from '@/hooks/useCalendarSchedules';
import { CalendarFilters, FilterType } from './CalendarFilters';
import { CalendarGrid } from './CalendarGrid';
import { CalendarTimeline } from './CalendarTimeline';
import { SchedulePreviewModal } from './SchedulePreviewModal';
import { addMonths, subMonths } from './calendarUtils';

export interface UpcomingProgramsCalendarProps {
  /** Display variant */
  variant?: 'full' | 'compact';
  /** Show section header */
  showHeader?: boolean;
  /** Show filter controls */
  showFilters?: boolean;
  /** Pre-filter by program type */
  programType?: 'all' | 'residential' | 'digital';
  /** Filter by specific program ID */
  programId?: string;
  /** Filter by multiple program IDs (prefix match) */
  programIds?: string[];
  /** Number of months ahead to show */
  maxMonths?: number;
  /** Custom schedule click handler */
  onScheduleSelect?: (schedule: ProgramSchedule) => void;
  /** Custom header title (default: "Our Program Calendar") */
  headerTitle?: string;
  /** Custom header badge text (default: "Program Calendar") */
  headerBadge?: string;
  /** Additional class names */
  className?: string;
}

const MOBILE_BREAKPOINT = 768;

export const UpcomingProgramsCalendar: React.FC<UpcomingProgramsCalendarProps> = ({
  variant = 'full',
  showHeader = true,
  showFilters = true,
  programType,
  programId,
  programIds,
  maxMonths = 6,
  onScheduleSelect,
  headerTitle = 'Our Program Calendar',
  headerBadge = 'Program Calendar',
  className = '',
}) => {
  // State
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedFilter, setSelectedFilter] = useState<FilterType>(programType || 'all');
  const [selectedSchedule, setSelectedSchedule] = useState<ProgramSchedule | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Responsive detection
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Data fetching
  const {
    filteredSchedules: schedules,
    loading,
    error,
    refetch,
    counts,
  } = useCalendarSchedules({
    programType: selectedFilter === 'all' ? undefined : selectedFilter,
    programId,
    programIds,
    monthsAhead: maxMonths,
  });

  // Filter schedules by selectedFilter (since hook already filters by programType from options)
  const displaySchedules = useMemo(() => {
    if (selectedFilter === 'all' || programId) {
      return schedules;
    }
    return schedules.filter(s => s.programType === selectedFilter);
  }, [schedules, selectedFilter, programId]);

  // Updated counts based on current schedules
  const displayCounts = useMemo(() => ({
    all: schedules.length,
    residential: schedules.filter(s => s.programType === 'residential').length,
    digital: schedules.filter(s => s.programType === 'digital').length,
  }), [schedules]);

  // Handlers
  const handleScheduleClick = useCallback((schedule: ProgramSchedule) => {
    if (onScheduleSelect) {
      onScheduleSelect(schedule);
    } else {
      setSelectedSchedule(schedule);
      setIsModalOpen(true);
    }
  }, [onScheduleSelect]);

  const handleDateClick = useCallback((date: Date, dateSchedules: ProgramSchedule[]) => {
    // If only one schedule, open it directly
    if (dateSchedules.length === 1) {
      handleScheduleClick(dateSchedules[0]);
    }
    // If multiple, could show a list modal (for now, open the first one)
    else if (dateSchedules.length > 1) {
      handleScheduleClick(dateSchedules[0]);
    }
  }, [handleScheduleClick]);

  const handleNavigate = useCallback((direction: 'prev' | 'next') => {
    setCurrentMonth(prev =>
      direction === 'next' ? addMonths(prev, 1) : subMonths(prev, 1)
    );
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedSchedule(null);
  }, []);

  const handleFilterChange = useCallback((filter: FilterType) => {
    setSelectedFilter(filter);
  }, []);

  // Loading state
  if (loading) {
    return (
      <section className={`py-12 ${className}`}>
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
          </div>
        </div>
      </section>
    );
  }

  // Error state
  if (error) {
    return (
      <section className={`py-12 ${className}`}>
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
            <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
            <motion.button
              onClick={() => refetch()}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primary/90 transition-colors"
            >
              <RefreshCw size={16} />
              Try Again
            </motion.button>
          </div>
        </div>
      </section>
    );
  }

  // Empty state
  if (displaySchedules.length === 0) {
    return (
      <section className={`py-16 ${className}`}>
        <div className="max-w-5xl mx-auto px-4">
          {/* Header - centered */}
          {showHeader && (
            <div className="text-center mb-8">
              <span className="inline-block bg-brand-accent/20 text-brand-accent px-4 py-1 rounded-full text-sm font-semibold mb-3">
                {headerBadge}
              </span>
              <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text">
                {headerTitle}
              </h2>
            </div>
          )}

          {/* Filters - centered */}
          {showFilters && !programId && (
            <div className="flex justify-center mb-8">
              <CalendarFilters
                selectedFilter={selectedFilter}
                onFilterChange={handleFilterChange}
                counts={displayCounts}
              />
            </div>
          )}

          <div className="flex flex-col items-center justify-center py-12 text-center bg-white dark:bg-dark-bg rounded-2xl border border-gray-200 dark:border-dark-border">
            <Calendar className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">
              No Upcoming Programs
            </h3>
            <p className="text-gray-500 dark:text-gray-400 mb-4 text-sm max-w-md">
              {selectedFilter !== 'all'
                ? `No ${selectedFilter} programs scheduled.`
                : 'Check back soon for new dates.'}
            </p>
            <div className="flex gap-3">
              {selectedFilter !== 'all' && (
                <motion.button
                  onClick={() => setSelectedFilter('all')}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="px-4 py-2 bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
                >
                  View All
                </motion.button>
              )}
              <Link
                to="/contact"
                className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm font-medium hover:bg-brand-primary/90 transition-colors"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={`program-calendar py-16 ${className}`}>
      <div className="max-w-5xl mx-auto px-4">
        {/* Header - centered like other sections */}
        {showHeader && (
          <div className="text-center mb-8">
            <span className="inline-block bg-brand-accent/20 text-brand-accent px-4 py-1 rounded-full text-sm font-semibold mb-3">
              Program Calendar
            </span>
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text">
              Our Program Calendar
            </h2>
          </div>
        )}

        {/* Filters - centered */}
        {showFilters && !programId && (
          <div className="flex justify-center mb-8">
            <CalendarFilters
              selectedFilter={selectedFilter}
              onFilterChange={handleFilterChange}
              counts={displayCounts}
            />
          </div>
        )}

        {/* Calendar View (Responsive) */}
        <AnimatePresence mode="wait">
          {isMobile ? (
            <motion.div
              key="timeline"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              <CalendarTimeline
                schedules={displaySchedules}
                onScheduleClick={handleScheduleClick}
                showQuickActions={variant === 'full'}
              />
            </motion.div>
          ) : (
            <motion.div
              key="grid"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="max-w-4xl mx-auto"
            >
              <CalendarGrid
                currentMonth={currentMonth}
                schedules={displaySchedules}
                onNavigate={handleNavigate}
                onDateClick={handleDateClick}
                onScheduleClick={handleScheduleClick}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Preview Modal */}
      <SchedulePreviewModal
        schedule={selectedSchedule}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
      />
    </section>
  );
};

export default UpcomingProgramsCalendar;
