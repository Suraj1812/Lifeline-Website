import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { FieldRenderType } from "@/types/contactLayout";
import ValueChip from "@/components/admin/contacts/ValueChip";
import PhoneInput from "@/components/ui/PhoneInput";
import { COUNTRIES } from "@/constants/countries";
import { uploadFile, uploadImage } from "@/services/firebaseStorage";

interface Props {
  label: string;
  value: unknown;
  type?: FieldRenderType;
  options?: { value: string; label: string; color?: string }[];
  editing: boolean;
  placeholder?: string;
  onChange?: (value: unknown) => void;
}

/** Parse a human-readable filename out of a (Firebase Storage) download URL. */
function fileNameFromUrl(url: string): string {
  try {
    const path = decodeURIComponent(new URL(url).pathname);
    return path.split("/").pop() || "View file";
  } catch {
    return "View file";
  }
}

const INPUT_CLASS =
  "w-full px-2 py-1 rounded border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)] text-sm";

const EMPTY = "—";

// Ontraport-style grey placeholders (the type name) when no explicit one is set.
const TYPE_PLACEHOLDER: Record<string, string> = {
  text: "Text",
  longtext: "Long Text",
  select: "Dropdown",
  date: "Date",
  number: "0",
  phone: "Phone Number",
  email: "Email",
  url: "URL",
};

function formatRead(
  value: unknown,
  type: Props["type"],
  options: Props["options"]
): string {
  switch (type) {
    case "date":
      return value ? new Date(String(value)).toLocaleDateString() : EMPTY;
    case "boolean":
      return value === true ? "Yes" : "No";
    case "select":
      return (
        options?.find((o) => o.value === String(value))?.label ??
        (value ? String(value) : EMPTY)
      );
    default:
      return value == null || value === "" ? EMPTY : String(value);
  }
}

/** Ontraport-style label/value row that switches between read and edit modes. */
export default function FieldRenderer({
  label,
  value,
  type = "text",
  options,
  editing,
  placeholder,
  onChange,
}: Props) {
  const items = Array.isArray(value) ? (value as string[]) : [];
  const ph = placeholder || TYPE_PLACEHOLDER[type] || "";

  return (
    <div className="flex items-start gap-2 py-1.5 border-b border-[var(--on-border)]/50">
      <span className="w-28 shrink-0 text-sm text-[var(--on-text-muted)] break-words">
        {label}
      </span>
      <div className="flex-1 min-w-0 text-sm text-[var(--on-text)] break-words">
        {editing ? renderInput() : renderRead()}
      </div>
    </div>
  );

  function renderChips() {
    if (items.length === 0) {
      return <span className="text-[var(--on-text-muted)]">{EMPTY}</span>;
    }
    return (
      <div className="flex flex-wrap gap-1">
        {items.map((item, i) => (
          <span
            key={`${item}-${i}`}
            className="rounded px-1.5 py-0.5 text-xs bg-[var(--on-blue-soft)] text-[var(--on-blue)]"
          >
            {item}
          </span>
        ))}
      </div>
    );
  }

  function renderRead() {
    if (type === "list" || type === "multiselect") {
      return renderChips();
    }
    const statusLike = ["status", "stage", "temperature"].includes(
      label.trim().toLowerCase()
    );
    if (type === "select" || statusLike) {
      if (value == null || value === "") {
        return <span className="text-[var(--on-text-muted)]">{EMPTY}</span>;
      }
      const opt = options?.find((o) => o.value === String(value));
      const optLabel = opt?.label ?? String(value);
      // Ontraport-style colored dropdown: tint the chip when the option has a color.
      // Checked BEFORE the status-like fallback — otherwise a field literally named
      // "Status" always fell through to ValueChip and discarded the colors the admin
      // picked in the field editor.
      if (opt?.color) {
        return (
          <span
            className="inline-block rounded-full px-2 py-0.5 text-xs font-medium"
            style={{ backgroundColor: `${opt.color}22`, color: opt.color }}
          >
            {optLabel}
          </span>
        );
      }
      // No configured color — fall back to ValueChip's own palette for status-like fields.
      if (statusLike) return <ValueChip value={optLabel} />;
      return <span>{optLabel}</span>;
    }
    if (type === "datetime") {
      if (value == null || value === "") {
        return <span className="text-[var(--on-text-muted)]">{EMPTY}</span>;
      }
      const d = new Date(String(value));
      return isNaN(d.getTime()) ? <span>{String(value)}</span> : <span>{d.toLocaleString()}</span>;
    }
    if (type === "country") {
      return value ? (
        <span>{String(value)}</span>
      ) : (
        <span className="text-[var(--on-text-muted)]">{EMPTY}</span>
      );
    }
    if (type === "color") {
      if (!value) return <span className="text-[var(--on-text-muted)]">{EMPTY}</span>;
      const hex = String(value);
      return (
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block w-3.5 h-3.5 rounded border border-[var(--on-border)]"
            style={{ backgroundColor: hex }}
          />
          <span className="text-xs">{hex}</span>
        </span>
      );
    }
    if (type === "file" && value) {
      const url = String(value);
      return (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--on-blue)] hover:underline break-all"
        >
          {fileNameFromUrl(url)}
        </a>
      );
    }
    if (type === "image" && value) {
      return <ImageReadThumb url={String(value)} />;
    }
    if (value && (type === "url" || type === "email")) {
      const str = String(value);
      const href = type === "email" ? `mailto:${str}` : /^https?:\/\//i.test(str) ? str : `https://${str}`;
      return (
        <a href={href} target="_blank" rel="noreferrer" className="text-[var(--on-blue)] hover:underline break-all">
          {str}
        </a>
      );
    }
    const formatted = formatRead(value, type, options);
    if (formatted === EMPTY) {
      return <span className="text-[var(--on-text-muted)]">{EMPTY}</span>;
    }
    return <span>{formatted}</span>;
  }

  function renderInput() {
    switch (type) {
      case "list":
        return <ListEditor items={items} onChange={onChange} />;
      case "multiselect":
        if (!options || options.length === 0) {
          return <ListEditor items={items} onChange={onChange} />;
        }
        return (
          <select
            multiple
            className={`${INPUT_CLASS} h-24`}
            value={items}
            onChange={(e) =>
              onChange?.(
                Array.from(e.target.selectedOptions, (o) => o.value)
              )
            }
          >
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        );
      case "boolean":
        return (
          <input
            type="checkbox"
            checked={value === true}
            onChange={(e) => onChange?.(e.target.checked)}
          />
        );
      case "date":
        return (
          <input
            type="date"
            className={INPUT_CLASS}
            value={value ? String(value).slice(0, 10) : ""}
            onChange={(e) => onChange?.(e.target.value)}
          />
        );
      case "longtext":
        return (
          <textarea
            className={INPUT_CLASS}
            placeholder={ph}
            value={String(value ?? "")}
            onChange={(e) => onChange?.(e.target.value)}
          />
        );
      case "phone":
        // Country-code dropdown (defaults to +1) + number → always stored as E.164.
        // The admin just types the number; no need to touch the dropdown unless non-US.
        return (
          <PhoneInput
            value={String(value ?? "")}
            onChange={(v) => onChange?.(v)}
            label=""
            size="sm"
            placeholder={ph || "Phone number"}
          />
        );
      case "email":
      case "url":
        return (
          <input
            type={type}
            className={INPUT_CLASS}
            placeholder={ph}
            value={String(value ?? "")}
            onChange={(e) => onChange?.(e.target.value)}
          />
        );
      case "select":
        return (
          <select
            className={INPUT_CLASS}
            value={String(value ?? "")}
            onChange={(e) => onChange?.(e.target.value)}
          >
            <option value="">{EMPTY}</option>
            {options?.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        );
      case "number":
        return (
          <input
            type="number"
            className={INPUT_CLASS}
            placeholder={ph}
            value={String(value ?? "")}
            onChange={(e) => onChange?.(e.target.value === "" ? null : Number(e.target.value))}
          />
        );
      case "datetime":
        return (
          <input
            type="datetime-local"
            className={INPUT_CLASS}
            value={value ? String(value).slice(0, 16) : ""}
            onChange={(e) => onChange?.(e.target.value)}
          />
        );
      case "country":
        return (
          <select
            className={INPUT_CLASS}
            value={String(value ?? "")}
            onChange={(e) => onChange?.(e.target.value)}
          >
            <option value="">{EMPTY}</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        );
      case "color":
        return (
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={value ? String(value) : "#000000"}
              onChange={(e) => onChange?.(e.target.value)}
            />
            <span className="text-xs text-[var(--on-text-muted)]">
              {value ? String(value) : "#000000"}
            </span>
          </div>
        );
      case "file":
        return <FileUploadField value={value} onChange={onChange} />;
      case "image":
        return <FileUploadField value={value} onChange={onChange} isImage />;
      default:
        return (
          <input
            type="text"
            className={INPUT_CLASS}
            placeholder={ph}
            value={String(value ?? "")}
            onChange={(e) => onChange?.(e.target.value)}
          />
        );
    }
  }
}

/** Edit-mode uploader for file/image custom fields — stores the download URL. */
function FileUploadField({
  value,
  onChange,
  isImage = false,
}: {
  value: unknown;
  onChange?: (value: unknown) => void;
  isImage?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const url = value ? String(value) : "";
  return (
    <div className="space-y-1">
      {url &&
        (isImage ? (
          <a href={url} target="_blank" rel="noopener noreferrer">
            <img
              src={url}
              alt=""
              className="max-h-[120px] rounded border border-[var(--on-border)]"
            />
          </a>
        ) : (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="block break-all text-xs text-[var(--on-blue)] hover:underline"
          >
            {fileNameFromUrl(url)}
          </a>
        ))}
      <label className="inline-flex items-center gap-1 cursor-pointer text-xs text-[var(--on-blue)] hover:underline">
        {uploading ? "Uploading…" : url ? "Replace" : isImage ? "Upload image" : "Upload file"}
        <input
          type="file"
          accept={isImage ? "image/*" : undefined}
          className="hidden"
          disabled={uploading}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setUploading(true);
            try {
              const downloadURL = isImage
                ? await uploadImage(file, "crm/custom-fields")
                : await uploadFile(file, "crm/custom-fields");
              onChange?.(downloadURL);
            } catch (err) {
              console.error("Custom-field upload failed:", err);
            } finally {
              setUploading(false);
              e.target.value = "";
            }
          }}
        />
      </label>
    </div>
  );
}

/** Read-mode image thumbnail that falls back to a link if the image fails to load. */
function ImageReadThumb({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[var(--on-blue)] hover:underline break-all"
      >
        View image
      </a>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      <img
        src={url}
        alt=""
        className="max-h-[120px] rounded border border-[var(--on-border)]"
        onError={() => setFailed(true)}
      />
    </a>
  );
}

/** Ontraport-style "+ADD" repeatable editor for a string[] value. */
function ListEditor({
  items,
  onChange,
}: {
  items: string[];
  onChange?: (value: unknown) => void;
}) {
  const [draft, setDraft] = useState("");

  function add() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange?.([...items, trimmed]);
    setDraft("");
  }

  function remove(index: number) {
    onChange?.(items.filter((_, i) => i !== index));
  }

  return (
    <div className="rounded border border-[var(--on-border)] p-2 space-y-1">
      {items.map((item, i) => (
        <div
          key={`${item}-${i}`}
          className="flex items-center justify-between gap-2 px-1.5 py-0.5 rounded hover:bg-[var(--on-row-hover)]"
        >
          <span className="text-sm text-[var(--on-text)]">{item}</span>
          <button
            type="button"
            onClick={() => remove(i)}
            className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]"
            aria-label="Remove"
          >
            <X size={14} />
          </button>
        </div>
      ))}
      <div className="flex items-center gap-2 pt-1">
        <input
          type="text"
          className={INPUT_CLASS}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          onClick={add}
          className="flex items-center gap-1 shrink-0 px-2 py-1 rounded text-xs bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] text-white"
        >
          <Plus size={14} /> ADD
        </button>
      </div>
    </div>
  );
}
