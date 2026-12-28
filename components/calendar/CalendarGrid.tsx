/**
 * CalendarGrid Component
 * Compact, visually appealing month calendar view for upcoming programs
 */

import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Home, Laptop } from 'lucide-react';
import { ProgramSchedule } from '@/types/programSchedule';
import {
  getFirstDayOfMonth,
  getDaysInMonth,
  isToday,
  getMonthYearString,
  getSchedulesForDate,
  formatDateToISO,
  parseISODate,
} from './calendarUtils';

interface CalendarGridProps {
  currentMonth: Date;
  schedules: ProgramSchedule[];
  onNavigate: (direction: 'prev' | 'next') => void;
  onDateClick: (date: Date, schedules: ProgramSchedule[]) => void;
  onScheduleClick: (schedule: ProgramSchedule) => void;
  className?: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarGrid: React.FC<CalendarGridProps> = ({
  currentMonth,
  schedules,
  onNavigate,
  onDateClick,
  onScheduleClick,
  className = '',
}) => {
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDayOfMonth = getFirstDayOfMonth(year, month);
  const daysInMonth = getDaysInMonth(year, month);
  const today = new Date();
  const todayStr = formatDateToISO(today);

  // Generate calendar grid cells
  const calendarDays = useMemo(() => {
    const days: (Date | null)[] = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    return days;
  }, [year, month, firstDayOfMonth, daysInMonth]);

  // Get schedules by date
  const schedulesByDate = useMemo(() => {
    const map = new Map<string, ProgramSchedule[]>();
    calendarDays.forEach(date => {
      if (date) {
        const dateSchedules = getSchedulesForDate(date, schedules);
        if (dateSchedules.length > 0) {
          map.set(formatDateToISO(date), dateSchedules);
        }
      }
    });
    return map;
  }, [calendarDays, schedules]);

  // Find event bars that span multiple days
  const eventBars = useMemo(() => {
    return schedules.map(schedule => {
      const startDate = parseISODate(schedule.startDate);
      const endDate = parseISODate(schedule.endDate);
      return { schedule, startDate, endDate };
    });
  }, [schedules]);

  return (
    <div className={`bg-white dark:bg-dark-bg rounded-2xl border border-gray-200 dark:border-dark-border overflow-hidden ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-brand-primary/5 to-brand-accent/5 dark:from-brand-primary/10 dark:to-brand-accent/10 border-b border-gray-100 dark:border-dark-border">
        <motion.button
          onClick={() => onNavigate('prev')}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-dark-bgTertiary transition-colors"
        >
          <ChevronLeft size={18} className="text-gray-600 dark:text-gray-400" />
        </motion.button>

        <AnimatePresence mode="wait">
          <motion.h3
            key={getMonthYearString(currentMonth)}
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="text-base font-semibold text-brand-text dark:text-dark-text"
          >
            {getMonthYearString(currentMonth)}
          </motion.h3>
        </AnimatePresence>

        <motion.button
          onClick={() => onNavigate('next')}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-dark-bgTertiary transition-colors"
        >
          <ChevronRight size={18} className="text-gray-600 dark:text-gray-400" />
        </motion.button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 bg-gray-50 dark:bg-dark-bgSecondary">
        {WEEKDAYS.map(day => (
          <div
            key={day}
            className="py-2 text-center text-xs font-medium text-gray-500 dark:text-gray-400"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7">
        {calendarDays.map((date, index) => {
          if (!date) {
            return (
              <div
                key={`empty-${index}`}
                className="h-16 border-t border-r border-gray-100 dark:border-dark-border/50 bg-gray-50/30 dark:bg-dark-bgSecondary/20 last:border-r-0"
              />
            );
          }

          const dateStr = formatDateToISO(date);
          const daySchedules = schedulesByDate.get(dateStr) || [];
          const hasSchedules = daySchedules.length > 0;
          const isCurrentDay = dateStr === todayStr;
          const isPast = dateStr < todayStr;
          const dayOfWeek = date.getDay();
          const isLastInRow = dayOfWeek === 6;

          // Check which events start, continue, or end on this day
          const eventsOnDay = eventBars.filter(({ startDate, endDate }) => {
            return date >= startDate && date <= endDate;
          });

          return (
            <motion.div
              key={dateStr}
              onClick={() => hasSchedules && onScheduleClick(daySchedules[0])}
              whileHover={hasSchedules ? { backgroundColor: 'rgba(45, 139, 111, 0.05)' } : undefined}
              className={`
                h-16 p-1 border-t border-r border-gray-100 dark:border-dark-border/50 relative
                ${isLastInRow ? 'border-r-0' : ''}
                ${hasSchedules ? 'cursor-pointer' : ''}
                ${isPast && !isCurrentDay ? 'bg-gray-50/50 dark:bg-dark-bgSecondary/30' : ''}
              `}
            >
              {/* Day number */}
              <div className="flex justify-center">
                <span
                  className={`
                    inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium
                    ${isCurrentDay
                      ? 'bg-brand-primary text-white'
                      : isPast
                        ? 'text-gray-400 dark:text-gray-500'
                        : 'text-gray-700 dark:text-gray-300'
                    }
                  `}
                >
                  {date.getDate()}
                </span>
              </div>

              {/* Event indicators */}
              <div className="mt-1 space-y-0.5 overflow-hidden">
                {eventsOnDay.slice(0, 2).map(({ schedule, startDate, endDate }) => {
                  const isStart = formatDateToISO(startDate) === dateStr;
                  const isEnd = formatDateToISO(endDate) === dateStr;
                  const isResidential = schedule.programType === 'residential';

                  return (
                    <motion.button
                      key={schedule.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onScheduleClick(schedule);
                      }}
                      whileHover={{ scale: 1.02 }}
                      className={`
                        w-full h-5 text-[10px] font-medium flex items-center px-1.5 truncate
                        ${isResidential
                          ? 'bg-brand-primary text-white'
                          : 'bg-brand-accent text-brand-text'
                        }
                        ${isStart ? 'rounded-l-full ml-0' : '-ml-1'}
                        ${isEnd ? 'rounded-r-full mr-0' : '-mr-1'}
                        ${!isStart && !isEnd ? '' : ''}
                      `}
                      title={schedule.programName}
                    >
                      {isStart && (
                        <>
                          {isResidential ? <Home size={10} className="mr-0.5 flex-shrink-0" /> : <Laptop size={10} className="mr-0.5 flex-shrink-0" />}
                          <span className="truncate">{schedule.programName.split(' ').slice(0, 2).join(' ')}</span>
                        </>
                      )}
                    </motion.button>
                  );
                })}
                {eventsOnDay.length > 2 && (
                  <div className="text-[9px] text-gray-500 text-center">
                    +{eventsOnDay.length - 2}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 py-2 border-t border-gray-100 dark:border-dark-border bg-gray-50/50 dark:bg-dark-bgSecondary/30">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-brand-primary" />
          <span className="text-xs text-gray-500 dark:text-gray-400">Residential</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-brand-accent" />
          <span className="text-xs text-gray-500 dark:text-gray-400">At Home</span>
        </div>
      </div>
    </div>
  );
};

export default CalendarGrid;
