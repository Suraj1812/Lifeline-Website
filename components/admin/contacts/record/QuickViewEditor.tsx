/**
 * Quick view in edit mode (Aditya, 4 Nov 2026: edit in place). Uses the Details tab's field inputs and saves only
 * the fields that changed, one key each — never the whole customFields map (which could undo a customer's fresh form
 * answers). Saved exactly like the Details tab (firestoreLeadsApi.update), then the contacts list cache is updated.
 */
import { useMemo, useState } from "react";
import type { Lead } from "@/types/lead";
import type { ResolvedField } from "@/types/contactLayout";
import FieldRenderer from "@/components/admin/contacts/detail/FieldRenderer";
import { useContactLayout, customToResolved } from "@/services/contacts/useContactLayout";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { upsertContactInCache } from "@/contexts/ContactsDataContext";
import { useToast } from "@/contexts/ToastContext";
import { FOCUS } from "./format";

interface Props {
  lead: Lead;
  onSaved: (updated: Lead) => void;
  onCancel: () => void;
}

const CORE: ResolvedField[] = [
  { source: "core", key: "firstName", label: "First name", type: "text" },
  { source: "core", key: "lastName", label: "Last name", type: "text" },
  { source: "core", key: "phone", label: "Phone", type: "text" },
  { source: "core", key: "email", label: "Email", type: "text" },
  { source: "core", key: "hearAboutUs", label: "Heard about us", type: "text" },
];
const CUSTOM_KEYS = ["gender", "birthday", "main_language", "health_condition", "address", "address_2", "city", "state", "zip_code"];

function read(lead: Lead, f: ResolvedField): unknown {
  return f.source === "custom" ? lead.customFields?.[f.key] : (lead as unknown as Record<string, unknown>)[f.key];
}

export default function QuickViewEditor({ lead, onSaved, onCancel }: Props) {
  const { customDefs, loading } = useContactLayout();
  const { success, error } = useToast();
  const fields = useMemo(() => {
    const custom = CUSTOM_KEYS.map((k) => customDefs.find((d) => d.key === k)).filter((d): d is NonNullable<typeof d> => !!d).map(customToResolved);
    return [...CORE, ...custom];
  }, [customDefs]);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const changedCore: Record<string, unknown> = {};
    const changedCustom: Record<string, unknown> = {};
    for (const f of fields) {
      if (!(f.key in draft) || draft[f.key] === read(lead, f)) continue;
      if (f.source === "custom") changedCustom[f.key] = draft[f.key];
      else changedCore[f.key] = draft[f.key];
    }
    if (!Object.keys(changedCore).length && !Object.keys(changedCustom).length) {
      onCancel();
      return;
    }
    setSaving(true);
    try {
      const payload = { ...changedCore, ...(Object.keys(changedCustom).length ? { customFields: changedCustom } : {}) } as Partial<Lead>;
      const updated = await firestoreLeadsApi.update(lead.id, payload);
      upsertContactInCache(updated);
      success("Saved");
      onSaved(updated);
    } catch (e: unknown) {
      error("Save failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-[var(--on-text-muted)]">Loading fields…</p>;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
        {fields.map((f) => (
          <FieldRenderer
            key={f.key}
            label={f.label}
            value={f.key in draft ? draft[f.key] : read(lead, f)}
            type={f.type}
            options={f.options}
            placeholder={f.placeholder}
            editing
            onChange={(v) => setDraft((d) => ({ ...d, [f.key]: v }))}
          />
        ))}
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={`rounded-md bg-[var(--on-tab-active)] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60 ${FOCUS}`}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className={`rounded-md border border-[var(--on-border)] px-3 py-1.5 text-sm ${FOCUS}`}>
          Cancel
        </button>
      </div>
    </form>
  );
}
