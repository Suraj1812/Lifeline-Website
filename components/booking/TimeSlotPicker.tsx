import React from 'react';
import { Loader2 } from 'lucide-react';
import type { AvailableSlot } from '@/types/scheduling';

interface TimeSlotPickerProps {
  slots: AvailableSlot[];
  selectedSlot: AvailableSlot | null;
  onSelectSlot: (slot: AvailableSlot) => void;
  loading?: boolean;
  error?: string | null;
  primaryColor?: string;
}

export default function TimeSlotPicker({
  slots,
  selectedSlot,
  onSelectSlot,
  loading = false,
  error = null,
  primaryColor = '#3B82F6',
}: TimeSlotPickerProps) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 size={20} className="animate-spin text-gray-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-red-600">{error}</p>
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-gray-500">No available times for this date.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
      {slots.map((slot, idx) => {
        const isSelected = selectedSlot?.startTime === slot.startTime;
        return (
          <button
            key={idx}
            onClick={() => onSelectSlot(slot)}
            className={`
              w-full px-4 py-2.5 text-sm font-medium rounded-lg border transition-all text-center
              ${isSelected
                ? 'text-white border-transparent'
                : 'text-gray-900 border-gray-200 hover:border-blue-300'
              }
            `}
            style={isSelected ? { backgroundColor: primaryColor, borderColor: primaryColor } : undefined}
          >
            {slot.displayTime}
          </button>
        );
      })}
    </div>
  );
}
