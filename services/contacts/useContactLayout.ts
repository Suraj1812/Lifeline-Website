/**
 * Resolves the configurable contact layout into renderable sections by merging:
 *   saved layout doc (or DEFAULT_CONTACT_LAYOUT) + core field catalog + custom defs.
 *
 * Resilience: custom refs match a def by exact key OR slug(name); refs with no
 * matching active def are dropped; any active custom def NOT referenced anywhere is
 * appended to an "Additional Information" section so nothing is ever hidden.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getCachedContactSchema,
  ensureContactSchema,
  subscribeContactSchema,
} from "@/services/contacts/contactSchemaCache";
import { CORE_FIELDS_BY_KEY } from "@/services/contacts/coreFieldCatalog";
import { DEFAULT_CONTACT_LAYOUT, slugifyFieldKey } from "@/services/contacts/defaultLayout";
import type { CustomFieldDefinition, CustomFieldType } from "@/types/customField";
import {
  ADDITIONAL_INFO_SECTION_ID,
  ADDITIONAL_INFO_SECTION_NAME,
  type ContactLayout,
  type FieldRenderType,
  type ResolvedField,
  type ResolvedSection,
} from "@/types/contactLayout";

export function mapCustomType(t: CustomFieldType): FieldRenderType {
  switch (t) {
    case "listselection": return "list";
    case "multiselect": return "multiselect";
    case "checkbox": return "boolean";
    case "textarea": return "longtext";
    case "dropdown": return "select";
    case "date": return "date";
    case "number": return "number";
    case "phone": return "phone";
    case "email": return "email";
    case "url": return "url";
    case "datetime": return "datetime";
    case "country": return "country";
    case "color": return "color";
    case "address": return "longtext";
    case "file": return "file";
    case "image": return "image";
    default: return "text"; // text
  }
}

export function customToResolved(def: CustomFieldDefinition): ResolvedField {
  return {
    source: "custom",
    key: def.key,
    label: def.name,
    type: mapCustomType(def.type),
    options: def.options?.map((o) => ({ value: o, label: o, color: def.optionColors?.[o] })),
    required: def.required,
    placeholder: def.placeholder,
  };
}

/** Pure resolver — usable outside React (e.g. the layout editor preview). */
export function resolveLayout(
  layout: ContactLayout,
  allCustomDefs: CustomFieldDefinition[],
  opts: { hideFields?: boolean } = {}
): ResolvedSection[] {
  // Hidden fields leave before both the section loop and the "Additional Information" leftovers, or they would
  // come straight back there. Opt-in, so the layout editor keeps showing every field.
  const hidden = opts.hideFields ? new Set(layout.hiddenFieldKeys ?? []) : null;
  const customDefs = hidden ? allCustomDefs.filter((d) => !hidden.has(d.key)) : allCustomDefs;
  // Index custom defs by exact key and by slug(name) for resilient matching.
  const byKey = new Map<string, CustomFieldDefinition>();
  const bySlug = new Map<string, CustomFieldDefinition>();
  for (const def of customDefs) {
    byKey.set(def.key, def);
    bySlug.set(slugifyFieldKey(def.key), def);
    bySlug.set(slugifyFieldKey(def.name), def);
  }

  const usedCustomKeys = new Set<string>();
  const sections: ResolvedSection[] = [];

  for (const sec of layout.sections) {
    const fields: ResolvedField[] = [];
    for (const ref of sec.fieldRefs) {
      if (ref.source === "core") {
        const def = CORE_FIELDS_BY_KEY[ref.key];
        if (def) {
          fields.push({
            source: "core",
            key: def.key,
            label: def.label,
            type: def.type,
            options: def.options,
            readOnly: def.readOnly,
          });
        }
        continue;
      }
      // custom
      const def = byKey.get(ref.key) || bySlug.get(slugifyFieldKey(ref.key));
      if (def && !usedCustomKeys.has(def.key)) {
        usedCustomKeys.add(def.key);
        fields.push(customToResolved(def));
      }
    }
    sections.push({
      id: sec.id,
      name: sec.name,
      columns: sec.columns,
      collapsedByDefault: sec.collapsedByDefault,
      fields,
    });
  }

  // Catch-all: any active custom def not placed anywhere.
  const leftovers = customDefs.filter((d) => !usedCustomKeys.has(d.key));
  if (leftovers.length > 0) {
    sections.push({
      id: ADDITIONAL_INFO_SECTION_ID,
      name: ADDITIONAL_INFO_SECTION_NAME,
      columns: 3,
      fields: leftovers.map(customToResolved),
    });
  }

  return sections;
}

interface UseContactLayoutResult {
  sections: ResolvedSection[];
  layout: ContactLayout;
  customDefs: CustomFieldDefinition[];
  loading: boolean;
  reload: () => Promise<void>;
}

export function useContactLayout(opts: { hideFields?: boolean } = {}): UseContactLayoutResult {
  // Session-cached schema (layout + custom-field defs). Warm from memory/localStorage so
  // the tab paints instantly instead of re-reading ~200 field docs on every contact open.
  const [schema, setSchema] = useState(() => getCachedContactSchema());
  const [loading, setLoading] = useState(() => getCachedContactSchema() == null);

  // Force a fresh fetch (used to refresh after a field/layout edit).
  const reload = useCallback(async () => {
    try {
      const s = await ensureContactSchema(true);
      setSchema(s);
    } catch (e) {
      console.error("Failed to load contact layout:", e);
      if (!getCachedContactSchema()) setSchema({ layout: DEFAULT_CONTACT_LAYOUT, customDefs: [] });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    // React to cache changes (invalidation from an editor, or a completed revalidation).
    const unsub = subscribeContactSchema(() => {
      if (!alive) return;
      const c = getCachedContactSchema();
      setSchema(c);
      if (!c) void ensureContactSchema(false).then((s) => { if (alive) setSchema(s); }).catch(() => {});
    });

    const cached = getCachedContactSchema();
    if (cached) {
      // Warm cache → render immediately, revalidate in the background (no spinner).
      setSchema(cached);
      setLoading(false);
      void ensureContactSchema(false).then((s) => { if (alive) setSchema(s); }).catch(() => {});
    } else {
      // Cold — load once. (Core fields still render immediately via the DEFAULT layout below.)
      setLoading(true);
      ensureContactSchema(false)
        .then((s) => { if (alive) { setSchema(s); setLoading(false); } })
        .catch(() => { if (alive) { setSchema({ layout: DEFAULT_CONTACT_LAYOUT, customDefs: [] }); setLoading(false); } });
    }
    return () => { alive = false; unsub(); };
  }, []);

  const layout: ContactLayout = schema?.layout ?? DEFAULT_CONTACT_LAYOUT;
  const customDefs: CustomFieldDefinition[] = schema?.customDefs ?? [];
  const hideFields = opts.hideFields === true;
  const sections = useMemo(() => resolveLayout(layout, customDefs, { hideFields }), [layout, customDefs, hideFields]);

  return { sections, layout, customDefs, loading, reload };
}
