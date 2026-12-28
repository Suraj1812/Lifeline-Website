/**
 * ContactLayoutEditor Component
 * Drag-and-drop builder for the configurable contact detail layout (Ontraport-style).
 * Lets admins organize core + custom fields into sections, reorder them, and save.
 * Uses HTML5 native drag-and-drop (mirrors PipelineKanbanBoard) with button fallbacks.
 */
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  Plus,
  Trash2,
  GripVertical,
  Search,
  X,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  Save,
  AlertTriangle,
  LayoutGrid,
  Pencil,
} from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { firestoreContactLayoutApi } from "@/services/firestoreContactLayout";
import { firestoreCustomFieldsApi } from "@/services/firestoreCustomFields";
import {
  DEFAULT_CONTACT_LAYOUT,
  slugifyFieldKey,
} from "@/services/contacts/defaultLayout";
import {
  CORE_FIELDS,
  CORE_FIELDS_BY_KEY,
} from "@/services/contacts/coreFieldCatalog";
import type { CustomFieldDefinition } from "@/types/customField";
import type {
  ContactLayout,
  LayoutSection,
  FieldRef,
} from "@/types/contactLayout";
import CustomFieldEditor from "./CustomFieldEditor";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Deep-clone sections so we never mutate the imported default. */
function cloneSections(sections: LayoutSection[]): LayoutSection[] {
  return sections.map((s) => ({
    ...s,
    fieldRefs: s.fieldRefs.map((r) => ({ ...r })),
  }));
}

function refKey(ref: FieldRef): string {
  return `${ref.source}:${ref.key}`;
}

// Drag payload encodes the source section + position + the field itself.
interface DragPayload {
  sectionId: string;
  index: number;
  ref: FieldRef;
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function ContactLayoutEditor() {
  const { success, error: toastError } = useToast();

  const [sections, setSections] = useState<LayoutSection[]>([]);
  const [customDefs, setCustomDefs] = useState<CustomFieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [paletteSearch, setPaletteSearch] = useState("");
  const [showFieldEditor, setShowFieldEditor] = useState(false);
  // The custom-field def being edited in the modal (null = create a new field).
  const [editingDef, setEditingDef] = useState<CustomFieldDefinition | null>(null);
  // The section a newly created custom field / palette click should be added to.
  const [targetSectionId, setTargetSectionId] = useState<string>("");

  // Drag state
  const fieldDragRef = useRef<DragPayload | null>(null);
  const sectionDragRef = useRef<number | null>(null);
  const [draggedFieldKey, setDraggedFieldKey] = useState<string | null>(null);
  const [overSectionId, setOverSectionId] = useState<string | null>(null);
  const [draggedSectionIndex, setDraggedSectionIndex] = useState<number | null>(null);

  // ── Load ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const [layout, defs] = await Promise.all([
          firestoreContactLayoutApi.get(),
          firestoreCustomFieldsApi.listActive(),
        ]);
        if (cancelled) return;
        const base = layout ?? DEFAULT_CONTACT_LAYOUT;
        setSections(cloneSections(base.sections));
        setCustomDefs(defs);
      } catch (err) {
        console.error("Error loading contact layout:", err);
        if (!cancelled) {
          setSections(cloneSections(DEFAULT_CONTACT_LAYOUT.sections));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep targetSectionId pointed at a real section (default: last).
  useEffect(() => {
    if (sections.length === 0) {
      setTargetSectionId("");
      return;
    }
    if (!sections.some((s) => s.id === targetSectionId)) {
      setTargetSectionId(sections[sections.length - 1].id);
    }
  }, [sections, targetSectionId]);

  // ── Label resolution ────────────────────────────────────────────────────────

  /** Find the custom def for a ref via key OR slug(key)/slug(name) matching. */
  const findCustomDef = useCallback(
    (ref: FieldRef): CustomFieldDefinition | undefined => {
      const slug = slugifyFieldKey(ref.key);
      return customDefs.find(
        (d) =>
          d.key === ref.key ||
          slugifyFieldKey(d.key) === slug ||
          slugifyFieldKey(d.name) === slug
      );
    },
    [customDefs]
  );

  /** Returns { label, missing } for a placed field ref. */
  const resolveLabel = useCallback(
    (ref: FieldRef): { label: string; missing: boolean } => {
      if (ref.source === "core") {
        const def = CORE_FIELDS_BY_KEY[ref.key];
        return { label: def?.label ?? ref.key, missing: !def };
      }
      const def = findCustomDef(ref);
      return def ? { label: def.name, missing: false } : { label: ref.key, missing: true };
    },
    [findCustomDef]
  );

  // ── Placed-keys set (for palette filtering) ─────────────────────────────────

  const placedRefKeys = useMemo(() => {
    const set = new Set<string>();
    for (const s of sections) {
      for (const r of s.fieldRefs) {
        set.add(refKey(r));
        // Also record the resolved custom slug so a def isn't shown twice.
        if (r.source === "custom") {
          const def = findCustomDef(r);
          if (def) set.add(`custom:${def.key}`);
        }
      }
    }
    return set;
  }, [sections, findCustomDef]);

  /** All available fields not currently placed anywhere. */
  const paletteFields = useMemo(() => {
    const items: { ref: FieldRef; label: string }[] = [];
    for (const f of CORE_FIELDS) {
      const ref: FieldRef = { source: "core", key: f.key };
      if (!placedRefKeys.has(refKey(ref))) {
        items.push({ ref, label: f.label });
      }
    }
    for (const d of customDefs) {
      const ref: FieldRef = { source: "custom", key: d.key };
      if (!placedRefKeys.has(refKey(ref))) {
        items.push({ ref, label: d.name });
      }
    }
    const q = paletteSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.ref.key.toLowerCase().includes(q)
    );
  }, [customDefs, placedRefKeys, paletteSearch]);

  // ── Mutators ─────────────────────────────────────────────────────────────────

  const markDirty = () => setIsDirty(true);

  const updateSection = (id: string, patch: Partial<LayoutSection>) => {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    markDirty();
  };

  const addSection = () => {
    const id = `sec-${Date.now()}-${sections.length}`;
    setSections((prev) => [
      ...prev,
      { id, name: "New Section", columns: 2, fieldRefs: [] },
    ]);
    setTargetSectionId(id);
    markDirty();
  };

  const deleteSection = (id: string) => {
    setSections((prev) => prev.filter((s) => s.id !== id));
    markDirty();
  };

  const removeField = (sectionId: string, index: number) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId
          ? { ...s, fieldRefs: s.fieldRefs.filter((_, i) => i !== index) }
          : s
      )
    );
    markDirty();
  };

  const moveFieldWithin = (sectionId: string, index: number, dir: -1 | 1) => {
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== sectionId) return s;
        const target = index + dir;
        if (target < 0 || target >= s.fieldRefs.length) return s;
        const next = [...s.fieldRefs];
        [next[index], next[target]] = [next[target], next[index]];
        return { ...s, fieldRefs: next };
      })
    );
    markDirty();
  };

  const moveFieldToSection = (
    fromSectionId: string,
    index: number,
    toSectionId: string
  ) => {
    if (fromSectionId === toSectionId) return;
    setSections((prev) => {
      const ref = prev.find((s) => s.id === fromSectionId)?.fieldRefs[index];
      if (!ref) return prev;
      return prev.map((s) => {
        if (s.id === fromSectionId) {
          return { ...s, fieldRefs: s.fieldRefs.filter((_, i) => i !== index) };
        }
        if (s.id === toSectionId) {
          return { ...s, fieldRefs: [...s.fieldRefs, { ...ref }] };
        }
        return s;
      });
    });
    markDirty();
  };

  /** Add a brand-new ref into a section (from palette / new field). */
  const addRefToSection = (sectionId: string, ref: FieldRef) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId && !s.fieldRefs.some((r) => refKey(r) === refKey(ref))
          ? { ...s, fieldRefs: [...s.fieldRefs, { ...ref }] }
          : s
      )
    );
    markDirty();
  };

  // ── Field drag-and-drop ──────────────────────────────────────────────────────

  const handleFieldDragStart = (
    e: React.DragEvent,
    sectionId: string,
    index: number,
    ref: FieldRef
  ) => {
    e.stopPropagation();
    fieldDragRef.current = { sectionId, index, ref };
    setDraggedFieldKey(refKey(ref));
    e.dataTransfer.effectAllowed = "move";
    try {
      e.dataTransfer.setData("text/plain", refKey(ref));
    } catch {
      /* noop */
    }
  };

  const handleFieldDragEnd = () => {
    fieldDragRef.current = null;
    setDraggedFieldKey(null);
    setOverSectionId(null);
  };

  const handleSectionDragOver = (e: React.DragEvent, sectionId: string) => {
    // Only react to field drags (not section reorders).
    if (!fieldDragRef.current) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setOverSectionId(sectionId);
  };

  const handleFieldDropOnSection = (e: React.DragEvent, toSectionId: string) => {
    const payload = fieldDragRef.current;
    setOverSectionId(null);
    if (!payload) return;
    e.preventDefault();
    e.stopPropagation();
    moveFieldToSection(payload.sectionId, payload.index, toSectionId);
    fieldDragRef.current = null;
    setDraggedFieldKey(null);
  };

  /** Drop a dragged chip directly onto another chip → reorder/insert before it. */
  const handleFieldDropOnChip = (
    e: React.DragEvent,
    toSectionId: string,
    toIndex: number
  ) => {
    const payload = fieldDragRef.current;
    if (!payload) return;
    e.preventDefault();
    e.stopPropagation();
    setOverSectionId(null);

    setSections((prev) => {
      const from = prev.find((s) => s.id === payload.sectionId);
      const ref = from?.fieldRefs[payload.index];
      if (!ref) return prev;

      // Remove from source first.
      const removed = prev.map((s) =>
        s.id === payload.sectionId
          ? { ...s, fieldRefs: s.fieldRefs.filter((_, i) => i !== payload.index) }
          : s
      );

      // Compute insertion index (adjust if same section and after removal).
      return removed.map((s) => {
        if (s.id !== toSectionId) return s;
        let insertAt = toIndex;
        if (payload.sectionId === toSectionId && payload.index < toIndex) {
          insertAt = toIndex - 1;
        }
        if (s.fieldRefs.some((r) => refKey(r) === refKey(ref))) return s;
        const next = [...s.fieldRefs];
        next.splice(Math.max(0, Math.min(insertAt, next.length)), 0, { ...ref });
        return { ...s, fieldRefs: next };
      });
    });
    markDirty();
    fieldDragRef.current = null;
    setDraggedFieldKey(null);
  };

  // Palette drag → start a NEW ref (no source section).
  const handlePaletteDragStart = (e: React.DragEvent, ref: FieldRef) => {
    fieldDragRef.current = { sectionId: "__palette__", index: -1, ref };
    setDraggedFieldKey(refKey(ref));
    e.dataTransfer.effectAllowed = "copy";
    try {
      e.dataTransfer.setData("text/plain", refKey(ref));
    } catch {
      /* noop */
    }
  };

  // When dropping a palette item we add a new ref instead of moving.
  const handleDropOnSectionUnified = (e: React.DragEvent, toSectionId: string) => {
    const payload = fieldDragRef.current;
    if (!payload) return;
    if (payload.sectionId === "__palette__") {
      e.preventDefault();
      e.stopPropagation();
      setOverSectionId(null);
      addRefToSection(toSectionId, payload.ref);
      fieldDragRef.current = null;
      setDraggedFieldKey(null);
      return;
    }
    handleFieldDropOnSection(e, toSectionId);
  };

  // ── Section reorder drag-and-drop ────────────────────────────────────────────

  const handleSectionDragStart = (e: React.DragEvent, index: number) => {
    sectionDragRef.current = index;
    setDraggedSectionIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleSectionDragEnd = () => {
    sectionDragRef.current = null;
    setDraggedSectionIndex(null);
  };

  const handleSectionHeaderDragOver = (e: React.DragEvent) => {
    // Only when reordering sections (not dragging fields).
    if (sectionDragRef.current === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleSectionDrop = (e: React.DragEvent, targetIndex: number) => {
    const from = sectionDragRef.current;
    sectionDragRef.current = null;
    setDraggedSectionIndex(null);
    if (from === null || from === targetIndex) return;
    e.preventDefault();
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    markDirty();
  };

  // ── New custom field ─────────────────────────────────────────────────────────

  const handleNewFieldSaved = async () => {
    const wasEditing = !!editingDef;
    try {
      const defs = await firestoreCustomFieldsApi.listActive();
      setCustomDefs(defs);
      // Only a NEWLY-created field gets auto-placed into the target section; editing an
      // existing field's definition just refreshes the defs (it's already placed).
      if (!wasEditing) {
        const newest = defs.reduce<CustomFieldDefinition | null>(
          (acc, d) => (!acc || d.order > acc.order ? d : acc),
          null
        );
        const targetId = targetSectionId || sections[sections.length - 1]?.id;
        if (newest && targetId) {
          addRefToSection(targetId, { source: "custom", key: newest.key });
        }
      }
    } catch (err) {
      console.error("Error refreshing custom fields:", err);
    } finally {
      setEditingDef(null);
    }
  };

  // ── Reset & Save ─────────────────────────────────────────────────────────────

  const handleReset = () => {
    if (
      isDirty &&
      !window.confirm(
        "Reset the layout to the Ontraport default? Unsaved changes will be lost."
      )
    ) {
      return;
    }
    if (
      !isDirty &&
      !window.confirm("Reset the layout to the Ontraport default?")
    ) {
      return;
    }
    setSections(cloneSections(DEFAULT_CONTACT_LAYOUT.sections));
    markDirty();
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const layout: ContactLayout = {
        sections,
        updatedAt: new Date().toISOString(),
      };
      await firestoreContactLayoutApi.save(layout);
      setIsDirty(false);
      success("Layout saved", "Contact detail sections updated.");
    } catch (err) {
      console.error("Error saving contact layout:", err);
      toastError("Save failed", "Could not save the contact layout.");
    } finally {
      setSaving(false);
    }
  };

  // ── Loading ──────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 bg-gray-200 dark:bg-dark-bg rounded w-1/3" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-28 bg-gray-200 dark:bg-dark-bg rounded" />
        ))}
      </div>
    );
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-gray-500" />
            Sections &amp; Layout
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Organize the contact detail into sections and arrange fields.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleReset}
            className="px-3 py-2 border border-gray-200 dark:border-dark-border rounded-lg
              text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg
              transition-colors flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Reset to Ontraport default
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
              disabled:opacity-50 transition-colors flex items-center gap-2 text-sm"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save"}
            {isDirty && !saving && (
              <span className="w-2 h-2 rounded-full bg-white/80" title="Unsaved changes" />
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Sections column */}
        <div className="lg:col-span-2 space-y-3">
          {sections.length === 0 && (
            <div className="text-center py-10 bg-gray-50 dark:bg-dark-bg rounded-lg">
              <LayoutGrid className="w-10 h-10 mx-auto text-gray-300 dark:text-gray-600 mb-2" />
              <p className="text-gray-600 dark:text-gray-400 mb-3">No sections yet</p>
              <button onClick={addSection} className="text-brand-primary hover:underline">
                Add your first section
              </button>
            </div>
          )}

          {sections.map((section, sIndex) => {
            const isOver = overSectionId === section.id;
            const isSectionDragging = draggedSectionIndex === sIndex;
            return (
              <div
                key={section.id}
                onDragOver={(e) => {
                  handleSectionHeaderDragOver(e);
                  handleSectionDragOver(e, section.id);
                }}
                onDrop={(e) => {
                  if (sectionDragRef.current !== null) {
                    handleSectionDrop(e, sIndex);
                  } else {
                    handleDropOnSectionUnified(e, section.id);
                  }
                }}
                className={`rounded-lg border bg-white dark:bg-dark-bgSecondary transition-all
                  ${isOver ? "border-brand-primary ring-2 ring-brand-primary/30" : "border-gray-200 dark:border-dark-border"}
                  ${isSectionDragging ? "opacity-50" : ""}`}
              >
                {/* Section header */}
                <div className="flex items-center gap-2 p-3 border-b border-gray-100 dark:border-dark-border/60">
                  <div
                    draggable
                    onDragStart={(e) => handleSectionDragStart(e, sIndex)}
                    onDragEnd={handleSectionDragEnd}
                    className="text-gray-300 dark:text-gray-600 cursor-grab active:cursor-grabbing"
                    title="Drag to reorder section"
                  >
                    <GripVertical className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={section.name}
                    onChange={(e) => updateSection(section.id, { name: e.target.value })}
                    className="flex-1 min-w-0 px-2 py-1 rounded-md border border-transparent
                      bg-transparent text-gray-900 dark:text-white font-medium text-sm
                      hover:border-gray-200 dark:hover:border-dark-border
                      focus:outline-none focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/40"
                  />
                  <select
                    value={section.columns}
                    onChange={(e) =>
                      updateSection(section.id, {
                        columns: Number(e.target.value) as 1 | 2 | 3,
                      })
                    }
                    title="Columns"
                    className="px-2 py-1 rounded-md border border-gray-200 dark:border-dark-border
                      bg-white dark:bg-dark-bg text-gray-700 dark:text-gray-300 text-xs
                      focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                  >
                    <option value={1}>1 col</option>
                    <option value={2}>2 cols</option>
                    <option value={3}>3 cols</option>
                  </select>
                  <button
                    onClick={() => deleteSection(section.id)}
                    title="Delete section"
                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Field chips */}
                <div className="p-3">
                  {section.fieldRefs.length === 0 ? (
                    <div
                      className={`flex items-center justify-center h-16 text-xs rounded-lg
                        border-2 border-dashed
                        ${isOver
                          ? "border-brand-primary/50 text-brand-primary"
                          : "border-gray-200 dark:border-dark-border text-gray-400 dark:text-gray-500"}`}
                    >
                      {isOver ? "Drop field here" : "No fields — drag from the palette"}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {section.fieldRefs.map((ref, fIndex) => {
                        const { label, missing } = resolveLabel(ref);
                        const isChipDragging = draggedFieldKey === refKey(ref);
                        return (
                          <div
                            key={refKey(ref) + fIndex}
                            draggable
                            onDragStart={(e) =>
                              handleFieldDragStart(e, section.id, fIndex, ref)
                            }
                            onDragEnd={handleFieldDragEnd}
                            onDragOver={(e) => {
                              if (fieldDragRef.current) {
                                e.preventDefault();
                                e.stopPropagation();
                              }
                            }}
                            onDrop={(e) => handleFieldDropOnChip(e, section.id, fIndex)}
                            className={`group inline-flex items-center gap-1 pl-2 pr-1 py-1 rounded-lg border text-xs
                              cursor-grab active:cursor-grabbing transition-colors
                              ${isChipDragging ? "opacity-40" : ""}
                              ${missing
                                ? "border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300"
                                : ref.source === "core"
                                  ? "border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-gray-700 dark:text-gray-300"
                                  : "border-brand-primary/30 bg-brand-primary/5 text-brand-primary"}`}
                          >
                            <GripVertical className="w-3 h-3 opacity-40" />
                            <span className="font-medium truncate max-w-[140px]" title={label}>
                              {label}
                            </span>
                            {missing && (
                              <span
                                className="inline-flex items-center gap-0.5 px-1 rounded bg-amber-200/60 dark:bg-amber-800/40 text-[10px]"
                                title="No matching field definition"
                              >
                                <AlertTriangle className="w-2.5 h-2.5" /> missing
                              </span>
                            )}
                            {/* Move controls */}
                            <button
                              onClick={() => moveFieldWithin(section.id, fIndex, -1)}
                              disabled={fIndex === 0}
                              title="Move up/left"
                              className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                            >
                              <ChevronUp className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => moveFieldWithin(section.id, fIndex, 1)}
                              disabled={fIndex === section.fieldRefs.length - 1}
                              title="Move down/right"
                              className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30"
                            >
                              <ChevronDown className="w-3 h-3" />
                            </button>
                            {/* Move-to-section dropdown */}
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  moveFieldToSection(section.id, fIndex, e.target.value);
                                }
                              }}
                              title="Move to section"
                              className="bg-transparent text-[10px] border-0 focus:outline-none cursor-pointer max-w-[18px] appearance-none"
                            >
                              <option value="">▾</option>
                              {sections
                                .filter((s) => s.id !== section.id)
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name || "Untitled"}
                                  </option>
                                ))}
                            </select>
                            {/* Edit field settings (custom fields only) */}
                            {ref.source === "custom" && (() => {
                              const def = findCustomDef(ref);
                              return def ? (
                                <button
                                  onClick={() => {
                                    setEditingDef(def);
                                    setShowFieldEditor(true);
                                  }}
                                  title="Edit field settings"
                                  className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              ) : null;
                            })()}
                            {/* Remove */}
                            <button
                              onClick={() => removeField(section.id, fIndex)}
                              title="Remove field"
                              className="p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-900/30 hover:text-red-500"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Section-level actions */}
          {sections.length > 0 && (
            <button
              onClick={addSection}
              className="w-full px-4 py-2.5 border-2 border-dashed border-gray-200 dark:border-dark-border
                rounded-lg text-sm text-gray-500 dark:text-gray-400
                hover:border-brand-primary/40 hover:text-brand-primary transition-colors
                flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New Section
            </button>
          )}
        </div>

        {/* Palette panel */}
        <div className="lg:col-span-1">
          <div className="rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-3 lg:sticky lg:top-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                Available Fields
              </h3>
              <button
                onClick={() => {
                  setTargetSectionId(
                    targetSectionId || sections[sections.length - 1]?.id || ""
                  );
                  setEditingDef(null);
                  setShowFieldEditor(true);
                }}
                className="text-xs text-brand-primary hover:underline flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                Create New Field
              </button>
            </div>

            {/* Target section picker (for palette clicks + new fields) */}
            {sections.length > 0 && (
              <label className="block text-xs text-gray-500 dark:text-gray-400">
                Add to section
                <select
                  value={targetSectionId}
                  onChange={(e) => setTargetSectionId(e.target.value)}
                  className="mt-1 w-full px-2 py-1.5 rounded-md border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-700 dark:text-gray-300 text-xs
                    focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name || "Untitled"}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input
                type="text"
                value={paletteSearch}
                onChange={(e) => setPaletteSearch(e.target.value)}
                placeholder="Search fields..."
                className="w-full pl-8 pr-3 py-1.5 rounded-md border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-xs
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
              />
            </div>

            {/* Field list */}
            <div className="max-h-[60vh] overflow-y-auto space-y-1 pr-1">
              {paletteFields.length === 0 ? (
                <p className="text-xs text-gray-400 dark:text-gray-500 py-6 text-center">
                  {paletteSearch
                    ? "No matching fields"
                    : "All fields are placed in sections"}
                </p>
              ) : (
                paletteFields.map(({ ref, label }) => (
                  <div
                    key={refKey(ref)}
                    draggable
                    onDragStart={(e) => handlePaletteDragStart(e, ref)}
                    onDragEnd={handleFieldDragEnd}
                    className="group w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-xs
                      border border-transparent hover:border-gray-200 dark:hover:border-dark-border
                      hover:bg-gray-50 dark:hover:bg-dark-bg cursor-grab active:cursor-grabbing
                      text-gray-700 dark:text-gray-300 transition-colors"
                  >
                    <GripVertical className="w-3 h-3 text-gray-300 dark:text-gray-600 flex-shrink-0" />
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = targetSectionId || sections[sections.length - 1]?.id;
                        if (targetId) addRefToSection(targetId, ref);
                      }}
                      title="Add to section"
                      className="truncate flex-1 text-left"
                    >
                      {label}
                    </button>
                    {ref.source === "custom" && (() => {
                      const def = findCustomDef(ref);
                      return def ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDef(def);
                            setShowFieldEditor(true);
                          }}
                          title="Edit field settings"
                          className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 opacity-0 group-hover:opacity-100 flex-shrink-0"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      ) : null;
                    })()}
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full flex-shrink-0
                        ${ref.source === "core"
                          ? "bg-gray-100 dark:bg-dark-bg text-gray-500 dark:text-gray-400"
                          : "bg-brand-primary/10 text-brand-primary"}`}
                    >
                      {ref.source}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* New custom field modal */}
      <CustomFieldEditor
        isOpen={showFieldEditor}
        onClose={() => {
          setShowFieldEditor(false);
          setEditingDef(null);
        }}
        onSave={handleNewFieldSaved}
        field={editingDef}
        maxOrder={customDefs.reduce((m, d) => Math.max(m, d.order), 0)}
      />
    </div>
  );
}
