/**
 * CalendarTimeline Component
 * Mobile-friendly timeline/list view for upcoming programs
 */

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Calendar, MapPin, Users, Home, Laptop, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ProgramSchedule } from '@/types/programSchedule';
import {
  formatDateRange,
  groupSchedulesByMonth,
  getSpotsRemaining,
  isFullyBooked,
  isAlmostFull,
  getTimeUntilStart,
} from './calendarUtils';

interface CalendarTimelineProps {
  /** Schedules to display */
  schedules: ProgramSchedule[];
  /** Callback when clicking on a schedule */
  onScheduleClick: (schedule: ProgramSchedule) => void;
  /** Whether to show quick actions inline */
  showQuickActions?: boolean;
  /** Additional class names */
  className?: string;
}

export const CalendarTimeline: React.FC<CalendarTimelineProps> = ({
  schedules,
  onScheduleClick,
  showQuickActions = true,
  className = '',
}) => {
  // Group schedules by month
  const groupedSchedules = useMemo(() => {
    return groupSchedulesByMonth(schedules);
  }, [schedules]);

  if (schedules.length === 0) {
    return (
      <div className={`text-center py-12 ${className}`}>
        <Calendar className="w-12 h-12 mx-auto text-gray-400 mb-4" />
        <p className="text-gray-600 dark:text-gray-400">
          No upcoming programs scheduled.
        </p>
      </div>
    );
  }

  return (
    <div className={`space-y-8 ${className}`}>
      {Object.entries(groupedSchedules).map(([monthYear, monthSchedules], groupIndex) => (
        <div key={monthYear}>
          {/* Month header */}
          <motion.h3
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: groupIndex * 0.1 }}
            className="text-sm font-semibold text-brand-textLight dark:text-dark-textLight uppercase tracking-wide mb-4 sticky top-0 bg-white dark:bg-dark-bg py-2 z-10 border-b border-gray-100 dark:border-dark-border"
          >
            {monthYear}
          </motion.h3>

          {/* Schedule cards */}
          <div className="swipe-row space-y-4">
            {monthSchedules.map((schedule, index) => (
              <TimelineCard
                key={schedule.id}
                schedule={schedule}
                onClick={() => onScheduleClick(schedule)}
                showQuickActions={showQuickActions}
                index={index}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

interface TimelineCardProps {
  schedule: ProgramSchedule;
  onClick: () => void;
  showQuickActions: boolean;
  index: number;
}

const TimelineCard: React.FC<TimelineCardProps> = ({
  schedule,
  onClick,
  showQuickActions,
  index,
}) => {
  const spotsLeft = getSpotsRemaining(schedule);
  const isFull = isFullyBooked(schedule);
  const almostFull = isAlmostFull(schedule);
  const timeUntil = getTimeUntilStart(schedule);
  const isResidential = schedule.programType === 'residential';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ scale: 1.01 }}
      onClick={onClick}
      className={`
        bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-md border overflow-hidden cursor-pointer
        transition-all hover:shadow-lg
        ${isResidential
          ? 'border-brand-primary/20 hover:border-brand-primary/40'
          : 'border-brand-accent/20 hover:border-brand-accent/40'
        }
      `}
    >
      <div className="p-4">
        {/* Header with badge */}
        <div className="flex items-start justify-between mb-3">
          <span
            className={`
              inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold
              ${isResidential
                ? 'bg-brand-primary text-white'
                : 'bg-brand-accent text-brand-text'
              }
            `}
          >
            {isResidential ? <Home size={12} /> : <Laptop size={12} />}
            {isResidential ? 'Residential' : 'At Home'}
          </span>

          <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
            {timeUntil}
          </span>
        </div>

        {/* Program name */}
        <h4 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-3">
          {schedule.programName}
        </h4>

        {/* Details */}
        <div className="space-y-2 mb-4">
          <div className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
            <Calendar size={16} className="text-brand-primary flex-shrink-0" />
            <span>{formatDateRange(schedule.startDate, schedule.endDate)}</span>
          </div>

          <div className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
            <MapPin size={16} className="text-brand-primary flex-shrink-0" />
            <span>{schedule.location || (isResidential ? 'Knoxville, IL' : 'Online')}</span>
          </div>

          <div className="flex items-center gap-2">
            <Users size={16} className={`flex-shrink-0 ${almostFull ? 'text-amber-500' : isFull ? 'text-red-500' : 'text-brand-accent'}`} />
            <span
              className={`text-sm font-semibold ${
                isFull
                  ? 'text-red-500'
                  : almostFull
                    ? 'text-amber-500'
                    : 'text-brand-accent'
              }`}
            >
              {isFull
                ? 'Fully booked'
                : almostFull
                  ? `Only ${spotsLeft} spots left!`
                  : `${spotsLeft} spots left`
              }
            </span>
          </div>
        </div>

        {/* Capacity bar - only show when at least 1 enrolled */}
        {schedule.enrolledCount > 0 && (
          <div className="mb-4">
            <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, (schedule.enrolledCount / schedule.capacity) * 100)}%` }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className={`h-full rounded-full ${
                  isFull
                    ? 'bg-red-500'
                    : almostFull
                      ? 'bg-amber-500'
                      : 'bg-brand-primary'
                }`}
              />
            </div>
            <div className="flex justify-between mt-1 text-xs text-gray-500 dark:text-gray-400">
              <span>{schedule.enrolledCount} enrolled</span>
              <span>{schedule.capacity} capacity</span>
            </div>
          </div>
        )}

        {/* Quick actions */}
        {showQuickActions && (
          <div className="flex gap-2">
            <motion.button
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={isFull}
              className={`
                flex-1 py-2.5 rounded-xl font-semibold text-sm transition-all
                ${isFull
                  ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                  : isResidential
                    ? 'bg-brand-primary text-white hover:bg-brand-primary/90'
                    : 'bg-brand-accent text-brand-text hover:bg-brand-accent/90'
                }
              `}
            >
              {isFull ? 'Fully Booked' : 'Reserve Spot'}
            </motion.button>

            <Link
              to={`/programs/${schedule.programId}`}
              onClick={(e) => e.stopPropagation()}
              className={`
                flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl font-medium text-sm
                border transition-all hover:bg-gray-50 dark:hover:bg-dark-bgTertiary
                ${isResidential
                  ? 'text-brand-primary border-brand-primary/30'
                  : 'text-brand-accent border-brand-accent/30'
                }
              `}
            >
              Details <ArrowRight size={14} />
            </Link>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default CalendarTimeline;
