// The Care Partner / camp summary and the Reach filters of the admin Enrollments page.
// Pure rules, so the numbers can be tested without the page.
//
// Imports are types only: the test round loads this file with plain node.

import type { Reach, ReachCamp } from '@/types/programEnrollment';

/** What one table row gives the summary. `reach` is null while the answer is still loading. */
export interface ReachSummaryRow {
  /** 'loading' rows are left out of the numbers until their answer arrives. */
  reach: Reach | 'failed' | null;
  /** The amount the table shows for the row, in the smallest unit of its currency. */
  amountCents: number;
  /** Currency of the Amount column ('inr' rows are counted but not added to revenue, as in the stats card). */
  currency?: string;
  /** Refunded rows are not enrollments any more. */
  refunded?: boolean;
}

export interface ReachSummaryLine {
  key: string;
  label: string;
  count: number;
  /** USD only, in cents. */
  revenueCents: number;
}

export interface ReachSummaryGroup extends ReachSummaryLine {
  kind: 'care_partner' | 'organic' | 'unknown';
  camps: ReachSummaryLine[];
}

export interface ReachSummary {
  groups: ReachSummaryGroup[];
  /** Rows still waiting for their Reach answer (not in the numbers yet). */
  loading: number;
  /** Rows paid in rupees: counted, but not added to revenue. */
  inrRows: number;
}

/** Same short name as the Reach cell: "Lifeline Wellness of Ramon" becomes "Ramon". */
function shortName(name: string): string {
  const short = name
    .replace(/^lifeline\s+wellness\s+(coaching\s+)?(of\s+)?/i, '')
    .replace(/\s+lifeline\s+wellness$/i, '')
    .replace(/,?\s+(llc|inc\.?)$/i, '')
    .trim();
  return short || name;
}

/** "8 Nov" for a camp date. */
export function campDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** "KYH camp, Dallas · 8 Nov" (the place is left out when it is not known). */
export function campLabel(camp: ReachCamp): string {
  const place = camp.location ? `, ${camp.location}` : '';
  const date = camp.dateMs > 0 ? ` · ${campDate(camp.dateMs)}` : '';
  return `${camp.name}${place}${date}`;
}

/**
 * One camp = one event type in one month: a camp runs over several days (Twin Cities ran on
 * 21, 23, 25 and 26 Oct), while the same event type may be reused for another camp months later.
 */
export function campKey(camp: ReachCamp): string {
  const month = camp.dateMs > 0 ? new Date(camp.dateMs).toLocaleDateString('en-CA').slice(0, 7) : '';
  return `${camp.eventTypeId}|${month}`;
}

/** "KYH camp, Dallas · 21–26 Oct": the camp with the first and last booking day seen (one day: "· 8 Nov"). */
export function campRangeLabel(camp: ReachCamp, firstMs: number, lastMs: number): string {
  if (!(firstMs > 0)) return campLabel({ ...camp, dateMs: 0 });
  if (campDate(firstMs) === campDate(lastMs)) return campLabel({ ...camp, dateMs: firstMs });
  const place = camp.location ? `, ${camp.location}` : '';
  const firstDay = new Date(firstMs).toLocaleDateString('en-GB', { day: 'numeric' });
  return `${camp.name}${place} · ${firstDay}–${campDate(lastMs)}`;
}

/** Widens a first/last day range with one more booking day. */
const widen = (range: { first: number; last: number; camp: ReachCamp }, ms: number) => {
  if (!(ms > 0)) return;
  if (!(range.first > 0) || ms < range.first) range.first = ms;
  if (ms > range.last) range.last = ms;
};

/** The Camp CSV cell: the label, or '' when no camp decided Reach. */
export function campCsvCell(reach: Reach | null | undefined): string {
  return reach?.camp ? campLabel(reach.camp) : '';
}

const add = (line: { count: number; revenueCents: number }, row: ReachSummaryRow) => {
  line.count += 1;
  if (row.currency !== 'inr') line.revenueCents += Math.max(0, row.amountCents || 0);
};

/** Enrollments and revenue per Care Partner (one sub-row per camp), then Organic and Unknown. */
export function summarizeReach(rows: readonly ReachSummaryRow[]): ReachSummary {
  const cps = new Map<string, ReachSummaryGroup>();
  const organic: ReachSummaryGroup = { key: 'organic', label: 'Organic', kind: 'organic', count: 0, revenueCents: 0, camps: [] };
  const unknown: ReachSummaryGroup = { key: 'unknown', label: 'Unknown', kind: 'unknown', count: 0, revenueCents: 0, camps: [] };
  let loading = 0;
  let inrRows = 0;
  const ranges = new Map<ReachSummaryLine, { first: number; last: number; camp: ReachCamp }>();

  for (const row of rows) {
    if (row.refunded) continue;
    if (row.reach === null) { loading += 1; continue; }
    if (row.currency === 'inr') inrRows += 1;
    if (row.reach === 'failed' || row.reach.kind === 'unknown') { add(unknown, row); continue; }
    if (row.reach.kind === 'organic') { add(organic, row); continue; }
    const id = row.reach.cpId || row.reach.cpName || 'cp';
    let group = cps.get(id);
    if (!group) {
      group = { key: id, label: shortName(row.reach.cpName || id), kind: 'care_partner', count: 0, revenueCents: 0, camps: [] };
      cps.set(id, group);
    }
    add(group, row);
    const camp = row.reach.camp;
    if (camp) {
      const key = campKey(camp);
      let line = group.camps.find((c) => c.key === key);
      if (!line) {
        line = { key, label: '', count: 0, revenueCents: 0 };
        group.camps.push(line);
        ranges.set(line, { first: 0, last: 0, camp });
      }
      widen(ranges.get(line)!, camp.dateMs);
      add(line, row);
    }
  }

  ranges.forEach((r, line) => { line.label = campRangeLabel(r.camp, r.first, r.last); });
  const byRevenue = (a: ReachSummaryLine, b: ReachSummaryLine) => b.revenueCents - a.revenueCents || b.count - a.count || a.label.localeCompare(b.label);
  const groups = Array.from(cps.values()).sort(byRevenue);
  groups.forEach((g) => g.camps.sort(byRevenue));
  if (organic.count > 0) groups.push(organic);
  if (unknown.count > 0) groups.push(unknown);
  return { groups, loading, inrRows };
}

/** What the three Reach filters ask for. '' means no choice. */
export interface ReachFilter {
  /** A Care Partner id. */
  cpId: string;
  /** A camp key (see campKey). */
  camp: string;
  /** Care Partner, Organic or Unknown. */
  kind: '' | 'care_partner' | 'organic' | 'unknown';
}

export const NO_REACH_FILTER: ReachFilter = { cpId: '', camp: '', kind: '' };

export const isReachFiltered = (f: ReachFilter): boolean => !!(f.cpId || f.camp || f.kind);

/** Does a row pass the Reach filters? A row still loading cannot be placed, so it waits. */
export function matchesReachFilter(reach: Reach | 'failed' | null, f: ReachFilter): boolean {
  if (!isReachFiltered(f)) return true;
  if (reach === null) return false;
  const kind = reach === 'failed' ? 'unknown' : reach.kind;
  if (f.kind && kind !== f.kind) return false;
  if (f.cpId && (reach === 'failed' || reach.kind !== 'care_partner' || reach.cpId !== f.cpId)) return false;
  if (f.camp && (reach === 'failed' || !reach.camp || campKey(reach.camp) !== f.camp)) return false;
  return true;
}

export interface ReachFilterOptions {
  cps: Array<{ id: string; label: string }>;
  camps: Array<{ key: string; label: string }>;
}

/** The Care Partners and camps found in the loaded rows, for the filter lists. */
export function reachFilterOptions(reaches: ReadonlyArray<Reach | 'failed' | null>): ReachFilterOptions {
  const cps = new Map<string, string>();
  const campRanges = new Map<string, { first: number; last: number; camp: ReachCamp }>();
  for (const r of reaches) {
    if (!r || r === 'failed' || r.kind !== 'care_partner') continue;
    if (r.cpId) cps.set(r.cpId, shortName(r.cpName || r.cpId));
    if (r.camp) {
      const key = campKey(r.camp);
      if (!campRanges.has(key)) campRanges.set(key, { first: 0, last: 0, camp: r.camp });
      widen(campRanges.get(key)!, r.camp.dateMs);
    }
  }
  const camps = new Map<string, string>();
  campRanges.forEach((r, key) => camps.set(key, campRangeLabel(r.camp, r.first, r.last)));
  const sorted = <T extends { label: string }>(list: T[]) => list.sort((a, b) => a.label.localeCompare(b.label));
  return {
    cps: sorted(Array.from(cps, ([id, label]) => ({ id, label }))),
    camps: sorted(Array.from(camps, ([key, label]) => ({ key, label }))),
  };
}
