import { useEffect, useRef, useState } from "react";
import { Search, X, Loader2 } from "lucide-react";
import type { Lead } from "@/types/lead";
import type { ResolvedField } from "@/types/contactLayout";
import { useContactLayout } from "@/services/contacts/useContactLayout";
import CollapsibleSection from "@/components/admin/contacts/detail/CollapsibleSection";
import FieldRenderer from "@/components/admin/contacts/detail/FieldRenderer";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { upsertContactInCache } from "@/contexts/ContactsDataContext";
import { useToast } from "@/contexts/ToastContext";

interface Props {
  lead: Lead;
  onChanged: (updated?: Lead) => void;
}

function readValue(lead: Lead, field: ResolvedField): unknown {
  if (field.source === "custom") return lead.customFields?.[field.key];
  return (lead as unknown as Record<string, unknown>)[field.key];
}

interface InlineFieldProps {
  lead: Lead;
  field: ResolvedField;
  fieldId: string;
  editingKey: string | null;
  setEditingKey: (key: string | null) => void;
  onChanged: (updated?: Lead) => void;
}

function InlineField({
  lead,
  field,
  fieldId,
  editingKey,
  setEditingKey,
  onChanged,
}: InlineFieldProps) {
  const { success, error } = useToast();
  const [draft, setDraft] = useState<unknown>(undefined);
  const [saving, setSaving] = useState(false);
  const editRef = useRef<HTMLDivElement>(null);
  const isEditing = editingKey === fieldId;
  const current = readValue(lead, field);

  // Auto-focus the input once, when this field enters edit mode. preventScroll
  // stops the browser from scrolling the field into view; keying on isEditing
  // means it never re-fires on keystrokes (which previously stole focus + jittered scroll).
  useEffect(() => {
    if (isEditing) {
      editRef.current
        ?.querySelector<HTMLElement>("input,select,textarea")
        ?.focus({ preventScroll: true });
    }
  }, [isEditing]);

  const label = field.required ? `${field.label} *` : field.label;
  const rendererType = field.type; // FieldRenderer now supports the full FieldRenderType (incl. list/multiselect)

  const beginEdit = () => {
    if (field.readOnly || saving) return;
    setDraft(current);
    setEditingKey(fieldId);
  };

  const cancel = () => {
    setEditingKey(null);
    setDraft(undefined);
  };

  const save = async () => {
    if (saving) return;
    if (draft === current) {
      cancel();
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<Lead> =
        field.source === "custom"
          ? {
              customFields: {
                ...(lead.customFields || {}),
                [field.key]: draft,
              },
            }
          : ({ [field.key]: draft } as Partial<Lead>);
      // Editing the WhatsApp Opt-In field inline is a deliberate admin toggle — it alone
      // may revoke consent (firestoreLeads.update ignores passive opt-out writes).
      const updated = await firestoreLeadsApi.update(lead.id, payload, {
        consentAuthority: field.key === "whatsappOptIn",
      });
      success("Saved");
      // Keep the contacts list (a sibling route served from a module cache) in step,
      // without forcing it to discard and re-decrypt the whole contact set.
      upsertContactInCache(updated);
      onChanged(updated);
      setEditingKey(null);
      setDraft(undefined);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Please try again.";
      error("Save failed", message);
    } finally {
      setSaving(false);
    }
  };

  // Read-only fields: render value only, no click-to-edit, muted look.
  if (field.readOnly) {
    return (
      <div className="opacity-70">
        <FieldRenderer
          label={label}
          value={current}
          type={rendererType}
          options={field.options}
          editing={false}
        />
      </div>
    );
  }

  if (isEditing) {
    return (
      <div
        ref={editRef}
        onBlur={(e) => {
          // Save only when focus truly leaves this field wrapper.
          if (!e.currentTarget.contains(e.relatedTarget as Node)) void save();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && rendererType !== "longtext") {
            e.preventDefault();
            void save();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancel();
          }
        }}
      >
        <FieldRenderer
          label={label}
          value={draft}
          type={rendererType}
          options={field.options}
          placeholder={field.placeholder}
          editing
          onChange={setDraft}
        />
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={beginEdit}
      onKeyDown={(e) => {
        if (e.key === "Enter") beginEdit();
      }}
      className="cursor-pointer rounded hover:bg-[var(--on-row-hover)] -mx-1 px-1 transition-colors"
    >
      <FieldRenderer
        label={label}
        value={current}
        type={rendererType}
        options={field.options}
        editing={false}
      />
    </div>
  );
}

export default function ContactInformationTab({ lead, onChanged }: Props) {
  // Fields on the layout's hidden list stay off this tab unless "Show hidden fields" is on (data is kept).
  const [showHidden, setShowHidden] = useState(false);
  const { sections, loading, layout } = useContactLayout({ hideFields: !showHidden });
  const hiddenCount = layout.hiddenFieldKeys?.length ?? 0;
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const visibleSections = sections
    .filter((s) => s.fields.length > 0)
    .map((s) =>
      q && !s.name.toLowerCase().includes(q)
        ? { ...s, fields: s.fields.filter((f) => f.label.toLowerCase().includes(q)) }
        : s
    )
    .filter((s) => s.fields.length > 0);

  // Progressive render: core fields show immediately (from the cached/default layout);
  // custom fields hydrate when the schema finishes loading — no full-pane spinner.

  return (
    <div>
      {loading && (
        <div className="flex items-center gap-2 text-[11px] text-[var(--on-text-muted)] mb-2">
          <Loader2 className="animate-spin" size={12} /> Loading additional fields…
        </div>
      )}
      {/* Field search — filter to any field by name and jump straight to it */}
      <div className="sticky top-0 z-10 mb-3 bg-[var(--on-page-bg)] py-2">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--on-text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fields… (e.g. blood pressure, deposit, arrival)"
            className="w-full pl-9 pr-9 py-2 text-sm rounded-md border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--on-text-muted)] hover:text-[var(--on-text)]"
              title="Clear"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setShowHidden((v) => !v)}
          className="mb-3 text-xs text-[var(--on-blue)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--on-blue)]"
        >
          {showHidden ? "Hide the rarely used fields again" : `Show hidden fields (${hiddenCount})`}
        </button>
      )}

      {q && visibleSections.length === 0 && (
        <div className="py-10 text-center text-sm text-[var(--on-text-muted)]">
          No fields match “{query}”.
        </div>
      )}

      {visibleSections.map((section) => (
        <div key={section.id + (q ? "-q" : "")} id={section.id} className="scroll-mt-4">
          <CollapsibleSection
            title={section.name}
            columns={section.columns}
            defaultOpen={q ? true : !section.collapsedByDefault}
          >
            {section.fields.map((field) => {
              const fieldId = `${section.id}:${field.key}`;
              return (
                <InlineField
                  key={fieldId}
                  lead={lead}
                  field={field}
                  fieldId={fieldId}
                  editingKey={editingKey}
                  setEditingKey={setEditingKey}
                  onChanged={onChanged}
                />
              );
            })}
          </CollapsibleSection>
        </div>
      ))}
    </div>
  );
}
