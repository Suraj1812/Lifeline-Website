/**
 * One place for how the Contacts list labels, sorts and exports its special columns (Name, Inquiry, Status),
 * so the header, the column picker, sorting and the CSV export never disagree.
 */
import type { Lead } from "@/types/lead";
import {
  COLUMN_HEADER_LABELS,
  INQUIRY_COLUMN_KEY,
  NAME_COLUMN_KEY,
  STATUS_COLUMN_KEY,
  SYNTHETIC_COLUMN_LABELS,
} from "@/types/columnLayout";
import { findField, type FieldDescriptor } from "@/services/groups/fieldRegistry";
import { WORK_STATUSES } from "@/functions/src/shared/inquiryStatus";
import { inquiryFor, type ProgramNames } from "@/services/contacts/inquiry";

/** Label in the column picker (field registry label, or the synthetic column's name). */
export function pickerLabel(fieldKey: string, fields: FieldDescriptor[]): string {
  return SYNTHETIC_COLUMN_LABELS[fieldKey] ?? findField(fields, fieldKey)?.label ?? fieldKey;
}

/** Label in the table header and CSV header. */
export function headerLabel(fieldKey: string, fields: FieldDescriptor[]): string {
  return COLUMN_HEADER_LABELS[fieldKey] ?? pickerLabel(fieldKey, fields);
}

/** The synthetic columns the picker can add (Name, Inquiry). */
export function syntheticPickerOptions(): { key: string; label: string }[] {
  return Object.entries(SYNTHETIC_COLUMN_LABELS).map(([key, label]) => ({ key, label }));
}

/** Status sort: the five work values in workflow order, then the other values A–Z, then empty. */
export function statusRank(value: unknown): [number, string] {
  const v = String(value ?? "").trim();
  if (!v) return [2, ""];
  const i = WORK_STATUSES.findIndex((s) => s.toLowerCase() === v.toLowerCase());
  return i >= 0 ? [0, String(i)] : [1, v.toLowerCase()];
}

export function fullName(lead: Lead): string {
  return `${lead.firstName ?? ""} ${lead.lastName ?? ""}`.trim();
}

/**
 * Compare for the columns that are not plain fields. Returns null for a normal field (caller compares it).
 */
export function compareSpecial(a: Lead, b: Lead, key: string, names: ProgramNames): number | null {
  if (key === NAME_COLUMN_KEY) return fullName(a).localeCompare(fullName(b));
  if (key === "score") return (a.score ?? 0) - (b.score ?? 0);
  if (key === STATUS_COLUMN_KEY) {
    const [ra, sa] = statusRank(a.customFields?.status);
    const [rb, sb] = statusRank(b.customFields?.status);
    return ra !== rb ? ra - rb : sa.localeCompare(sb);
  }
  if (key === INQUIRY_COLUMN_KEY) {
    const ia = inquiryFor(a, names);
    const ib = inquiryFor(b, names);
    return `${ia.program ?? ""} ${ia.label ?? ""}`.trim().localeCompare(`${ib.program ?? ""} ${ib.label ?? ""}`.trim());
  }
  return null;
}

/** CSV value for a special column, or null for a normal field. The Inquiry column exports program + where it
 *  came from only: the person's own words can hold health details and stay out of spreadsheets. */
export function exportSpecial(lead: Lead, key: string, names: ProgramNames): string | null {
  if (key === NAME_COLUMN_KEY) return fullName(lead);
  if (key === "score") return String(lead.score ?? 0);
  if (key === INQUIRY_COLUMN_KEY) {
    const i = inquiryFor(lead, names);
    return [i.program, i.label].filter(Boolean).join(" · ");
  }
  return null;
}
