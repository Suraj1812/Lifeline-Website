// Public wording for when an At Home program starts, and the dates of its next batch.
// One rule in one place, so the program page, the program cards and the "Join Our Next
// Batch" cards always say the same thing.
//
// Dates are "YYYY-MM-DD" day keys, the form schedules are stored in. All maths here is
// done on the key itself, so every viewer sees the same weekday whatever their timezone.
// "Today" is always passed in by the caller. The pages pass the viewer's own calendar day,
// the same clock the checkout uses for its cut-off, so page and checkout cannot disagree.
// No imports on purpose: the tests load this file with plain node.

interface ProgramLike {
  type?: string;
  schedule?: string;
}

export interface BatchLike {
  startDate: string;
  endDate?: string;
  lastEnrollmentDate?: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** UTC midnight of a real "YYYY-MM-DD" day, or null when the key is not a real day. */
function utcMidnight(key: string | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '');
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

/**
 * The program's Schedule text as visitors see it, e.g. "Starts every Sunday".
 * Residential programs show their schedule on their own page, so they get nothing here.
 */
export function getPublicScheduleText(program: ProgramLike | null | undefined): string | undefined {
  if (!program || program.type === 'residential') return undefined;
  const text = (program.schedule || '').trim().replace(/[.\s]+$/, '');
  return text || undefined;
}

/** "Sun, Oct 18" for "2026-10-18"; a key that is not a real day comes back unchanged. */
export function formatBatchDay(key: string): string {
  const date = utcMidnight(key);
  if (!date) return key;
  return `${WEEKDAYS[date.getUTCDay()]}, ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

/** "Oct 25, 2026" for "2026-10-25"; a key that is not a real day comes back unchanged. */
export function formatBatchDate(key: string): string {
  const date = utcMidnight(key);
  if (!date) return key;
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

/**
 * The end of a batch as a short suffix: "Oct 25", or "Jan 3, 2027" when the batch runs into
 * another year. Nothing for a one-day event or when the end is missing or not after the start.
 */
export function formatBatchEnd(startDate: string, endDate: string | undefined): string | undefined {
  const start = utcMidnight(startDate);
  const end = utcMidnight(endDate);
  if (!start || !end || end.getTime() <= start.getTime()) return undefined;
  const dayAndMonth = `${MONTHS[end.getUTCMonth()]} ${end.getUTCDate()}`;
  return end.getUTCFullYear() === start.getUTCFullYear() ? dayAndMonth : `${dayAndMonth}, ${end.getUTCFullYear()}`;
}

/**
 * The last day to enroll, as a short line. Nothing when the batch has no cut-off or the
 * cut-off is already over (a closed batch must never be advertised as open).
 * Residential cards say "Reserve", to match their "Reserve Your Spot" button.
 */
export function formatEnrollBy(
  lastEnrollmentDate: string | undefined,
  todayKey: string,
  verb: 'enroll' | 'reserve' = 'enroll',
): string | undefined {
  if (!lastEnrollmentDate || !utcMidnight(lastEnrollmentDate)) return undefined;
  if (lastEnrollmentDate < todayKey) return undefined;
  if (lastEnrollmentDate === todayKey) return `Last day to ${verb}: today`;
  return `${verb === 'reserve' ? 'Reserve' : 'Enroll'} by ${formatBatchDay(lastEnrollmentDate)}`;
}

/** "Next batch starts Sun, Oct 18. Enroll by Tue, Oct 13." — the sentence beside an Enroll button. */
export function formatNextBatchSentence(batch: BatchLike, todayKey: string): string {
  const enrollBy = formatEnrollBy(batch.lastEnrollmentDate, todayKey);
  const starts = `Next batch starts ${formatBatchDay(batch.startDate)}.`;
  return enrollBy ? `${starts} ${enrollBy}.` : starts;
}
