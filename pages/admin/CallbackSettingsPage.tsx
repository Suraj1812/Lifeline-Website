/**
 * /admin/callback-settings — configure the offered "preferred callback time" windows
 * for the DYH landing page step.
 *
 * Writes the single shared doc lifeline_ops/callback_settings (read by the LP via
 * GET /api/landing/callback-config and validated by POST /api/landing/callback).
 * This is NOT the Calendly scheduling system — it only bounds which day/time options a
 * lead may pick as a callback preference.
 */
import React, { useEffect, useState } from 'react';
import { Save, Loader2, Clock } from 'lucide-react';
import { getCallbackSettings, saveCallbackSettings } from '@/services/firestoreCallbackSettings';
import { DEFAULT_CALLBACK_SETTINGS, type CallbackSettings } from '@/types/callbackSettings';
import { useToast } from '@/contexts/ToastContext';

const WEEKDAYS: { idx: number; label: string }[] = [
  { idx: 1, label: 'Mon' },
  { idx: 2, label: 'Tue' },
  { idx: 3, label: 'Wed' },
  { idx: 4, label: 'Thu' },
  { idx: 5, label: 'Fri' },
  { idx: 6, label: 'Sat' },
  { idx: 0, label: 'Sun' },
];

// US-focused business zones (the calling team is US-based). The currently-saved
// value is always included so an unusual saved zone isn't silently dropped.
const TZ_OPTIONS = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
];

const SLOT_OPTIONS = [15, 20, 30, 60];

export default function CallbackSettingsPage() {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CallbackSettings>(DEFAULT_CALLBACK_SETTINGS);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await getCallbackSettings();
        if (!cancelled) setForm(s);
      } catch {
        if (!cancelled) error('Could not load settings', 'Showing defaults — saving will create the config.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleDay = (idx: number) => {
    setForm((f) => ({
      ...f,
      days: f.days.includes(idx) ? f.days.filter((d) => d !== idx) : [...f.days, idx].sort((a, b) => a - b),
    }));
  };

  const validate = (): string | null => {
    if (form.days.length === 0) return 'Pick at least one day.';
    if (!/^\d{1,2}:\d{2}$/.test(form.dailyStart) || !/^\d{1,2}:\d{2}$/.test(form.dailyEnd)) return 'Start/end must be HH:mm.';
    const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
    if (toMin(form.dailyEnd) <= toMin(form.dailyStart)) return 'End time must be after start time.';
    if (form.slotMinutes <= 0) return 'Slot length must be positive.';
    if (form.minNoticeHours < 0) return 'Minimum notice cannot be negative.';
    if (form.maxDaysOut <= 0) return 'Days out must be positive.';
    return null;
  };

  const handleSave = async () => {
    const problem = validate();
    if (problem) {
      error('Check the form', problem);
      return;
    }
    setSaving(true);
    try {
      await saveCallbackSettings(form);
      success('Callback times saved', 'Leads will see the updated options within ~5 minutes.');
    } catch (e) {
      error('Save failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const tzList = TZ_OPTIONS.includes(form.businessTimezone) ? TZ_OPTIONS : [form.businessTimezone, ...TZ_OPTIONS];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-gray-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary">
          <Clock className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Callback Times</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            When landing-page leads can choose to be called. (Not a booking — just the times offered.)
          </p>
        </div>
      </div>

      <div className="space-y-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        {/* Enabled */}
        <label className="flex items-center justify-between">
          <span>
            <span className="block font-medium text-gray-900 dark:text-gray-100">Offer a callback-time step</span>
            <span className="block text-sm text-gray-500">When off, leads skip straight to the thank-you page.</span>
          </span>
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
            className="h-5 w-5 accent-brand-primary"
          />
        </label>

        {/* Days */}
        <div>
          <label className="mb-2 block font-medium text-gray-900 dark:text-gray-100">Available days</label>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((d) => {
              const on = form.days.includes(d.idx);
              return (
                <button
                  key={d.idx}
                  type="button"
                  onClick={() => toggleDay(d.idx)}
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                    on
                      ? 'border-brand-primary bg-brand-primary text-white'
                      : 'border-gray-300 bg-white text-gray-700 hover:border-brand-primary dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hours + timezone */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Start</label>
            <input
              type="time"
              value={form.dailyStart}
              onChange={(e) => setForm((f) => ({ ...f, dailyStart: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">End</label>
            <input
              type="time"
              value={form.dailyEnd}
              onChange={(e) => setForm((f) => ({ ...f, dailyEnd: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Time zone</label>
            <select
              value={form.businessTimezone}
              onChange={(e) => setForm((f) => ({ ...f, businessTimezone: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            >
              {tzList.map((tz) => (
                <option key={tz} value={tz}>{tz.replace('America/', '').replace('Pacific/', '').replace('_', ' ')}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="-mt-3 text-xs text-gray-500">
          Hours are in your business time zone. Leads see the equivalent times in their own zone.
        </p>

        {/* Slot length + notice + horizon */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Slot length</label>
            <select
              value={form.slotMinutes}
              onChange={(e) => setForm((f) => ({ ...f, slotMinutes: Number(e.target.value) }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            >
              {SLOT_OPTIONS.map((m) => (
                <option key={m} value={m}>{m} min</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Min notice (hrs)</label>
            <input
              type="number"
              min={0}
              value={form.minNoticeHours}
              onChange={(e) => setForm((f) => ({ ...f, minNoticeHours: Number(e.target.value) }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Days out</label>
            <input
              type="number"
              min={1}
              value={form.maxDaysOut}
              onChange={(e) => setForm((f) => ({ ...f, maxDaysOut: Number(e.target.value) }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-gray-100 pt-4 dark:border-gray-800">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-5 py-2.5 font-medium text-white transition hover:bg-brand-primaryDark disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
