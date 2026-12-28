import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { useContactLayout } from "@/services/contacts/useContactLayout";
import FieldRenderer from "@/components/admin/contacts/detail/FieldRenderer";
import type { Lead } from "@/types/lead";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  leads: Lead[];
}

// Never bulk-editable: identity (Dialpad triggers) + source/message/pageUrl
// (automation-email triggers) + pipeline routing + tags/stage (own actions).
const BLOCKED_CORE = new Set([
  "firstName", "lastName", "email", "phone",
  "source", "originalSource", "lastSource", "message", "pageUrl",
  "campaignSource", "utmSource", "utmMedium", "utmCampaign", "utmTerm", "utmContent",
  "landingPageSlug", "kwVariant", "stage", "pipeline", "tags",
]);

/** Actions → "Edit a Field": set ONE field's value across all selected contacts. */
export default function BulkEditFieldModal({ isOpen, onClose, onSuccess, leads }: Props) {
  const { sections, loading } = useContactLayout();
  const [picked, setPicked] = useState(""); // "source:key"
  const [value, setValue] = useState<unknown>(undefined);
  const [processing, setProcessing] = useState(false);
  const count = leads.length;

  const editableSections = useMemo(
    () =>
      sections
        .map((s) => ({
          ...s,
          fields: s.fields.filter(
            (f) => !f.readOnly && !(f.source === "core" && BLOCKED_CORE.has(f.key))
          ),
        }))
        .filter((s) => s.fields.length > 0),
    [sections]
  );

  const selected = useMemo(
    () => editableSections.flatMap((s) => s.fields).find((f) => `${f.source}:${f.key}` === picked),
    [editableSections, picked]
  );

  if (!isOpen) return null;

  const apply = async () => {
    if (!selected || processing) return;
    if (count > 50 && !window.confirm(`Set "${selected.label}" on ${count} contacts? This overwrites the existing value on all of them.`)) {
      return;
    }
    setProcessing(true);
    try {
      const path = selected.source === "custom" ? `customFields.${selected.key}` : selected.key;
      await firestoreLeadsApi.bulkSetField(leads.map((l) => l.id), path, value ?? null);
      onSuccess();
      onClose();
    } catch (e) {
      console.error("Bulk field edit failed:", e);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 on-crm" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-lg bg-[var(--on-page-bg)] border border-[var(--on-border)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--on-border)]">
          <h2 className="text-base font-semibold text-[var(--on-text)]">
            Edit a Field — {count} contact{count === 1 ? "" : "s"}
          </h2>
          <button type="button" onClick={onClose} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--on-text-muted)] mb-1">Field</label>
            <select
              value={picked}
              onChange={(e) => { setPicked(e.target.value); setValue(undefined); }}
              className="w-full px-2 py-1.5 text-sm rounded border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)]"
            >
              <option value="">{loading ? "Loading fields…" : "Select a field…"}</option>
              {editableSections.map((s) => (
                <optgroup key={s.id} label={s.name}>
                  {s.fields.map((f) => (
                    <option key={`${f.source}:${f.key}`} value={`${f.source}:${f.key}`}>{f.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {selected && (
            <div>
              <label className="block text-xs font-medium text-[var(--on-text-muted)] mb-1">New value</label>
              <FieldRenderer
                label={selected.label}
                value={value}
                type={selected.type}
                options={selected.options}
                placeholder={selected.placeholder}
                editing
                onChange={setValue}
              />
              <p className="mt-2 text-xs text-[var(--on-text-muted)]">
                Sets this value on all {count} selected contacts. Leaving it blank clears the field.
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-[var(--on-border)]">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-sm rounded text-[var(--on-text-muted)] hover:bg-[var(--on-row-hover)]">
            Cancel
          </button>
          <button
            type="button"
            disabled={!selected || processing}
            onClick={() => void apply()}
            className="px-4 py-1.5 text-sm rounded text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] disabled:opacity-50"
          >
            {processing ? "Applying…" : `Apply to ${count}`}
          </button>
        </div>
      </div>
    </div>
  );
}
