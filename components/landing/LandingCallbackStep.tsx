/**
 * LandingCallbackStep — OPTIONAL second step shown after the hero lead form submits.
 *
 * The lead is ALREADY captured (created by submitLandingLead). Here the lead may pick a
 * preferred time to be called. It is a PREFERENCE, not a booking — we just stamp the lead
 * (POST /api/landing/callback) so the rep sees it on the LP-Conversions card. The lead can
 * always Skip; either way we then proceed to the thank-you page.
 *
 * Slots are derived from the admin-configured business window (GET /callback-config), built
 * as real UTC instants and DISPLAYED in the lead's own timezone, so "2:00 PM" means the
 * lead's local 2 PM and the rep is shown that same local time.
 *
 * Lazy-loaded from HeroLeadForm so it stays out of the initial LP bundle (LP LCP is heavy).
 */
import React from 'react';
import { Phone, Check, AlertCircle } from 'lucide-react';
import { fromZonedTime } from 'date-fns-tz';
import { fetchCallbackConfig, submitLandingCallback, type CallbackConfig } from '../../services/landing/landingCallback';

interface Props {
  leadId: string;
  heading?: string;
  subheading?: string;
  /** Called after a time is saved, with the rep-facing display string of the chosen time. */
  onDone: (callbackDisplay: string) => void;
  /** Called when the lead skips choosing a time. */
  onSkip: () => void;
}

interface Slot {
  iso: string;   // UTC instant
  label: string; // lead-local time, e.g. "2:00 PM"
}
interface DayGroup {
  key: string;     // lead-local YYYY-MM-DD (grouping key)
  label: string;   // lead-local "Thu, Jun 20"
  minIso: string;  // earliest slot (for sorting)
  slots: Slot[];
}

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function parseHHmm(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}
const pad2 = (n: number) => String(n).padStart(2, '0');

function detectLeadTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago';
  } catch {
    return 'America/Chicago';
  }
}

/** YYYY-MM-DD for `date` in `tz` (en-CA renders ISO-style). */
function dateKeyInTz(date: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
function weekdayInTz(date: Date, tz: string): number {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(date);
  return WEEKDAY_INDEX[wd] ?? 0;
}
function timeLabelInTz(date: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
}
function dayLabelInTz(date: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).format(date);
}

/** Build selectable day groups (in the lead's tz) from the business-tz window config. */
function buildDayGroups(cfg: CallbackConfig, leadTz: string): DayGroup[] {
  const startMin = parseHHmm(cfg.dailyStart);
  const endMin = parseHHmm(cfg.dailyEnd);
  if (startMin === null || endMin === null || endMin <= startMin) return [];

  const now = Date.now();
  const minMs = now + cfg.minNoticeHours * 60 * 60 * 1000;
  const maxMs = now + cfg.maxDaysOut * 24 * 60 * 60 * 1000;

  // Unique business-tz calendar dates across the horizon (+1 day of slack for tz spillover).
  const businessDates: string[] = [];
  const seen = new Set<string>();
  for (let d = 0; d <= cfg.maxDaysOut + 1; d++) {
    const key = dateKeyInTz(new Date(now + d * 86400000), cfg.businessTimezone);
    if (!seen.has(key)) {
      seen.add(key);
      businessDates.push(key);
    }
  }

  const groups = new Map<string, DayGroup>();
  for (const bDate of businessDates) {
    for (let m = startMin; m < endMin; m += cfg.slotMinutes) {
      const wall = `${bDate}T${pad2(Math.floor(m / 60))}:${pad2(m % 60)}:00`;
      let instant: Date;
      try {
        instant = fromZonedTime(wall, cfg.businessTimezone);
      } catch {
        continue;
      }
      const ms = instant.getTime();
      if (Number.isNaN(ms) || ms < minMs || ms > maxMs) continue;
      // Confirm the instant lands on an enabled business weekday (guards tz spillover).
      if (!cfg.days.includes(weekdayInTz(instant, cfg.businessTimezone))) continue;

      const key = dateKeyInTz(instant, leadTz);
      const iso = instant.toISOString();
      let g = groups.get(key);
      if (!g) {
        g = { key, label: dayLabelInTz(instant, leadTz), minIso: iso, slots: [] };
        groups.set(key, g);
      }
      g.slots.push({ iso, label: timeLabelInTz(instant, leadTz) });
      if (iso < g.minIso) g.minIso = iso;
    }
  }

  const out = Array.from(groups.values());
  out.forEach((g) => g.slots.sort((a, b) => a.iso.localeCompare(b.iso)));
  out.sort((a, b) => a.minIso.localeCompare(b.minIso));
  return out;
}

const LandingCallbackStep: React.FC<Props> = ({ leadId, heading, subheading, onDone, onSkip }) => {
  const [loading, setLoading] = React.useState(true);
  const [groups, setGroups] = React.useState<DayGroup[]>([]);
  const [activeDay, setActiveDay] = React.useState<string | null>(null);
  const [selectedIso, setSelectedIso] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const leadTz = React.useMemo(detectLeadTimezone, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cfg = await fetchCallbackConfig();
        if (cancelled) return;
        if (!cfg.enabled) {
          onSkip();
          return;
        }
        const g = buildDayGroups(cfg, leadTz);
        setGroups(g);
        setActiveDay(g.length > 0 ? g[0].key : null);
      } catch {
        // Don't trap the lead — if we can't load times, just continue.
        if (!cancelled) onSkip();
        return;
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [leadTz, onSkip]);

  const handleConfirm = async () => {
    if (!selectedIso || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitLandingCallback({ leadId, startAtIso: selectedIso, timezone: leadTz });
      onDone(res.display || '');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not save your time. Please try again.');
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-gray-600 dark:text-gray-300">
        <svg aria-hidden="true" className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
          <circle cx="12" cy="12" r="10" opacity="0.25" />
          <path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round" />
        </svg>
        <span className="text-sm">Loading call times…</span>
      </div>
    );
  }

  // No slots available — let the lead continue; a coach will still call.
  if (groups.length === 0) {
    return (
      <div className="py-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-primary/10">
          <Check className="h-6 w-6 text-brand-primary" aria-hidden="true" />
        </div>
        <h2 className="font-serif text-xl font-semibold text-brand-text dark:text-dark-text">You’re in!</h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">A Detox Coach will call you shortly to map out your reset.</p>
        <button
          type="button"
          onClick={onSkip}
          className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-brand-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-brand-primaryDark"
        >
          Continue
        </button>
      </div>
    );
  }

  const activeGroup = groups.find((g) => g.key === activeDay) || groups[0];

  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center gap-2 text-brand-primary">
        <Phone className="h-5 w-5" aria-hidden="true" />
        <span className="text-xs font-semibold uppercase tracking-wide">Last step (optional)</span>
      </div>
      <h2 className="font-serif text-xl font-semibold text-brand-text dark:text-dark-text sm:text-2xl">
        {heading || 'Pick a good time for your free call'}
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
        {subheading || 'Choose when you’d like your Detox Coach to call. Times are shown in your local time zone.'}
      </p>

      {/* Day selector */}
      <div className="mt-4 flex min-w-0 gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Choose a day">
        {groups.map((g) => {
          const active = g.key === activeGroup.key;
          return (
            <button
              key={g.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveDay(g.key)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition ${
                active
                  ? 'border-brand-primary bg-brand-primary text-white'
                  : 'border-gray-300 bg-white text-gray-700 hover:border-brand-primary dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200'
              }`}
            >
              {g.label}
            </button>
          );
        })}
      </div>

      {/* Time slots */}
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {activeGroup.slots.map((s) => {
          const active = s.iso === selectedIso;
          return (
            <button
              key={s.iso}
              type="button"
              onClick={() => setSelectedIso(s.iso)}
              aria-pressed={active}
              className={`rounded-lg border px-2 py-2.5 text-sm font-medium transition ${
                active
                  ? 'border-brand-primary bg-brand-primary text-white'
                  : 'border-gray-300 bg-white text-gray-800 hover:border-brand-primary dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100'
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {submitError && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleConfirm}
        disabled={!selectedIso || submitting}
        aria-busy={submitting}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-brand-primaryDark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? 'Saving…' : 'Confirm my call time'}
      </button>

      <button
        type="button"
        onClick={onSkip}
        disabled={submitting}
        className="mt-3 block w-full text-center text-sm font-medium text-gray-500 underline-offset-2 hover:underline dark:text-gray-400"
      >
        Skip — any time is fine
      </button>
    </div>
  );
};

export default LandingCallbackStep;
