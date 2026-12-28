import React, { useEffect, useState } from 'react';
import { Plus, Trash2, AlertTriangle, Loader2 } from 'lucide-react';
import { getBookingsByProfile } from '@/services/firestoreBookings';
import { updateProfileBlockedDays } from '@/services/firestoreSchedulingProfiles';
import type { BlockedDayRange } from '@/types/scheduling';

type BookingLite = { id: string; startTime: string; status?: string };

interface BlockedDaysPanelProps {
  profileId: string;
  timezone: string;
  initial: BlockedDayRange[];
  onSaved: (ranges: BlockedDayRange[]) => void;
  /** Care Partner self-service: save and bookings go through the CP's own server routes instead of the admin direct writes. */
  save?: (ranges: BlockedDayRange[]) => Promise<void>;
  loadBookings?: () => Promise<BookingLite[]>;
}

const fmtDay = (d: string) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const dayInTz = (iso: string, tz: string): string => {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
};

/** Blocked days for one Care Partner. Dates are in the CP's own time zone. Existing bookings are warned about, never cancelled. */
export default function BlockedDaysPanel({ profileId, timezone, initial, onSaved, save: saveOverride, loadBookings }: BlockedDaysPanelProps) {
  const [ranges, setRanges] = useState<BlockedDayRange[]>(initial);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState<BookingLite[]>([]);

  useEffect(() => {
    let live = true;
    (loadBookings ? loadBookings() : getBookingsByProfile(profileId)).then(b => { if (live) setBookings(b); }).catch(() => { if (live) setBookings([]); });
    return () => { live = false; };
  }, [profileId]);

  const save = async (next: BlockedDayRange[]) => {
    setSaving(true);
    setError('');
    try {
      await (saveOverride ? saveOverride(next) : updateProfileBlockedDays(profileId, next));
      setRanges(next);
      onSaved(next);
    } catch {
      setError('Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const add = async () => {
    if (!from) return;
    const end = to && to >= from ? to : from;
    const range: BlockedDayRange = { from, to: end, ...(note.trim() ? { note: note.trim() } : {}) };
    await save([...ranges, range].sort((a, b) => a.from.localeCompare(b.from)));
    setFrom(''); setTo(''); setNote('');
  };

  const nowIso = new Date().toISOString();
  const affected = (r: BlockedDayRange) =>
    bookings.filter(b => (b.status ?? 'confirmed') === 'confirmed' && b.startTime >= nowIso
      && dayInTz(b.startTime, timezone) >= r.from && dayInTz(b.startTime, timezone) <= r.to);

  const inputCls = 'px-2.5 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100';

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
        Blocked days ({timezone})
      </p>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        On these days no event of this care partner offers a time. Bookings already made are kept.
      </p>

      {ranges.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">No blocked days.</p>}
      {ranges.map((r, i) => {
        const hit = affected(r);
        return (
          <div key={`${r.from}-${r.to}-${i}`} className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  {r.from === r.to ? fmtDay(r.from) : `${fmtDay(r.from)} to ${fmtDay(r.to)}`}
                </p>
                {r.note && <p className="text-xs text-gray-500 dark:text-gray-400 break-words">{r.note}</p>}
              </div>
              <button
                disabled={saving}
                onClick={() => save(ranges.filter((_, j) => j !== i))}
                className="p-1.5 text-gray-400 hover:text-red-500 rounded disabled:opacity-50"
                title="Remove"
                aria-label="Remove blocked days"
              >
                <Trash2 size={14} />
              </button>
            </div>
            {hit.length > 0 && (
              <div className="mt-2 flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 rounded p-2">
                <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">{hit.length} booking{hit.length !== 1 ? 's' : ''} already on these days (not cancelled):</p>
                  <ul className="mt-1 space-y-0.5">
                    {hit.map(b => (
                      <li key={b.id}>
                        {new Date(b.startTime).toLocaleString('en-US', { timeZone: timezone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-gray-500 dark:text-gray-400">From
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} className={`block mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs text-gray-500 dark:text-gray-400">To (optional)
          <input type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} className={`block mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs text-gray-500 dark:text-gray-400 flex-1 min-w-[140px]">Note (optional)
          <input type="text" value={note} maxLength={120} onChange={e => setNote(e.target.value)} className={`block mt-1 w-full ${inputCls}`} />
        </label>
        <button
          onClick={add}
          disabled={!from || saving}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          Block
        </button>
      </div>
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
