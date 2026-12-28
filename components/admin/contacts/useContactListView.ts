/**
 * The Contacts list pipeline: Group filter → quick filters (Status, Added, Program) → sort → find box.
 *
 * "Sticky" rows: a contact edited in place (Status, Assigned) stays where it is until the user changes a filter,
 * the sort, the group, the search, or refreshes. Without this, setting "Handled" under the "Needs help" filter
 * would make the row vanish and the page jump, and the default "recently changed first" sort would move the
 * edited row to the top.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lead } from "@/types/lead";
import type { Group } from "@/types/group";
import { findField, type FieldDescriptor } from "@/services/groups/fieldRegistry";
import { filterByGroup, resolveField } from "@/services/groups/evaluate";
import { matchesLead } from "@/components/admin/contacts/findMatch";
import { compareSpecial } from "@/services/contacts/columnValues";
import { applyQuickFilters, filterKey, type QuickFilterState } from "@/services/contacts/quickFilters";
import type { ProgramNames } from "@/services/contacts/inquiry";

function ms(v: unknown): number {
  if (!v) return 0;
  if (typeof v === "string" || v instanceof Date) return new Date(v).getTime() || 0;
  if (typeof v === "object") {
    const o = v as { toMillis?: () => number; seconds?: number; _seconds?: number };
    if (typeof o.toMillis === "function") return o.toMillis();
    if (typeof o.seconds === "number") return o.seconds * 1000;
    if (typeof o._seconds === "number") return o._seconds * 1000;
  }
  return 0;
}

function compareLeads(a: Lead, b: Lead, key: string, fields: FieldDescriptor[], names: ProgramNames): number {
  const special = compareSpecial(a, b, key, names);
  if (special !== null) return special;
  const fd = findField(fields, key);
  const va = resolveField(a, key);
  const vb = resolveField(b, key);
  if (fd?.type === "number") return (Number(va) || 0) - (Number(vb) || 0);
  if (fd?.type === "date") return new Date((va as string) || 0).getTime() - new Date((vb as string) || 0).getTime();
  return String(va ?? "").localeCompare(String(vb ?? ""));
}

interface Input {
  leads: Lead[];
  group: Group | null;
  groupId: string;
  fields: FieldDescriptor[];
  filters: QuickFilterState;
  programNames: ProgramNames;
  sortKey: string | null;
  sortDir: "asc" | "desc";
  searchQuery: string;
}

export function useContactListView(i: Input) {
  // id → the row's "recently changed" time before the in-place edit (keeps its place in the default sort).
  const [sticky, setSticky] = useState<Map<string, unknown>>(() => new Map());
  const keepInPlace = useCallback((lead: Lead) => {
    setSticky((prev) => (prev.has(lead.id) ? prev : new Map(prev).set(lead.id, lead.updatedAt ?? lead.createdAt)));
  }, []);
  const releaseRows = useCallback(() => setSticky((prev) => (prev.size ? new Map() : prev)), []);

  // Any change of view releases the kept rows.
  const viewKey = `${i.groupId}|${filterKey(i.filters)}|${i.sortKey}|${i.sortDir}|${i.searchQuery.trim()}`;
  const lastViewKey = useRef(viewKey);
  useEffect(() => {
    if (lastViewKey.current !== viewKey) {
      lastViewKey.current = viewKey;
      releaseRows();
    }
  }, [viewKey, releaseRows]);

  const withSticky = useCallback(
    (kept: Lead[], from: Lead[]): Lead[] => {
      if (sticky.size === 0) return kept;
      const ids = new Set(kept.map((l) => l.id));
      const extra = from.filter((l) => sticky.has(l.id) && !ids.has(l.id));
      return extra.length ? [...kept, ...extra] : kept;
    },
    [sticky]
  );

  /** Group only (score percentiles and "All in group" use this). */
  const grouped = useMemo(
    () => withSticky(filterByGroup(i.leads, i.group, i.fields), i.leads),
    [i.leads, i.group, i.fields, withSticky]
  );

  const filtered = useMemo(
    () => withSticky(applyQuickFilters(grouped, i.filters, i.programNames), grouped),
    [grouped, i.filters, i.programNames, withSticky]
  );

  const sorted = useMemo(() => {
    const arr = [...filtered];
    if (!i.sortKey) {
      // Default: most recently changed first; an in-place edit keeps its old time until the view changes.
      const recency = (l: Lead) => (sticky.has(l.id) ? ms(sticky.get(l.id)) : ms(l.updatedAt) || ms(l.createdAt));
      arr.sort((a, b) => recency(b) - recency(a));
      return arr;
    }
    const key = i.sortKey;
    arr.sort((a, b) => {
      const c = compareLeads(a, b, key, i.fields, i.programNames);
      return i.sortDir === "asc" ? c : -c;
    });
    return arr;
  }, [filtered, i.sortKey, i.sortDir, i.fields, i.programNames, sticky]);

  const searched = useMemo(() => {
    if (!i.searchQuery.trim()) return sorted;
    return sorted.filter((l) => sticky.has(l.id) || matchesLead(l, i.searchQuery));
  }, [sorted, i.searchQuery, sticky]);

  return { grouped, searched, keepInPlace, releaseRows, viewKey };
}
