import React, { useState } from 'react';
import { Plus, Trash2, Calendar } from 'lucide-react';
import type { DateOverride, TimeSlot } from '@/types/scheduling';

interface DateOverrideEditorProps {
  overrides: DateOverride[];
  onChange: (overrides: DateOverride[]) => void;
}

export default function DateOverrideEditor({ overrides, onChange }: DateOverrideEditorProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newAvailable, setNewAvailable] = useState(true);
  const [newReason, setNewReason] = useState('');
  const [newSlots, setNewSlots] = useState<TimeSlot[]>([{ start: '09:00', end: '17:00' }]);

  const addOverride = () => {
    if (!newDate) return;
    const override: DateOverride = {
      date: newDate,
      available: newAvailable,
      reason: newReason || undefined,
      slots: newAvailable ? newSlots : undefined,
    };
    onChange([...overrides, override].sort((a, b) => a.date.localeCompare(b.date)));
    setShowAdd(false);
    setNewDate('');
    setNewReason('');
    setNewAvailable(true);
    setNewSlots([{ start: '09:00', end: '17:00' }]);
  };

  const removeOverride = (index: number) => {
    onChange(overrides.filter((_, i) => i !== index));
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="space-y-3">
      {overrides.length === 0 && !showAdd && (
        <p className="text-sm text-gray-500 dark:text-gray-400">No date overrides configured.</p>
      )}

      {overrides.map((override, idx) => (
        <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
          <div className="flex items-center gap-3">
            <Calendar size={16} className="text-gray-400" />
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                {formatDate(override.date)}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {override.available
                  ? override.slots?.map(s => `${s.start} - ${s.end}`).join(', ') || 'Available'
                  : 'Unavailable'}
                {override.reason && ` - ${override.reason}`}
              </p>
            </div>
          </div>
          <button
            onClick={() => removeOverride(idx)}
            className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}

      {showAdd ? (
        <div className="p-4 border border-gray-200 dark:border-gray-600 rounded-lg space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Date</label>
              <input
                type="date"
                value={newDate}
                onChange={e => setNewDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Reason (optional)</label>
              <input
                type="text"
                value={newReason}
                onChange={e => setNewReason(e.target.value)}
                placeholder="e.g., Holiday"
                className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                checked={!newAvailable}
                onChange={() => setNewAvailable(false)}
                className="text-blue-600"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">Unavailable</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                checked={newAvailable}
                onChange={() => setNewAvailable(true)}
                className="text-blue-600"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">Custom hours</span>
            </label>
          </div>

          {newAvailable && (
            <div className="space-y-2">
              {newSlots.map((slot, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="time"
                    value={slot.start}
                    onChange={e => {
                      const updated = [...newSlots];
                      updated[idx] = { ...updated[idx], start: e.target.value };
                      setNewSlots(updated);
                    }}
                    className="px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  />
                  <span className="text-gray-400">-</span>
                  <input
                    type="time"
                    value={slot.end}
                    onChange={e => {
                      const updated = [...newSlots];
                      updated[idx] = { ...updated[idx], end: e.target.value };
                      setNewSlots(updated);
                    }}
                    className="px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  />
                  {newSlots.length > 1 && (
                    <button
                      onClick={() => setNewSlots(newSlots.filter((_, i) => i !== idx))}
                      className="p-1 text-gray-400 hover:text-red-500"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
              <button
                onClick={() => setNewSlots([...newSlots, { start: '09:00', end: '17:00' }])}
                className="text-xs text-blue-600 hover:text-blue-700"
              >
                + Add time slot
              </button>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              onClick={addOverride}
              disabled={!newDate}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              Add Override
            </button>
            <button
              onClick={() => setShowAdd(false)}
              className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
        >
          <Plus size={14} />
          Add date override
        </button>
      )}
    </div>
  );
}
