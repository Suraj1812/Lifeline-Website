/**
 * Calendar Utility Functions
 * Date helpers for the Upcoming Programs Calendar
 */

import { ProgramSchedule } from '@/types/programSchedule';

/**
 * Parse an ISO date string to a Date object in local timezone
 * This prevents timezone issues where "2026-02-08" becomes Feb 7 in US timezones
 */
export const parseISODate = (dateStr: string): Date => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
};

/**
 * Format a date range for display
 * Examples: "January 20 – February 2, 2026" or "January 20 – 25, 2026"
 */
export const formatDateRange = (startDate: string, endDate: string): string => {
  const start = parseISODate(startDate);
  const end = parseISODate(endDate);

  const dayOptions: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  const fullOptions: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };

  // Same day
  if (startDate === endDate) {
    return start.toLocaleDateString('en-US', fullOptions);
  }

  // Same month and year
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.getDate()}, ${end.getFullYear()}`;
  }

  // Same year
  if (start.getFullYear() === end.getFullYear()) {
    return `${start.toLocaleDateString('en-US', dayOptions)} – ${end.toLocaleDateString('en-US', fullOptions)}`;
  }

  // Different years
  return `${start.toLocaleDateString('en-US', fullOptions)} – ${end.toLocaleDateString('en-US', fullOptions)}`;
};

/**
 * Check if a program is a single-day event
 */
export const isSingleDayProgram = (schedule: ProgramSchedule): boolean => {
  return schedule.startDate === schedule.endDate;
};

/**
 * Get all days in a month as Date objects
 */
export const getMonthDays = (year: number, month: number): Date[] => {
  const days: Date[] = [];
  const date = new Date(year, month, 1);

  while (date.getMonth() === month) {
    days.push(new Date(date));
    date.setDate(date.getDate() + 1);
  }

  return days;
};

/**
 * Get the first day of the week for a month (0 = Sunday, 6 = Saturday)
 */
export const getFirstDayOfMonth = (year: number, month: number): number => {
  return new Date(year, month, 1).getDay();
};

/**
 * Get the number of days in a month
 */
export const getDaysInMonth = (year: number, month: number): number => {
  return new Date(year, month + 1, 0).getDate();
};

/**
 * Check if a date falls within a schedule's date range
 */
export const isDateInSchedule = (date: Date, schedule: ProgramSchedule): boolean => {
  const dateStr = formatDateToISO(date);
  return dateStr >= schedule.startDate && dateStr <= schedule.endDate;
};

/**
 * Check if a schedule starts on a specific date
 */
export const schedulesStartsOnDate = (date: Date, schedule: ProgramSchedule): boolean => {
  return formatDateToISO(date) === schedule.startDate;
};

/**
 * Format a Date object to ISO date string (YYYY-MM-DD)
 */
export const formatDateToISO = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Check if two dates are the same day
 */
export const isSameDay = (date1: Date, date2: Date): boolean => {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
};

/**
 * Check if a date is today
 */
export const isToday = (date: Date): boolean => {
  return isSameDay(date, new Date());
};

/**
 * Check if a date is in the past
 */
export const isPastDate = (date: Date): boolean => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);
  return date < today;
};

/**
 * Add months to a date
 */
export const addMonths = (date: Date, months: number): Date => {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
};

/**
 * Subtract months from a date
 */
export const subMonths = (date: Date, months: number): Date => {
  return addMonths(date, -months);
};

/**
 * Get month name
 */
export const getMonthName = (date: Date): string => {
  return date.toLocaleDateString('en-US', { month: 'long' });
};

/**
 * Get month and year string
 */
export const getMonthYearString = (date: Date): string => {
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

/**
 * Group schedules by month
 */
export const groupSchedulesByMonth = (schedules: ProgramSchedule[]): Record<string, ProgramSchedule[]> => {
  return schedules.reduce((acc, schedule) => {
    const date = parseISODate(schedule.startDate);
    const monthKey = getMonthYearString(date);

    if (!acc[monthKey]) {
      acc[monthKey] = [];
    }
    acc[monthKey].push(schedule);

    return acc;
  }, {} as Record<string, ProgramSchedule[]>);
};

/**
 * Get schedules that are active on a specific date
 */
export const getSchedulesForDate = (date: Date, schedules: ProgramSchedule[]): ProgramSchedule[] => {
  return schedules.filter(schedule => isDateInSchedule(date, schedule));
};

/**
 * Get schedules that start on a specific date
 */
export const getSchedulesStartingOnDate = (date: Date, schedules: ProgramSchedule[]): ProgramSchedule[] => {
  return schedules.filter(schedule => schedulesStartsOnDate(date, schedule));
};

/**
 * Calculate spots remaining
 */
export const getSpotsRemaining = (schedule: ProgramSchedule): number => {
  return Math.max(0, schedule.capacity - schedule.enrolledCount);
};

/**
 * Check if a schedule is fully booked
 */
export const isFullyBooked = (schedule: ProgramSchedule): boolean => {
  return getSpotsRemaining(schedule) <= 0;
};

/**
 * Check if a schedule is almost full (3 or fewer spots)
 */
export const isAlmostFull = (schedule: ProgramSchedule): boolean => {
  const spots = getSpotsRemaining(schedule);
  return spots > 0 && spots <= 3;
};

/**
 * Check if enrollment is still open for a schedule
 */
export const isEnrollmentOpen = (schedule: ProgramSchedule): boolean => {
  const today = formatDateToISO(new Date());
  const enrollmentCutoff = schedule.lastEnrollmentDate || schedule.startDate;
  return enrollmentCutoff >= today;
};

/**
 * Get the enrollment cutoff date for display
 */
export const getEnrollmentCutoffDate = (schedule: ProgramSchedule): string => {
  return schedule.lastEnrollmentDate || schedule.startDate;
};

/**
 * Format enrollment cutoff for display
 */
export const formatEnrollmentCutoff = (schedule: ProgramSchedule): string => {
  const cutoffDate = parseISODate(getEnrollmentCutoffDate(schedule));
  return cutoffDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

/**
 * Calculate the number of days until a schedule starts
 */
export const getDaysUntilStart = (schedule: ProgramSchedule): number => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startDate = parseISODate(schedule.startDate);
  const diffTime = startDate.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

/**
 * Get a human-readable time until start
 */
export const getTimeUntilStart = (schedule: ProgramSchedule): string => {
  const days = getDaysUntilStart(schedule);

  if (days < 0) return 'Started';
  if (days === 0) return 'Starts today';
  if (days === 1) return 'Starts tomorrow';
  if (days < 7) return `Starts in ${days} days`;
  if (days < 14) return 'Starts next week';
  if (days < 30) return `Starts in ${Math.ceil(days / 7)} weeks`;
  if (days < 60) return 'Starts next month';
  return `Starts in ${Math.ceil(days / 30)} months`;
};

/**
 * Sort schedules by start date
 */
export const sortSchedulesByDate = (schedules: ProgramSchedule[]): ProgramSchedule[] => {
  return [...schedules].sort((a, b) => a.startDate.localeCompare(b.startDate));
};

/**
 * Filter schedules to only show upcoming ones
 */
export const filterUpcomingSchedules = (schedules: ProgramSchedule[]): ProgramSchedule[] => {
  const today = formatDateToISO(new Date());
  return schedules.filter(schedule => {
    const enrollmentCutoff = schedule.lastEnrollmentDate || schedule.startDate;
    return (
      enrollmentCutoff >= today &&
      schedule.isVisible &&
      (schedule.status === 'upcoming' || schedule.status === 'in-progress')
    );
  });
};
