/**
 * Catalog of core (Lead top-level) fields exposed in the configurable detail
 * layout. Custom fields come from firestoreCustomFieldsApi; these are the built-in
 * Lead columns. `readOnly` fields are never inline-editable via the generic
 * firestoreLeadsApi.update() — they're system-managed or governed by business logic
 * (stage → changeStage guard + activity log; email statuses → suppression/consent
 * model; score/temperature → recomputed).
 */
import {
  LEAD_SOURCES,
  LEAD_TEMPERATURES,
  PROGRAM_STAGES,
  ECOMMERCE_STAGES,
} from "@/types/lead";
import type { FieldRenderType } from "@/types/contactLayout";

export interface CoreFieldDef {
  key: string;
  label: string;
  type: FieldRenderType;
  options?: { value: string; label: string }[];
  readOnly?: boolean;
}

const SOURCE_OPTS = LEAD_SOURCES.map((s) => ({ value: s.id, label: s.label }));
const TEMP_OPTS = LEAD_TEMPERATURES.map((t) => ({ value: t.id, label: t.label }));
const STAGE_OPTS = (() => {
  const seen = new Set<string>();
  const out: { value: string; label: string }[] = [];
  for (const s of [...PROGRAM_STAGES, ...ECOMMERCE_STAGES]) {
    if (seen.has(s.id)) continue;
    seen.add(s.id);
    out.push({ value: s.id, label: s.label });
  }
  return out;
})();

export const CORE_FIELDS: CoreFieldDef[] = [
  // Contact
  { key: "firstName", label: "First Name", type: "text" },
  { key: "lastName", label: "Last Name", type: "text" },
  { key: "email", label: "Email", type: "text" },
  { key: "phone", label: "Phone / SMS Number", type: "text" },
  { key: "whatsappOptIn", label: "WhatsApp Opt-In", type: "boolean" },
  { key: "programInterest", label: "Program Interest", type: "text" },
  { key: "healthCondition", label: "Health Condition", type: "text" },
  // Pipeline & scoring (read-only inline — managed by business logic)
  { key: "pipeline", label: "Pipeline", type: "select", readOnly: true, options: [{ value: "program", label: "Program" }, { value: "ecommerce", label: "E-commerce" }] },
  { key: "stage", label: "Stage", type: "select", readOnly: true, options: STAGE_OPTS },
  { key: "temperature", label: "Temperature", type: "select", readOnly: true, options: TEMP_OPTS },
  { key: "score", label: "Score", type: "number", readOnly: true },
  // Source & attribution
  { key: "source", label: "Source", type: "select", options: SOURCE_OPTS },
  { key: "originalSource", label: "First Source", type: "select", readOnly: true, options: SOURCE_OPTS },
  { key: "utmSource", label: "UTM Source", type: "text" },
  { key: "utmMedium", label: "UTM Medium", type: "text" },
  { key: "utmCampaign", label: "UTM Campaign", type: "text" },
  { key: "utmTerm", label: "UTM Term", type: "text" },
  { key: "utmContent", label: "UTM Content", type: "text" },
  { key: "campaignSource", label: "Campaign Source", type: "text" },
  { key: "landingPageSlug", label: "Landing Page", type: "text" },
  // Assignment
  { key: "assignedTo", label: "Owner (ID)", type: "text" },
  { key: "assignedToName", label: "Owner", type: "text" },
  // Engagement
  { key: "lastContactedAt", label: "Last Activity", type: "date", readOnly: true },
  { key: "nextFollowUpAt", label: "Next Follow-Up", type: "date" },
  { key: "followUpCount", label: "Follow-Up Count", type: "number", readOnly: true },
  // Email (read-only — owned by suppression/consent model)
  { key: "marketingEmailStatus", label: "Bulk Email Status", type: "text", readOnly: true },
  { key: "deliveryEmailStatus", label: "Delivery Email Status", type: "text", readOnly: true },
  // Conversion
  { key: "revenue", label: "Revenue", type: "number" },
  { key: "convertedAt", label: "Converted At", type: "date", readOnly: true },
  // System (read-only)
  { key: "id", label: "Contact ID", type: "text", readOnly: true },
  { key: "createdAt", label: "Date Added", type: "date", readOnly: true },
  { key: "updatedAt", label: "Date Modified", type: "date", readOnly: true },
  { key: "createdBy", label: "Created By", type: "text", readOnly: true },
  { key: "dialpadContactId", label: "Dialpad Contact ID", type: "text", readOnly: true },
  { key: "enrollmentId", label: "Enrollment ID", type: "text", readOnly: true },
  { key: "orderId", label: "Order ID", type: "text", readOnly: true },
];

export const CORE_FIELDS_BY_KEY: Record<string, CoreFieldDef> = Object.fromEntries(
  CORE_FIELDS.map((f) => [f.key, f])
);
