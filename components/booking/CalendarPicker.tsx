import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, addMonths, subMonths, isSameMonth, isSameDay, isAfter, isBefore } from 'date-fns';

interface CalendarPickerProps {
  selectedDate: string | null; // YYYY-MM-DD
  onSelectDate: (date: string) => void;
  minDate?: Date;
  maxDate?: Date;
  availableDays?: number[]; // 0=Sun, 1=Mon, etc.
  availableDates?: string[]; // specific YYYY-MM-DD dates (from dateOverrides)
  primaryColor?: string;
  initialMonth?: Date; // month to open on when no date is selected yet (e.g. the camp's month)
}

export default function CalendarPicker({
  selectedDate,
  onSelectDate,
  minDate,
  maxDate,
  availableDays,
  availableDates,
  primaryColor = '#3B82F6',
  initialMonth,
}: CalendarPickerProps) {
  const [currentMonth, setCurrentMonth] = useState(() => {
    if (selectedDate) return new Date(selectedDate + 'T00:00:00');
    if (initialMonth) return initialMonth;
    return new Date();
  });

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth));
    const end = endOfWeek(endOfMonth(currentMonth));
    const result: Date[] = [];
    let day = start;
    while (day <= end) {
      result.push(day);
      day = addDays(day, 1);
    }
    return result;
  }, [currentMonth]);

  const isDateAvailable = (date: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isBefore(date, today)) return false;
    if (minDate && isBefore(date, minDate)) return false;
    if (maxDate && isAfter(date, maxDate)) return false;

    // If specific dates are provided (camp dates), check those first
    if (availableDates && availableDates.length > 0) {
      const dateStr = format(date, 'yyyy-MM-dd');
      return availableDates.includes(dateStr);
    }

    // Otherwise fall back to day-of-week check
    if (availableDays && !availableDays.includes(date.getDay())) return false;
    return true;
  };

  const handleDateClick = (date: Date) => {
    if (!isDateAvailable(date)) return;
    onSelectDate(format(date, 'yyyy-MM-dd'));
  };

  const selectedObj = selectedDate ? new Date(selectedDate + 'T00:00:00') : null;

  return (
    <div className="select-none">
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          aria-label="Previous month"
          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
        >
          <ChevronLeft size={18} />
        </button>
        <h3 className="text-sm font-semibold text-gray-900">
          {format(currentMonth, 'MMMM yyyy')}
        </h3>
        <button
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          aria-label="Next month"
          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 mb-1">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
          <div key={d} className="text-center text-xs font-medium text-gray-500 py-1.5">
            {d}
          </div>
        ))}
      </div>

      {/* Helper text */}
      {!selectedDate && (
        <p className="text-xs text-gray-400 text-center mb-2">Select an available date to see time slots</p>
      )}

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-0.5">
        {days.map((day, idx) => {
          const inMonth = isSameMonth(day, currentMonth);
          const available = isDateAvailable(day);
          const selected = selectedObj && isSameDay(day, selectedObj);
          const isToday = isSameDay(day, new Date());

          return (
            <button
              key={idx}
              onClick={() => handleDateClick(day)}
              disabled={!available || !inMonth}
              aria-label={format(day, 'EEEE, MMMM d, yyyy')}
              aria-selected={!!selected}
              className={`
                relative w-full aspect-square flex items-center justify-center text-sm rounded-lg transition-all
                ${!inMonth ? 'text-gray-300 cursor-default' : ''}
                ${inMonth && !available ? 'text-gray-300 cursor-not-allowed' : ''}
                ${inMonth && available && !selected ? 'text-gray-900 hover:bg-gray-100 cursor-pointer font-semibold' : ''}
                ${selected ? 'text-white font-semibold' : ''}
              `}
              style={selected ? { backgroundColor: primaryColor } : undefined}
            >
              {format(day, 'd')}
              {inMonth && available && !selected && (
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full" style={{ backgroundColor: primaryColor }} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
