/**
 * Callback-availability settings for the DYH landing "preferred call time" step.
 *
 * A single SHARED config doc at `lifeline_ops/callback_settings` (not staging-separated —
 * it's config, like email templates). Admins edit it at /admin/callback-settings. The
 * landing page reads it (via the public GET /api/landing/callback-config endpoint) to build
 * the offered time slots, and the POST /api/landing/callback endpoint re-validates the
 * chosen time against it server-side.
 *
 * NOTE: this is NOT the Calendly booking system — no capacity/conflict/reminders. It just
 * bounds which day/time options a lead may pick as a callback preference.
 */

export interface CallbackSettings {
  /** Master switch — if false, the landing step is suppressed even when the LP enables it. */
  enabled: boolean;
  /** Enabled weekdays. 0=Sunday … 6=Saturday. */
  days: number[];
  /** Daily window start, "HH:mm" 24h, expressed in `businessTimezone`. */
  dailyStart: string;
  /** Daily window end, "HH:mm" 24h, expressed in `businessTimezone`. */
  dailyEnd: string;
  /** IANA zone the daily window is expressed in (when reps are working). */
  businessTimezone: string;
  /** Slot granularity in minutes (e.g. 30 → :00 and :30). */
  slotMinutes: number;
  /** Earliest selectable = now + this many hours (fights "call me in 5 min" no-shows). */
  minNoticeHours: number;
  /** Latest selectable = today + this many days. */
  maxDaysOut: number;
}

/** Firestore location of the single shared settings doc. */
export const CALLBACK_SETTINGS_COLLECTION = "lifeline_ops";
export const CALLBACK_SETTINGS_DOC_ID = "callback_settings";

/** Sensible defaults used when the doc is missing or partial. */
export const DEFAULT_CALLBACK_SETTINGS: CallbackSettings = {
  enabled: true,
  days: [1, 2, 3, 4, 5], // Mon–Fri
  dailyStart: "09:00",
  dailyEnd: "18:00",
  businessTimezone: "America/Chicago",
  slotMinutes: 30,
  minNoticeHours: 2,
  maxDaysOut: 14,
};

/** Merge a partial/raw doc onto the defaults so callers always get a complete object. */
export function normalizeCallbackSettings(raw: Partial<CallbackSettings> | null | undefined): CallbackSettings {
  const d = DEFAULT_CALLBACK_SETTINGS;
  if (!raw) return { ...d };
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : d.enabled,
    days: Array.isArray(raw.days) && raw.days.length > 0 ? raw.days.filter((n) => n >= 0 && n <= 6) : d.days,
    dailyStart: typeof raw.dailyStart === "string" ? raw.dailyStart : d.dailyStart,
    dailyEnd: typeof raw.dailyEnd === "string" ? raw.dailyEnd : d.dailyEnd,
    businessTimezone: typeof raw.businessTimezone === "string" ? raw.businessTimezone : d.businessTimezone,
    slotMinutes: typeof raw.slotMinutes === "number" && raw.slotMinutes > 0 ? raw.slotMinutes : d.slotMinutes,
    minNoticeHours: typeof raw.minNoticeHours === "number" && raw.minNoticeHours >= 0 ? raw.minNoticeHours : d.minNoticeHours,
    maxDaysOut: typeof raw.maxDaysOut === "number" && raw.maxDaysOut > 0 ? raw.maxDaysOut : d.maxDaysOut,
  };
}
