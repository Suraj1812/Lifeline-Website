import { useMemo, useState } from "react";
import { X, ChevronUp, ChevronDown, Plus } from "lucide-react";
import type { ColumnDef } from "@/types/columnLayout";
import { type FieldDescriptor } from "@/services/groups/fieldRegistry";
import { pickerLabel, syntheticPickerOptions } from "@/services/contacts/columnValues";

interface Props {
  columns: ColumnDef[];
  fields: FieldDescriptor[];
  onSave: (columns: ColumnDef[]) => void;
  onClose: () => void;
}

function labelFor(fieldKey: string, fields: FieldDescriptor[]): string {
  return pickerLabel(fieldKey, fields);
}

export default function ColumnEditorModal({ columns, fields, onSave, onClose }: Props) {
  const [cols, setCols] = useState<ColumnDef[]>(columns);
  const [addKey, setAddKey] = useState("");

  const available = useMemo(() => {
    const present = new Set(cols.map((c) => c.fieldKey));
    const all = [...syntheticPickerOptions(), ...fields.map((f) => ({ key: f.key, label: f.label }))];
    return all.filter((f) => !present.has(f.key));
  }, [cols, fields]);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= cols.length) return;
    setCols((c) => {
      const next = [...c];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  const remove = (i: number) => setCols((c) => c.filter((_, idx) => idx !== i));

  const add = () => {
    if (!addKey) return;
    setCols((c) => [...c, { fieldKey: addKey }]);
    setAddKey("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-6 overflow-y-auto">
      <div className="on-crm w-full max-w-lg rounded-lg shadow-xl bg-[var(--on-surface)] border border-[var(--on-border)]">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--on-border)]">
          <h2 className="text-lg font-semibold text-[var(--on-blue)]">Column Editor</h2>
          <button type="button" onClick={onClose} className="p-1 text-[var(--on-text-muted)] hover:text-[var(--on-text)]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm text-[var(--on-text-muted)] mb-2">
            These fields will display left to right
          </p>
          <div className="flex items-center gap-2 mb-3">
            <select
              value={addKey}
              onChange={(e) => setAddKey(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 text-sm rounded border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)]"
            >
              <option value="">Add a field…</option>
              {available.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={add}
              disabled={!addKey}
              className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 text-sm rounded text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] disabled:opacity-40"
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>

          <div className="border rounded border-[var(--on-border)] divide-y divide-[var(--on-border)]">
            {cols.length === 0 && (
              <p className="px-3 py-4 text-sm text-[var(--on-text-muted)]">No columns. Add at least one.</p>
            )}
            {cols.map((col, i) => (
              <div key={col.fieldKey} className="flex items-center justify-between px-3 py-2">
                <span className="text-sm">{labelFor(col.fieldKey, fields)}</span>
                <div className="flex items-center gap-1 text-[var(--on-text-muted)]">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-1 disabled:opacity-30 hover:text-[var(--on-text)]">
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === cols.length - 1} className="p-1 disabled:opacity-30 hover:text-[var(--on-text)]">
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => remove(i)} className="p-1 hover:text-red-500">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-4 px-5 py-3 border-t border-[var(--on-border)]">
          <button type="button" onClick={onClose} className="text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)]">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(cols)}
            disabled={cols.length === 0}
            className="text-sm font-semibold text-[var(--on-blue)] disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
