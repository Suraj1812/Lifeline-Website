/**
 * The quick filters above the Contacts list: Status, Added date and Program. They live in the address bar
 * (`?status=…&added=…&program=…`) so Back and shared links keep them, and they apply after the Group filter and
 * before the find box. Pure functions: no React, no Firestore.
 */
import type { Lead } from "@/types/lead";
import { NEEDS_HELP } from "@/functions/src/shared/inquiryStatus";
import { inquiryFor, type ProgramNames } from "@/services/contacts/inquiry";

/** Reserved filter tokens (underscored so they never clash with a real status or program name). */
export const NEEDS_HELP_TOKEN = "_needs_help";
export const NONE_TOKEN = "_none";

export const ADDED_CHOICES = [
  { value: "any", label: "Any time" },
  { value: "today", label: "Today" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
] as const;
export type AddedChoice = (typeof ADDED_CHOICES)[number]["value"];

export interface QuickFilterState {
  /** Status values, plus NEEDS_HELP_TOKEN / NONE_TOKEN. Empty = all. */
  status: string[];
  added: AddedChoice;
  /** Program display name, NONE_TOKEN, or "" for all. */
  program: string;
}

export const EMPTY_FILTERS: QuickFilterState = { status: [], added: "any", program: "" };

export function readFilters(params: URLSearchParams): QuickFilterState {
  const status = (params.get("status") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const addedRaw = params.get("added") ?? "any";
  const added = (ADDED_CHOICES.some((c) => c.value === addedRaw) ? addedRaw : "any") as AddedChoice;
  return { status, added, program: params.get("program") ?? "" };
}

/** Writes the filters into a copy of the params (removing empty ones). */
export function writeFilters(params: URLSearchParams, f: QuickFilterState): URLSearchParams {
  const next = new URLSearchParams(params);
  if (f.status.length) next.set("status", f.status.join(","));
  else next.delete("status");
  if (f.added !== "any") next.set("added", f.added);
  else next.delete("added");
  if (f.program) next.set("program", f.program);
  else next.delete("program");
  next.delete("page");
  return next;
}

export function isFiltering(f: QuickFilterState): boolean {
  return f.status.length > 0 || f.added !== "any" || f.program !== "";
}

/** A stable string for "did the filters change" checks (page reset, selection clear). */
export function filterKey(f: QuickFilterState): string {
  return `${[...f.status].sort().join(",")}|${f.added}|${f.program}`;
}

function addedSince(added: AddedChoice, now: Date): number | null {
  if (added === "any") return null;
  if (added === "today") {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  return now.getTime() - Number(added) * 864e5;
}

function statusMatcher(values: string[]): ((status: string) => boolean) | null {
  if (values.length === 0) return null;
  const wanted = new Set<string>();
  let wantNone = false;
  for (const v of values) {
    if (v === NEEDS_HELP_TOKEN) NEEDS_HELP.forEach((s) => wanted.add(s.toLowerCase()));
    else if (v === NONE_TOKEN) wantNone = true;
    else wanted.add(v.toLowerCase());
  }
  return (status) => (status ? wanted.has(status.toLowerCase()) : wantNone);
}

/** The program display name a contact is filed under ("" when none). */
export function programOf(lead: Lead, names: ProgramNames): string {
  return inquiryFor(lead, names).program ?? "";
}

export function applyQuickFilters(leads: Lead[], f: QuickFilterState, names: ProgramNames, now = new Date()): Lead[] {
  if (!isFiltering(f)) return leads;
  const statusOk = statusMatcher(f.status);
  const since = addedSince(f.added, now);
  return leads.filter((l) => {
    if (statusOk && !statusOk(String(l.customFields?.status ?? "").trim())) return false;
    if (since !== null) {
      const t = l.createdAt ? new Date(l.createdAt).getTime() : NaN;
      if (!Number.isFinite(t) || t < since) return false;
    }
    if (f.program) {
      const p = programOf(l, names);
      if (f.program === NONE_TOKEN ? p !== "" : p !== f.program) return false;
    }
    return true;
  });
}

/** Program choices found in the loaded contacts, most common first, with counts. */
export function programChoices(leads: Lead[], names: ProgramNames): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const l of leads) {
    const p = programOf(l, names);
    if (p) counts.set(p, (counts.get(p) ?? 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Short text for the Status filter button. */
export function statusSummary(values: string[]): string {
  if (values.length === 0) return "All";
  if (values.length === 1) {
    if (values[0] === NEEDS_HELP_TOKEN) return "Needs help";
    if (values[0] === NONE_TOKEN) return "No status";
    return values[0];
  }
  return `${values.length} selected`;
}
