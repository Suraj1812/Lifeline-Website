import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Home, Laptop } from 'lucide-react';
import { ProgramSchedule, STATUS_COLORS } from '../../../types/programSchedule';

// Firestore docs can carry status values outside the known set — neutral fallback instead of crashing.
const getStatusStyle = (status: ProgramSchedule['status']) =>
  STATUS_COLORS[status] ?? {
    bg: 'bg-gray-100 dark:bg-gray-800',
    text: 'text-gray-600 dark:text-gray-400',
    label: String(status || 'Unknown'),
  };

interface ScheduleCalendarProps {
  schedules: ProgramSchedule[];
  onScheduleClick?: (schedule: ProgramSchedule) => void;
  onDateClick?: (date: Date) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const ScheduleCalendar: React.FC<ScheduleCalendarProps> = ({
  schedules,
  onScheduleClick,
  onDateClick,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  // Get the first day of the month and total days
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const lastDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
  const startingDayOfWeek = firstDayOfMonth.getDay();
  const daysInMonth = lastDayOfMonth.getDate();

  // Navigate months
  const goToPreviousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    setSelectedDate(null);
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    setSelectedDate(null);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
    setSelectedDate(null);
  };

  // Get schedules for a specific date
  const getSchedulesForDate = (date: Date): ProgramSchedule[] => {
    const dateStr = date.toISOString().split('T')[0];
    return schedules.filter((schedule) => {
      return dateStr >= schedule.startDate && dateStr <= schedule.endDate;
    });
  };

  // Check if date is today
  const isToday = (day: number) => {
    const today = new Date();
    return (
      day === today.getDate() &&
      currentDate.getMonth() === today.getMonth() &&
      currentDate.getFullYear() === today.getFullYear()
    );
  };

  // Handle date click
  const handleDateClick = (day: number) => {
    const clickedDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    setSelectedDate(clickedDate);
    onDateClick?.(clickedDate);
  };

  // Get schedules for selected date
  const selectedDateSchedules = useMemo(() => {
    if (!selectedDate) return [];
    return getSchedulesForDate(selectedDate);
  }, [selectedDate, schedules]);

  // Generate calendar grid
  const calendarDays = useMemo(() => {
    const days = [];

    // Empty cells before the first day
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }

    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(day);
    }

    return days;
  }, [startingDayOfWeek, daysInMonth]);

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-sm border border-gray-100 dark:border-dark-border overflow-hidden">
      {/* Calendar Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-dark-border">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
          </h2>
          <button
            onClick={goToToday}
            className="px-3 py-1 text-sm font-medium text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-colors"
          >
            Today
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={goToPreviousMonth}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
          <button
            onClick={goToNextMonth}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <ChevronRight className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
        </div>
      </div>

      <div className="flex">
        {/* Calendar Grid */}
        <div className="flex-1 p-4">
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-xs font-semibold text-gray-500 dark:text-gray-400 py-2"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Days */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((day, index) => {
              if (day === null) {
                return <div key={`empty-${index}`} className="h-20" />;
              }

              const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
              const daySchedules = getSchedulesForDate(date);
              const isSelected =
                selectedDate &&
                day === selectedDate.getDate() &&
                currentDate.getMonth() === selectedDate.getMonth() &&
                currentDate.getFullYear() === selectedDate.getFullYear();

              return (
                <motion.button
                  key={day}
                  onClick={() => handleDateClick(day)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`h-20 p-1 rounded-lg border transition-all text-left ${
                    isSelected
                      ? 'border-brand-primary bg-brand-primary/5 dark:bg-brand-primary/10'
                      : 'border-transparent hover:bg-gray-50 dark:hover:bg-dark-bgTertiary'
                  }`}
                >
                  <div
                    className={`text-sm font-medium mb-1 w-6 h-6 flex items-center justify-center rounded-full ${
                      isToday(day)
                        ? 'bg-brand-primary text-white'
                        : 'text-gray-900 dark:text-white'
                    }`}
                  >
                    {day}
                  </div>

                  {/* Schedule Dots */}
                  <div className="flex flex-wrap gap-0.5">
                    {daySchedules.slice(0, 3).map((schedule, i) => (
                      <div
                        key={schedule.id}
                        className={`w-2 h-2 rounded-full ${
                          schedule.programType === 'residential'
                            ? 'bg-brand-primary'
                            : 'bg-brand-accent'
                        }`}
                        title={schedule.programName}
                      />
                    ))}
                    {daySchedules.length > 3 && (
                      <span className="text-[10px] text-gray-500">+{daySchedules.length - 3}</span>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-6 mt-4 pt-4 border-t border-gray-100 dark:border-dark-border">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-brand-primary" />
              <span className="text-sm text-gray-600 dark:text-gray-400">Residential</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-brand-accent" />
              <span className="text-sm text-gray-600 dark:text-gray-400">Digital</span>
            </div>
          </div>
        </div>

        {/* Selected Date Panel */}
        <AnimatePresence mode="wait">
          {selectedDate && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="border-l border-gray-100 dark:border-dark-border overflow-hidden"
            >
              <div className="w-[280px] p-4">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
                  {selectedDate.toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                  })}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  {selectedDateSchedules.length} schedule(s)
                </p>

                {selectedDateSchedules.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500 dark:text-gray-400">No schedules on this date</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedDateSchedules.map((schedule) => (
                      <motion.button
                        key={schedule.id}
                        onClick={() => onScheduleClick?.(schedule)}
                        whileHover={{ x: 4 }}
                        className="w-full text-left p-3 rounded-xl bg-gray-50 dark:bg-dark-bg hover:bg-gray-100 dark:hover:bg-dark-bgTertiary transition-colors"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          {schedule.programType === 'residential' ? (
                            <Home className="w-3.5 h-3.5 text-brand-primary" />
                          ) : (
                            <Laptop className="w-3.5 h-3.5 text-brand-accent" />
                          )}
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full ${
                              getStatusStyle(schedule.status).bg
                            } ${getStatusStyle(schedule.status).text}`}
                          >
                            {getStatusStyle(schedule.status).label}
                          </span>
                        </div>
                        <p className="font-medium text-gray-900 dark:text-white text-sm">
                          {schedule.programName}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {schedule.enrolledCount}/{schedule.capacity} enrolled
                        </p>
                      </motion.button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default ScheduleCalendar;
