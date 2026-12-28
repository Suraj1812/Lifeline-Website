import React, { useMemo, useState } from 'react';
import type { EventType, TimeSlot } from '@/types/scheduling';
import {
  MAX_CAMP_RANGE_DAYS,
  campDaysInRange,
  checkCampRange,
  findCampOverlaps,
  formatCampDateRanges,
  shortDayLabel,
  toLocalDateKey,
} from '@/utils/campDates';

interface CampDateRangePickerProps {
  existingDates: string[];
  otherEvents: EventType[];
  hostName?: string;
  cpProfileId?: string | null;
  onAdd: (dates: string[], slot: TimeSlot) => void;
}

/**
 * "+ Add Camp Date Range": pick a start and end day, see every day in between as a chip,
 * tap days on or off, then add them. Weekends start off unless "Include weekends" is ticked.
 * Days are worked out by utils/campDates so they are the same in every timezone.
 */
export default function CampDateRangePicker({ existingDates, otherEvents, hostName, cpProfileId, onAdd }: CampDateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [includeWeekends, setIncludeWeekends] = useState(false);
  const [rangeStartTime, setRangeStartTime] = useState('09:00');
  const [rangeEndTime, setRangeEndTime] = useState('17:00');
  // Days the person tapped; anything not here follows the weekend rule.
  const [tapped, setTapped] = useState<Record<string, boolean>>({});

  const problem = rangeStart && rangeEnd ? checkCampRange(rangeStart, rangeEnd) : null;
  const days = useMemo(() => campDaysInRange(rangeStart, rangeEnd), [rangeStart, rangeEnd]);
  const already = useMemo(() => new Set(existingDates), [existingDates]);

  const isOn = (date: string, isWeekend: boolean) => tapped[date] ?? (!isWeekend || includeWeekends);
  const addable = days.filter(d => !already.has(d.date));
  const chosen = addable.filter(d => isOn(d.date, d.isWeekend)).map(d => d.date);
  const skipped = addable.filter(d => !isOn(d.date, d.isWeekend)).map(d => shortDayLabel(d.date));

  // Only the days about to be added can clash; switched-off days would not be saved.
  const chosenKey = chosen.join(',');
  const overlaps = useMemo(
    () => findCampOverlaps(chosenKey ? chosenKey.split(',') : [], otherEvents, toLocalDateKey(new Date())),
    [chosenKey, otherEvents],
  );
  const overlapDates = new Set(overlaps.flatMap(o => o.dates));

  const toggleWeekends = (checked: boolean) => {
    setIncludeWeekends(checked);
    setTapped(prev => {
      const next = { ...prev };
      for (const d of days) if (d.isWeekend) delete next[d.date];
      return next;
    });
  };

  const add = () => {
    if (chosen.length === 0) return;
    onAdd(chosen, { start: rangeStartTime, end: rangeEndTime });
    setOpen(false);
    setRangeStart('');
    setRangeEnd('');
    setTapped({});
  };

  const inputClass = 'w-full px-3 py-2 text-sm bg-gray-900 border border-gray-600 rounded-lg text-gray-200';

  return (
    <div className="mb-4">
      <button type="button" onClick={() => setOpen(!open)}
        className="text-sm text-blue-400 hover:text-blue-300 font-medium">
        {open ? '✕ Cancel' : '+ Add Camp Date Range'}
      </button>
      {open && (
        <div className="mt-3 p-4 bg-gray-800 rounded-lg border border-gray-700 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="camp-range-start" className="block text-xs text-gray-400 mb-1">Start date</label>
              <input id="camp-range-start" type="date" value={rangeStart} onChange={e => setRangeStart(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="camp-range-end" className="block text-xs text-gray-400 mb-1">End date</label>
              <input id="camp-range-end" type="date" value={rangeEnd} min={rangeStart || undefined} onChange={e => setRangeEnd(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="camp-range-start-time" className="block text-xs text-gray-400 mb-1">Start time</label>
              <input id="camp-range-start-time" type="time" value={rangeStartTime} onChange={e => setRangeStartTime(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="camp-range-end-time" className="block text-xs text-gray-400 mb-1">End time</label>
              <input id="camp-range-end-time" type="time" value={rangeEndTime} onChange={e => setRangeEndTime(e.target.value)} className={inputClass} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" checked={includeWeekends} onChange={e => toggleWeekends(e.target.checked)}
              className="rounded border-gray-600" />
            Include weekends
          </label>

          {problem === 'reversed' && (
            <p role="alert" className="text-xs text-amber-300">The end date is before the start date.</p>
          )}
          {problem === 'too-long' && (
            <p role="alert" className="text-xs text-amber-300">
              A camp range can be at most {MAX_CAMP_RANGE_DAYS} days. Pick a shorter range.
            </p>
          )}

          {days.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 mb-2">Days to add — tap a day to switch it on or off</p>
              <div role="group" aria-label="Days to add" className="flex flex-wrap gap-2">
                {days.map(d => {
                  const label = shortDayLabel(d.date);
                  const clash = overlapDates.has(d.date) ? ' ring-2 ring-amber-400' : '';
                  if (already.has(d.date)) {
                    return (
                      <button key={d.date} type="button" disabled
                        className={`px-2.5 py-1.5 text-xs rounded-md border border-dashed border-gray-600 text-gray-400 cursor-not-allowed${clash}`}>
                        {label} <span className="text-[10px] uppercase tracking-wide">added</span>
                      </button>
                    );
                  }
                  const on = isOn(d.date, d.isWeekend);
                  return (
                    <button key={d.date} type="button" aria-pressed={on}
                      onClick={() => setTapped(prev => ({ ...prev, [d.date]: !on }))}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors${clash} ${
                        on
                          ? 'bg-blue-600 border-blue-500 text-white hover:bg-blue-500'
                          : 'bg-gray-900 border-gray-700 text-gray-400 hover:text-gray-200'
                      }`}>
                      {label}
                    </button>
                  );
                })}
              </div>
              {skipped.length > 0 && (
                <p className="mt-2 text-xs text-gray-400">
                  {skipped.length <= 6 ? `Skipping ${skipped.join(', ')}` : `Skipping ${skipped.length} days`}
                </p>
              )}
            </div>
          )}

          {overlaps.map(o => (
            <div key={o.eventId} role="status"
              className="p-3 text-xs rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-200">
              {hostName || 'This Care Partner'} already has an active camp on {o.dates.length} of these days (outlined in amber):
              {' '}“{o.eventName}” ({formatCampDateRanges(o.dates)}).{' '}
              <a href={`/admin/scheduling/event-types/${o.eventId}${cpProfileId ? `?cpProfileId=${cpProfileId}` : ''}`}
                target="_blank" rel="noopener noreferrer" className="underline font-medium hover:text-amber-100">
                Open it ↗
              </a>
            </div>
          ))}

          <button type="button" onClick={add} disabled={chosen.length === 0}
            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed font-medium">
            {days.length > 0 ? `Add ${chosen.length} camp date${chosen.length === 1 ? '' : 's'}` : 'Generate Camp Dates'}
          </button>
        </div>
      )}
    </div>
  );
}
