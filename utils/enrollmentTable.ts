// The rules of the admin Enrollments table: which rows show (one program, a date range) and
// in what order (program, start date, amount, date). With nothing chosen the table reads as
// it always did: every row, newest first.
//
// No imports: utils/__tests__/enrollmentTable.test.ts loads this file with plain node.

export type EnrollmentSortKey = 'date' | 'program' | 'start' | 'amount';
export type SortDirection = 'asc' | 'desc';

/** What the rules need to know about one row of the table. */
export interface EnrollmentRowFacts {
  /** The program, as the Program column shows it. */
  program: string;
  /** When the program or session starts, in milliseconds. 0 when the row has no start date. */
  startTime: number;
  /** The amount of the Amount column, in the smallest unit of its currency. */
  amountCents: number;
  /** When the row was made, in milliseconds. 0 when it is not known. */
  createdTime: number;
}

/** What the admin chose above the table and in its headings. */
export interface EnrollmentTableView {
  /** One program, or '' for all programs. */
  program: string;
  /** First day of the range, YYYY-MM-DD, or '' for no first day. */
  from: string;
  /** Last day of the range, YYYY-MM-DD, or '' for no last day. */
  to: string;
  sortKey: EnrollmentSortKey;
  sortDir: SortDirection;
}

export const DEFAULT_ENROLLMENT_VIEW: EnrollmentTableView = { program: '', from: '', to: '', sortKey: 'date', sortDir: 'desc' };

/** True when nothing is chosen: the table as it always was. */
export function isDefaultEnrollmentView(view: EnrollmentTableView): boolean {
  return !view.program && !view.from && !view.to && view.sortKey === 'date' && view.sortDir === 'desc';
}

// The order a column starts with on its first click. The second click turns it round.
const FIRST_DIRECTION: Record<EnrollmentSortKey, SortDirection> = { date: 'desc', program: 'asc', start: 'desc', amount: 'desc' };

/** The order after a click on a column heading. */
export function nextEnrollmentSort(view: EnrollmentTableView, clicked: EnrollmentSortKey): Pick<EnrollmentTableView, 'sortKey' | 'sortDir'> {
  if (view.sortKey !== clicked) return { sortKey: clicked, sortDir: FIRST_DIRECTION[clicked] };
  return { sortKey: clicked, sortDir: view.sortDir === 'asc' ? 'desc' : 'asc' };
}

const asNumber = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const asProgram = (value: unknown): string => (typeof value === 'string' ? value.trim().toLowerCase() : '');

// The first moment of a YYYY-MM-DD day in the admin's own time zone. null when the text is not a real day.
function startOfDay(day: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof day === 'string' ? day.trim() : '');
  if (!match) return null;
  const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const start = new Date(year, month - 1, date);
  // "2026-13-40" rolls over to another day; that is not the day that was typed.
  if (start.getFullYear() !== year || start.getMonth() !== month - 1 || start.getDate() !== date) return null;
  return start.getTime();
}

/** The programs of the rows, each once, A to Z. For the program list above the table. */
export function programChoices(rows: readonly EnrollmentRowFacts[]): string[] {
  return Array.from(new Set(rows.map((row) => asProgram(row?.program)).filter(Boolean))).sort();
}

/**
 * The rows that show, in the order they show. `factsOf` reads the program, the dates and the
 * amount of a row. The list that comes in is not changed.
 */
export function refineEnrollmentRows<T>(rows: readonly T[], factsOf: (row: T) => EnrollmentRowFacts, view: EnrollmentTableView): T[] {
  const wantedProgram = asProgram(view.program);
  const first = view.from ? startOfDay(view.from) : null;
  const lastDay = view.to ? startOfDay(view.to) : null;
  // The last day counts up to its last moment: the range ends where the next day starts.
  const end = lastDay === null ? null : new Date(new Date(lastDay).getFullYear(), new Date(lastDay).getMonth(), new Date(lastDay).getDate() + 1).getTime();
  const hasRange = first !== null || end !== null;

  const kept = rows
    .map((row, index) => {
      const raw = factsOf(row);
      return { row, index, program: asProgram(raw?.program), start: asNumber(raw?.startTime), amount: asNumber(raw?.amountCents), created: asNumber(raw?.createdTime) };
    })
    .filter((item) => {
      if (wantedProgram && item.program !== wantedProgram) return false;
      if (!hasRange) return true;
      // A row with no date cannot be placed in a range.
      if (item.created <= 0) return false;
      if (first !== null && item.created < first) return false;
      if (end !== null && item.created >= end) return false;
      return true;
    });

  const turn = view.sortDir === 'asc' ? 1 : -1;
  kept.sort((a, b) => {
    let order = 0;
    if (view.sortKey === 'amount') {
      order = (a.amount - b.amount) * turn;
    } else if (view.sortKey === 'program') {
      // A row with no program is last, whichever way the column is turned.
      if (!a.program !== !b.program) return a.program ? -1 : 1;
      order = (a.program < b.program ? -1 : a.program > b.program ? 1 : 0) * turn;
    } else if (view.sortKey === 'start') {
      // A row with no start date is last, whichever way the column is turned.
      if (a.start <= 0 !== b.start <= 0) return a.start > 0 ? -1 : 1;
      order = (a.start - b.start) * turn;
    } else {
      if (a.created <= 0 !== b.created <= 0) return a.created > 0 ? -1 : 1;
      order = (a.created - b.created) * turn;
    }
    if (order !== 0) return order;
    // Equal rows stay newest first, and rows made at the same moment keep the order they came in.
    return b.created - a.created || a.index - b.index;
  });

  return kept.map((item) => item.row);
}
