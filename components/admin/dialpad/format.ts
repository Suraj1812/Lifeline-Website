/** Shared formatters + visual metadata for the Dialpad dashboard. */
import type { DialpadOutcome } from "@/types/dialpad";

export function fmtDuration(sec: number): string {
  if (!sec || sec <= 0) return "—";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  if (m === 0) return `${s}s`;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

export function fmtTime(ms: number | null | undefined): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function fmtDateTimeFull(ms: number | null | undefined): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString(undefined, {
    weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit",
  });
}

/** Relative "2h ago" / "3d ago" for callback recency. */
export function fmtAgo(ms: number): string {
  if (!ms) return "";
  const diff = Date.now() - ms;
  const min = Math.round(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

export function fmtPhone(e164: string): string {
  if (!e164) return "Unknown caller";
  const us = e164.match(/^\+1(\d{3})(\d{3})(\d{4})$/);
  if (us) return `(${us[1]}) ${us[2]}-${us[3]}`;
  return e164;
}

export const OUTCOME_META: Record<DialpadOutcome, { label: string; chip: string; dot: string }> = {
  answered: {
    label: "Answered",
    chip: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/15 dark:text-emerald-300 dark:border-emerald-800/40",
    dot: "bg-emerald-500",
  },
  voicemail: {
    label: "Voicemail",
    chip: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/15 dark:text-amber-300 dark:border-amber-800/40",
    dot: "bg-amber-500",
  },
  missed: {
    label: "Missed",
    chip: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/15 dark:text-rose-300 dark:border-rose-800/40",
    dot: "bg-rose-500",
  },
};

export const OUTCOME_COLOR: Record<DialpadOutcome, string> = {
  answered: "#10b981",
  voicemail: "#f59e0b",
  missed: "#f43f5e",
};

export const DIR_COLOR = { inbound: "#6366f1", outbound: "#0ea5e9" };

/** Short label for a day key (YYYY-MM-DD) → "Jun 1". */
export function shortDay(dateKey: string): string {
  const d = new Date(`${dateKey}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
