/**
 * Shared CSV export helpers — used by Enrollments, Leads, and (eventually) other admin lists.
 *
 * Three deliberate upgrades over the older inline patterns elsewhere in the codebase:
 *   1. UTF-8 BOM prefix — Excel renders accents and emoji correctly.
 *   2. CRLF line endings — RFC-4180 compliant; Windows Excel friendlier.
 *   3. OWASP formula-injection guard — cells starting with =,+,-,@,\t,\r get a leading
 *      single quote so Excel/Sheets do not interpret them as formulas. Side-effect:
 *      phone numbers like "+919876..." render as "'+919876..." in raw CSV, which Excel
 *      shows as plain text. This is intentional; a phone-shape allowlist would be
 *      fragile and easy to bypass.
 */

export type CsvCell = string | number | null | undefined;

const INJECTION_PREFIX = /^[=+\-@\t\r]/;

function escapeCell(value: CsvCell): string {
  let s = value == null ? '' : String(value);
  if (INJECTION_PREFIX.test(s)) {
    s = "'" + s;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCSV(headers: string[], rows: CsvCell[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(','));
  // ﻿ = UTF-8 BOM
  return '﻿' + lines.join('\r\n');
}

export function downloadCSV(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Date-like values we accept from the API: ISO strings, native Dates, Firestore
 * client Timestamps (with .toDate()), and JSON-serialized Firestore Timestamps
 * from the admin SDK ({ _seconds, _nanoseconds } or { seconds, nanoseconds }).
 */
export type DateLike =
  | string
  | number
  | Date
  | { toDate: () => Date }
  | { _seconds: number; _nanoseconds?: number }
  | { seconds: number; nanoseconds?: number }
  | null
  | undefined;

function coerceDate(value: DateLike): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'object') {
    if ('toDate' in value && typeof value.toDate === 'function') {
      const d = value.toDate();
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
    }
    const secs =
      '_seconds' in value && typeof value._seconds === 'number' ? value._seconds :
      'seconds' in value && typeof value.seconds === 'number' ? value.seconds :
      null;
    if (secs != null) {
      const nanos =
        '_nanoseconds' in value && typeof value._nanoseconds === 'number' ? value._nanoseconds :
        'nanoseconds' in value && typeof value.nanoseconds === 'number' ? value.nanoseconds :
        0;
      return new Date(secs * 1000 + Math.floor(nanos / 1e6));
    }
  }
  return null;
}

/** Format any DateLike value as YYYY-MM-DD. Empty string for null/invalid. */
export function isoDate(value: DateLike): string {
  const d = coerceDate(value);
  return d ? d.toISOString().slice(0, 10) : '';
}

/** Format any DateLike value as a full ISO-8601 string. Empty string for null/invalid. */
export function isoDateTime(value: DateLike): string {
  const d = coerceDate(value);
  return d ? d.toISOString() : '';
}

/** YYYY-MM-DD for the current local day — used in download filenames. */
export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
