import { Copy, Trash2 } from "lucide-react";
import type { ConditionLeaf } from "@/types/group";
import {
  type FieldDescriptor,
  groupFieldsBySection,
  findField,
} from "@/services/groups/fieldRegistry";
import { operatorsForType, operatorDef } from "@/services/groups/operators";

interface Props {
  leaf: ConditionLeaf;
  fields: FieldDescriptor[];
  onChange: (leaf: ConditionLeaf) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

const inputCls =
  "px-2 py-1.5 text-sm rounded border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)] w-full";

export default function ConditionRow({ leaf, fields, onChange, onDuplicate, onRemove }: Props) {
  const field = findField(fields, leaf.fieldKey);
  const ops = field ? operatorsForType(field.type) : [];
  const op = field ? operatorDef(field.type, leaf.operator) : undefined;
  const sections = groupFieldsBySection(fields);

  const handleFieldChange = (fieldKey: string) => {
    const next = findField(fields, fieldKey);
    const firstOp = next ? operatorsForType(next.type)[0]?.id : "eq";
    onChange({ ...leaf, fieldKey, operator: firstOp ?? "eq", value: null });
  };

  return (
    <div className="grid grid-cols-[1.1fr_1fr_1.2fr_auto] gap-2 items-center py-2">
      {/* SELECT FIELD */}
      <select
        className={inputCls}
        value={leaf.fieldKey}
        onChange={(e) => handleFieldChange(e.target.value)}
      >
        {sections.map((s) => (
          <optgroup key={s.section} label={s.section}>
            {s.fields.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>

      {/* SELECT CONDITION */}
      <div className="flex items-center gap-1.5">
        <label className="flex items-center gap-1 text-xs text-[var(--on-text-muted)] select-none">
          <input
            type="checkbox"
            checked={!!leaf.negate}
            onChange={(e) => onChange({ ...leaf, negate: e.target.checked })}
          />
          NOT
        </label>
        <select
          className={inputCls}
          value={leaf.operator}
          onChange={(e) => onChange({ ...leaf, operator: e.target.value, value: null })}
        >
          {ops.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {/* SELECT VALUE */}
      <div>{field && op ? renderValueInput(field, op.arity, leaf, onChange) : null}</div>

      {/* row actions */}
      <div className="flex items-center gap-1 text-[var(--on-text-muted)]">
        <button type="button" onClick={onDuplicate} title="Duplicate condition" className="p-1 hover:text-[var(--on-text)]">
          <Copy className="w-4 h-4" />
        </button>
        <button type="button" onClick={onRemove} title="Remove condition" className="p-1 hover:text-red-500">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function renderValueInput(
  field: FieldDescriptor,
  arity: "none" | "one" | "two" | "list",
  leaf: ConditionLeaf,
  onChange: (leaf: ConditionLeaf) => void
) {
  if (arity === "none") return <span className="text-xs text-[var(--on-text-muted)]">—</span>;

  const set = (value: unknown) => onChange({ ...leaf, value });
  const pair = Array.isArray(leaf.value) ? (leaf.value as unknown[]) : [];

  // Multi-value (is any of / contains any/all)
  if (arity === "list") {
    if (field.options) {
      const selected = Array.isArray(leaf.value) ? (leaf.value as string[]) : [];
      return (
        <select
          multiple
          className={inputCls + " h-20"}
          value={selected}
          onChange={(e) =>
            set(Array.from(e.target.selectedOptions).map((o) => o.value))
          }
        >
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }
    return (
      <input
        className={inputCls}
        placeholder="comma,separated,values"
        value={Array.isArray(leaf.value) ? (leaf.value as string[]).join(",") : ""}
        onChange={(e) => set(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
      />
    );
  }

  // Range (between)
  if (arity === "two") {
    const type = field.type === "date" ? "date" : "number";
    return (
      <div className="flex items-center gap-1">
        <input
          type={type}
          className={inputCls}
          value={(pair[0] as string) ?? ""}
          onChange={(e) => set([e.target.value, pair[1] ?? ""])}
        />
        <span className="text-xs text-[var(--on-text-muted)]">and</span>
        <input
          type={type}
          className={inputCls}
          value={(pair[1] as string) ?? ""}
          onChange={(e) => set([pair[0] ?? "", e.target.value])}
        />
      </div>
    );
  }

  // Single value
  if (field.options && (field.type === "select" || field.type === "multiselect" || field.type === "tags")) {
    return (
      <select className={inputCls} value={(leaf.value as string) ?? ""} onChange={(e) => set(e.target.value)}>
        <option value="">Select…</option>
        {field.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === "date") {
    if (leaf.operator === "inLastNDays") {
      return (
        <input type="number" className={inputCls} placeholder="days" value={(leaf.value as string) ?? ""} onChange={(e) => set(e.target.value)} />
      );
    }
    return <input type="date" className={inputCls} value={(leaf.value as string) ?? ""} onChange={(e) => set(e.target.value)} />;
  }
  if (field.type === "number") {
    return <input type="number" className={inputCls} value={(leaf.value as string) ?? ""} onChange={(e) => set(e.target.value)} />;
  }
  return <input className={inputCls} value={(leaf.value as string) ?? ""} onChange={(e) => set(e.target.value)} />;
}
