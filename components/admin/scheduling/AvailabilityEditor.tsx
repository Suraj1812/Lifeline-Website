import React from 'react';
import { Plus, Trash2, Copy } from 'lucide-react';
import type { WeeklyAvailability, TimeSlot, DayOfWeek } from '@/types/scheduling';
import { DAYS_OF_WEEK, DAY_LABELS } from '@/types/scheduling';

interface AvailabilityEditorProps {
  availability: WeeklyAvailability;
  onChange: (availability: WeeklyAvailability) => void;
}

export default function AvailabilityEditor({ availability, onChange }: AvailabilityEditorProps) {
  const addSlot = (day: DayOfWeek) => {
    const slots = availability[day];
    const lastSlot = slots[slots.length - 1];
    const newStart = lastSlot ? lastSlot.end : '09:00';
    const newEnd = incrementTime(newStart, 60);
    onChange({
      ...availability,
      [day]: [...slots, { start: newStart, end: newEnd }],
    });
  };

  const removeSlot = (day: DayOfWeek, index: number) => {
    onChange({
      ...availability,
      [day]: availability[day].filter((_, i) => i !== index),
    });
  };

  const updateSlot = (day: DayOfWeek, index: number, field: keyof TimeSlot, value: string) => {
    const updated = [...availability[day]];
    updated[index] = { ...updated[index], [field]: value };
    onChange({ ...availability, [day]: updated });
  };

  const copyToAll = (sourceDay: DayOfWeek) => {
    const sourceSlots = availability[sourceDay];
    const updated = { ...availability };
    DAYS_OF_WEEK.forEach(day => {
      if (day !== sourceDay) {
        updated[day] = sourceSlots.map(s => ({ ...s }));
      }
    });
    onChange(updated);
  };

  const toggleDay = (day: DayOfWeek) => {
    if (availability[day].length > 0) {
      onChange({ ...availability, [day]: [] });
    } else {
      onChange({ ...availability, [day]: [{ start: '09:00', end: '17:00' }] });
    }
  };

  return (
    <div className="space-y-3">
      {DAYS_OF_WEEK.map(day => (
        <div key={day} className="flex items-start gap-3 py-2 border-b border-gray-100 dark:border-gray-700 last:border-0">
          <div className="w-28 flex-shrink-0 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={availability[day].length > 0}
                onChange={() => toggleDay(day)}
                className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {DAY_LABELS[day].slice(0, 3)}
              </span>
            </label>
          </div>

          <div className="flex-1">
            {availability[day].length === 0 ? (
              <p className="text-sm text-gray-400 dark:text-gray-500 pt-2">Unavailable</p>
            ) : (
              <div className="space-y-2">
                {availability[day].map((slot, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="time"
                      value={slot.start}
                      onChange={e => updateSlot(day, idx, 'start', e.target.value)}
                      className="px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                    />
                    <span className="text-gray-400">-</span>
                    <input
                      type="time"
                      value={slot.end}
                      onChange={e => updateSlot(day, idx, 'end', e.target.value)}
                      className="px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                    />
                    <button
                      onClick={() => removeSlot(day, idx)}
                      className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 pt-1.5">
            {availability[day].length > 0 && (
              <>
                <button
                  onClick={() => addSlot(day)}
                  className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors"
                  title="Add time slot"
                >
                  <Plus size={14} />
                </button>
                <button
                  onClick={() => copyToAll(day)}
                  className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors"
                  title="Copy to all days"
                >
                  <Copy size={14} />
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function incrementTime(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number);
  const totalMinutes = h * 60 + m + minutes;
  const newH = Math.min(Math.floor(totalMinutes / 60), 23);
  const newM = totalMinutes % 60;
  return `${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')}`;
}
