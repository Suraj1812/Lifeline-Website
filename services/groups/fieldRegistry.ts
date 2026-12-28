/**
 * Field registry for the Groups condition builder + column editor.
 *
 * Unifies curated core Lead fields with admin-defined custom fields into a single
 * `FieldDescriptor[]`, grouped by section for the "SELECT FIELD" dropdown.
 */

import {
  PROGRAM_STAGES,
  ECOMMERCE_STAGES,
  LEAD_SOURCES,
  LEAD_TEMPERATURES,
} from "@/types/lead";
import type { CustomFieldDefinition, CustomFieldType } from "@/types/customField";
import type { ContactLayout } from "@/types/contactLayout";
import { slugifyFieldKey } from "@/services/contacts/defaultLayout";

export type EngineFieldType =
  | "text"
  | "number"
  | "date"
  | "select"
  | "multiselect"
  | "tags"
  | "boolean";

export interface FieldOption {
  value: string;
  label: string;
  /** Hex colour configured per option in the custom-field editor (dropdown/multiselect). */
  color?: string;
}

export interface FieldDescriptor {
  key: string; // 'email' | 'customFields.company'
  label: string;
  type: EngineFieldType;
  section: string; // grouping label for the field dropdown
  options?: FieldOption[]; // for select / multiselect
}

const STAGE_OPTIONS: FieldOption[] = (() => {
  const seen = new Set<string>();
  const out: FieldOption[] = [];
  for (const s of [...PROGRAM_STAGES, ...ECOMMERCE_STAGES]) {
    if (seen.has(s.id)) continue;
    seen.add(s.id);
    out.push({ value: s.id, label: s.label });
  }
  return out;
})();

const SOURCE_OPTIONS: FieldOption[] = LEAD_SOURCES.map((s) => ({
  value: s.id,
  label: s.label,
}));

const TEMPERATURE_OPTIONS: FieldOption[] = LEAD_TEMPERATURES.map((t) => ({
  value: t.id,
  label: t.label,
}));

/** Curated core fields exposed to Groups (not every Lead field — the useful ones). */
export const CORE_FIELDS: FieldDescriptor[] = [
  // Contact Information
  { key: "firstName", label: "First Name", type: "text", section: "Contact Information" },
  { key: "lastName", label: "Last Name", type: "text", section: "Contact Information" },
  { key: "email", label: "Email", type: "text", section: "Contact Information" },
  { key: "phone", label: "Phone / SMS Number", type: "text", section: "Contact Information" },
  { key: "whatsappOptIn", label: "WhatsApp Opt-In", type: "boolean", section: "Contact Information" },

  // Pipeline & Scoring
  {
    key: "pipeline",
    label: "Pipeline",
    type: "select",
    section: "Pipeline & Scoring",
    options: [
      { value: "program", label: "Program" },
      { value: "ecommerce", label: "E-commerce" },
    ],
  },
  { key: "stage", label: "Stage", type: "select", section: "Pipeline & Scoring", options: STAGE_OPTIONS },
  {
    key: "temperature",
    label: "Temperature",
    type: "select",
    section: "Pipeline & Scoring",
    options: TEMPERATURE_OPTIONS,
  },
  { key: "score", label: "Score", type: "number", section: "Pipeline & Scoring" },

  // Tags
  { key: "tags", label: "Tags", type: "tags", section: "Tags" },

  // Source & Attribution
  { key: "source", label: "Source", type: "select", section: "Source & Attribution", options: SOURCE_OPTIONS },
  { key: "originalSource", label: "First Source", type: "select", section: "Source & Attribution", options: SOURCE_OPTIONS },
  { key: "utmSource", label: "UTM Source", type: "text", section: "Source & Attribution" },
  { key: "utmMedium", label: "UTM Medium", type: "text", section: "Source & Attribution" },
  { key: "utmCampaign", label: "UTM Campaign", type: "text", section: "Source & Attribution" },
  { key: "campaignSource", label: "Campaign Source", type: "text", section: "Source & Attribution" },
  { key: "landingPageSlug", label: "Landing Page", type: "text", section: "Source & Attribution" },
  { key: "programInterest", label: "Program Interest", type: "text", section: "Source & Attribution" },
  { key: "healthCondition", label: "Health Condition", type: "text", section: "Source & Attribution" },

  // Assignment
  { key: "assignedTo", label: "Assigned To (ID)", type: "text", section: "Assignment" },
  { key: "assignedToName", label: "Assigned To (Name)", type: "text", section: "Assignment" },

  // Engagement
  { key: "lastContactedAt", label: "Last Activity", type: "date", section: "Engagement" },
  { key: "lastActiveAt", label: "Last Engaged", type: "date", section: "Engagement" },
  { key: "nextFollowUpAt", label: "Next Follow-Up", type: "date", section: "Engagement" },
  { key: "followUpCount", label: "Follow-Up Count", type: "number", section: "Engagement" },

  // Email status
  {
    key: "marketingEmailStatus",
    label: "Marketing Email Status",
    type: "select",
    section: "Email",
    options: [
      { value: "subscribed", label: "Subscribed" },
      { value: "unsubscribed", label: "Unsubscribed" },
      { value: "legacy", label: "Legacy" },
    ],
  },
  {
    key: "deliveryEmailStatus",
    label: "Delivery Email Status",
    type: "select",
    section: "Email",
    options: [
      { value: "active", label: "Active" },
      { value: "hard-bounced", label: "Hard Bounced" },
      { value: "complained", label: "Complained" },
    ],
  },

  // Conversion
  { key: "revenue", label: "Revenue", type: "number", section: "Conversion" },
  { key: "convertedAt", label: "Converted At", type: "date", section: "Conversion" },

  // System
  { key: "createdAt", label: "Date Added", type: "date", section: "System" },
  { key: "updatedAt", label: "Date Modified", type: "date", section: "System" },
];

function mapCustomType(t: CustomFieldType): EngineFieldType {
  switch (t) {
    case "number":
      return "number";
    case "date":
    case "datetime":
      return "date";
    case "dropdown":
      return "select";
    case "multiselect":
      return "multiselect";
    case "checkbox":
      return "boolean";
    default:
      return "text"; // text, textarea, url, phone, email
  }
}

/** Build the full descriptor list (core + active custom fields). */
export function buildFieldRegistry(
  customFields: CustomFieldDefinition[],
  layout?: ContactLayout
): FieldDescriptor[] {
  // Map each CUSTOM field ref (by slug) to the section name it lives in.
  const sectionBySlug: Record<string, string> = {};
  if (layout) {
    for (const s of layout.sections) {
      for (const ref of s.fieldRefs) {
        if (ref.source === "custom") {
          sectionBySlug[slugifyFieldKey(ref.key)] = s.name;
        }
      }
    }
  }

  const custom: FieldDescriptor[] = customFields.map((cf) => ({
    key: `customFields.${cf.key}`,
    label: cf.name,
    type: mapCustomType(cf.type),
    section:
      sectionBySlug[slugifyFieldKey(cf.key)] ??
      sectionBySlug[slugifyFieldKey(cf.name)] ??
      "Custom Fields",
    options: cf.options?.map((o) => ({ value: o, label: o, color: cf.optionColors?.[o] })),
  }));
  return [...CORE_FIELDS, ...custom];
}

/** Group descriptors by their section, preserving first-seen order. */
export function groupFieldsBySection(
  fields: FieldDescriptor[]
): { section: string; fields: FieldDescriptor[] }[] {
  const order: string[] = [];
  const map = new Map<string, FieldDescriptor[]>();
  for (const f of fields) {
    if (!map.has(f.section)) {
      map.set(f.section, []);
      order.push(f.section);
    }
    map.get(f.section)!.push(f);
  }
  return order.map((section) => ({ section, fields: map.get(section)! }));
}

export function findField(
  fields: FieldDescriptor[],
  key: string
): FieldDescriptor | undefined {
  return fields.find((f) => f.key === key);
}
