/** Small display helpers for the contact page. Dates show in the viewer's own time zone. */
import type { JourneyTone } from "@/types/contactRecord";

export function fmtDay(iso?: string): string {
  if (!iso) return "";
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const d = new Date(dayOnly ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", ...(dayOnly ? { timeZone: "UTC" } : {}) });
}

export function fmtDayTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${fmtDay(iso)} · ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

export function money(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

/** Text + background classes for a status tone (tokens in styles/ontraport.css). */
export const TONE_CLASS: Record<JourneyTone | "alert", string> = {
  done: "text-[var(--on-success)] bg-[var(--on-success-soft)]",
  active: "text-[var(--on-blue-strong)] bg-[var(--on-blue-soft)]",
  notyet: "text-[var(--on-text-muted)] bg-[var(--on-muted-soft)]",
  cancelled: "text-[var(--on-text-muted)] bg-[var(--on-muted-soft)] line-through",
  attention: "text-[var(--on-warning)] bg-[var(--on-warning-soft)]",
  alert: "text-[var(--on-danger)] bg-[var(--on-danger-soft)]",
};

/** A focus ring every control on the page shares. */
export const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--on-focus)]";
