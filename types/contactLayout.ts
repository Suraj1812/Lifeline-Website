/**
 * Unified, configurable contact detail layout (Ontraport-style).
 *
 * ONE layout doc is the single source of truth for the detail page's sections and
 * field order. Every field — core (Lead top-level) AND custom (lead.customFields) —
 * is referenced here, so any field can live in any section. Custom fields are
 * referenced by KEY (identical across staging/prod since custom-field defs are
 * shared config), so the layout doc itself can be staging-separated safely.
 */

/** How a field's value is edited/rendered in the detail view. */
export type FieldRenderType =
  | "text"
  | "number"
  | "date"
  | "boolean"
  | "longtext"
  | "select"
  | "multiselect"
  | "phone"
  | "email"
  | "url"
  | "list" // repeatable +ADD list of free-text items (value: string[])
  | "datetime"
  | "country"
  | "color"
  | "file"
  | "image";

/** A reference to a field placed in a section. */
export interface FieldRef {
  source: "core" | "custom";
  /** core: the Lead key (e.g. 'email'); custom: the custom-field key/slug. */
  key: string;
}

export interface LayoutSection {
  id: string;
  name: string;
  columns: 1 | 2 | 3;
  collapsedByDefault?: boolean;
  fieldRefs: FieldRef[];
}

export interface ContactLayout {
  sections: LayoutSection[];
  updatedAt: string;
  /**
   * Custom field keys hidden on the contact page only (One Record, Aditya 4 Nov 2026: 33 empty or duplicate
   * fields). The data stays; forms, filters, automations and the layout editor still see them; "Show hidden
   * fields" brings them back on a contact. Un-hide = remove the key from this list.
   */
  hiddenFieldKeys?: string[];
}

/** A field resolved to everything needed to render/edit it. */
export interface ResolvedField {
  source: "core" | "custom";
  key: string;
  label: string;
  type: FieldRenderType;
  options?: { value: string; label: string; color?: string }[];
  readOnly?: boolean;
  required?: boolean;
  placeholder?: string;
}

export interface ResolvedSection {
  id: string;
  name: string;
  columns: 1 | 2 | 3;
  collapsedByDefault?: boolean;
  fields: ResolvedField[];
}

/** Auto-section id/name for custom fields not placed anywhere in the layout. */
export const ADDITIONAL_INFO_SECTION_ID = "__additional__";
export const ADDITIONAL_INFO_SECTION_NAME = "Additional Information";
