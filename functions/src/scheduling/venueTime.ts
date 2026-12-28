/** Times for in-person visits are shown in the VENUE's time zone, with a hint for the guest's own zone. */

export const DEFAULT_VENUE_TZ = "America/Chicago";

export interface AppointmentTimeLabels {
  dateLabel: string;
  timeLabel: string;
  zoneAbbr: string;
  fullLabel: string;
  guestLocalLabel: string | null;
}

function isValidTz(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.trim() === "") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function resolveVenueTimezone(profileTz: unknown): string {
  return isValidTz(profileTz) ? profileTz : DEFAULT_VENUE_TZ;
}

function parts(date: Date, tz: string, lang: "en" | "es") {
  const locale = lang === "es" ? "es-US" : "en-US";
  const dateParts = new Intl.DateTimeFormat(locale, { timeZone: tz, weekday: "short", month: "short", day: "numeric" })
    .formatToParts(date);
  const get = (type: string) => dateParts.find((p) => p.type === type)?.value ?? "";
  const dateStr = lang === "es"
    ? `${get("weekday").replace(/\.$/, "")}, ${get("day")} ${get("month").replace(/\.$/, "")}`
    : `${get("weekday")}, ${get("month")} ${get("day")}`;

  const timeParts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hour: "numeric", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const hour24 = Number(timeParts.find((p) => p.type === "hour")?.value ?? "0") % 24;
  const minute = timeParts.find((p) => p.type === "minute")?.value ?? "00";
  let timeStr: string;
  if (lang === "es") {
    timeStr = `${hour24}:${minute}`;
  } else {
    const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    timeStr = `${h12}:${minute} ${hour24 < 12 ? "AM" : "PM"}`;
  }

  const zoneAbbr = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" })
    .formatToParts(date).find((p) => p.type === "timeZoneName")?.value ?? "";
  return { dateStr, timeStr, zoneAbbr };
}

export function formatAppointmentTime(input: { startIso: string; venueTz: string; guestTz?: string | null; lang?: "en" | "es" }): AppointmentTimeLabels {
  const date = new Date(input.startIso);
  if (typeof input.startIso !== "string" || isNaN(date.getTime())) throw new Error("invalid_start");
  const lang = input.lang === "es" ? "es" : "en";
  const venueTz = resolveVenueTimezone(input.venueTz);
  const venue = parts(date, venueTz, lang);

  let guestLocalLabel: string | null = null;
  if (isValidTz(input.guestTz) && input.guestTz !== venueTz) {
    const guest = parts(date, input.guestTz, lang);
    if (guest.dateStr !== venue.dateStr || guest.timeStr !== venue.timeStr) {
      guestLocalLabel = `${lang === "es" ? "tu hora" : "your time"}: ${guest.timeStr} ${guest.zoneAbbr}`;
    }
  }

  return {
    dateLabel: venue.dateStr,
    timeLabel: venue.timeStr,
    zoneAbbr: venue.zoneAbbr,
    fullLabel: `${venue.dateStr} · ${venue.timeStr} ${venue.zoneAbbr}`,
    guestLocalLabel,
  };
}
