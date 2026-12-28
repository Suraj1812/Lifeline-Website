import type { Lead } from "@/types/lead";
import { type FieldDescriptor, findField } from "@/services/groups/fieldRegistry";
import { resolveField } from "@/services/groups/evaluate";
import { INQUIRY_COLUMN_KEY, NAME_COLUMN_KEY, STATUS_COLUMN_KEY } from "@/types/columnLayout";
import ScoreCell from "@/components/admin/contacts/ScoreCell";
import ValueChip from "@/components/admin/contacts/ValueChip";
import StatusPicker, { type StatusOption } from "@/components/admin/contacts/columns/StatusPicker";
import { inquiryFor, type ProgramNames } from "@/services/contacts/inquiry";
import { fullName } from "@/services/contacts/columnValues";

/** What the list's editable and derived cells need besides the lead itself. */
export interface CellContext {
  programNames: ProgramNames;
  /** Status options from the field definition; undefined while loading. */
  statusOptions: StatusOption[] | undefined;
  /** Saves a new Status for a row; when absent the Status column is read-only. */
  onStatusChange?: (lead: Lead, next: string) => Promise<void>;
}

interface Props {
  lead: Lead;
  fieldKey: string;
  fields: FieldDescriptor[];
  percentile: (score: number) => number;
  ctx?: CellContext;
}

function formatDay(v: unknown): string {
  if (!v) return "";
  const d = new Date(v as string);
  if (Number.isNaN(d.getTime())) return "";
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

function firstLine(text: string): string {
  return text.split(/\r?\n/).find((l) => l.trim())?.trim() ?? "";
}

function formatDateTime(v: unknown): string {
  if (!v) return "";
  const d = new Date(v as string);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "numeric",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function ColumnCell({ lead, fieldKey, fields, percentile, ctx }: Props) {
  // Synthetic: full name
  if (fieldKey === NAME_COLUMN_KEY) {
    const name = fullName(lead) || "(no name)";
    return <span className="font-semibold text-[15px] text-[var(--on-text)] whitespace-nowrap">{name}</span>;
  }

  // Status: chip with its pick list (saves on click/Enter only).
  if (fieldKey === STATUS_COLUMN_KEY && ctx?.onStatusChange) {
    const onChange = ctx.onStatusChange;
    return (
      <StatusPicker
        value={typeof lead.customFields?.status === "string" ? lead.customFields.status : undefined}
        options={ctx.statusOptions}
        onChange={(next) => onChange(lead, next)}
        contactName={fullName(lead) || "this contact"}
      />
    );
  }

  // Synthetic: latest inquiry — program · where it came from, then the first line of the person's words.
  if (fieldKey === INQUIRY_COLUMN_KEY) {
    const inq = inquiryFor(lead, ctx?.programNames ?? new Map());
    const head = [inq.program, inq.label].filter(Boolean).join(" · ");
    const line = inq.text ? firstLine(inq.text) : "";
    if (!head && !line) return <span className="text-[var(--on-text-muted)]">—</span>;
    return (
      <div className="min-w-[10rem] max-w-[17rem]" title={inq.text || head}>
        {head && <div className="font-medium text-[var(--on-text)] truncate">{head}</div>}
        {line && <div className="text-[13px] text-[var(--on-text-muted)] truncate">&ldquo;{line}&rdquo;</div>}
      </div>
    );
  }

  if (fieldKey === "assignedToName") {
    return lead.assignedToName ? (
      <span className="text-[var(--on-text)] whitespace-nowrap">{lead.assignedToName}</span>
    ) : (
      <span className="text-[var(--on-text-muted)]">Unassigned</span>
    );
  }

  if (fieldKey === "createdAt") {
    const full = lead.createdAt ? new Date(lead.createdAt).toLocaleString() : "";
    return <span className="text-[var(--on-text-muted)] whitespace-nowrap" title={full}>{formatDay(lead.createdAt)}</span>;
  }

  // Score with percentile
  if (fieldKey === "score") {
    return <ScoreCell score={lead.score ?? 0} percentile={percentile(lead.score ?? 0)} />;
  }

  const field = findField(fields, fieldKey);
  const value = resolveField(lead, fieldKey);

  if (!field) {
    return <span className="text-[var(--on-text-muted)]">{value == null ? "" : String(value)}</span>;
  }

  if (field.type === "date") {
    return <span className="text-[var(--on-text-muted)]">{formatDateTime(value)}</span>;
  }

  if (field.type === "boolean") {
    return <span className="text-[var(--on-text-muted)]">{value === true ? "Yes" : "No"}</span>;
  }

  if (field.type === "tags" || field.type === "multiselect") {
    const arr = Array.isArray(value) ? (value as string[]) : [];
    if (arr.length === 0) return <span className="text-[var(--on-text-muted)]">—</span>;
    return (
      <div className="flex flex-wrap gap-1">
        {arr.slice(0, 4).map((t) => (
          <span
            key={t}
            className="px-1.5 py-0.5 rounded text-xs bg-[var(--on-blue-soft)] text-[var(--on-blue)]"
          >
            {t}
          </span>
        ))}
        {arr.length > 4 && <span className="text-xs text-[var(--on-text-muted)]">+{arr.length - 4}</span>}
      </div>
    );
  }

  const isStatusLike =
    field.label.trim().toLowerCase() === "status" ||
    fieldKey === "stage" ||
    fieldKey === "temperature";
  if (field.type === "select" || isStatusLike) {
    if (value == null || value === "") return <span className="text-[var(--on-text-muted)]">—</span>;
    const opt = field.options?.find((o) => o.value === String(value));
    const label = opt?.label ?? String(value);
    // A colour configured in the field editor wins over ValueChip's hashed palette,
    // including for status-like columns.
    if (opt?.color) {
      return (
        <span
          className="inline-block rounded-full px-2 py-0.5 text-xs font-medium"
          style={{ backgroundColor: `${opt.color}22`, color: opt.color }}
        >
          {label}
        </span>
      );
    }
    return isStatusLike ? (
      <ValueChip value={label} />
    ) : (
      <span className="text-[var(--on-text-muted)]">{label}</span>
    );
  }

  if (field.type === "number") {
    return <span className="text-[var(--on-text-muted)] tabular-nums">{value == null ? "" : String(value)}</span>;
  }

  return <span className="text-[var(--on-text-muted)]">{value == null ? "" : String(value)}</span>;
}
