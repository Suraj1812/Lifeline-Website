import {
  LEAD_SOURCES,
  LEAD_TEMPERATURES,
  PROGRAM_STAGES,
  ECOMMERCE_STAGES,
} from "@/types/lead";

export interface DetailSectionField {
  key: string;
  label: string;
  type?: "text" | "number" | "date" | "boolean" | "longtext" | "select";
  options?: { value: string; label: string }[];
  readOnly?: boolean;
}

export interface DetailSection {
  title: string;
  columns?: 1 | 2 | 3;
  fields: DetailSectionField[];
}

// Build {value,label} option arrays from the {id,label} metadata in types/lead.
const sourceOptions: { value: string; label: string }[] = LEAD_SOURCES.map((s) => ({
  value: s.id,
  label: s.label,
}));

const temperatureOptions: { value: string; label: string }[] = LEAD_TEMPERATURES.map((t) => ({
  value: t.id,
  label: t.label,
}));

// Stage options merge both pipelines, deduped by id (first occurrence wins).
const stageOptions: { value: string; label: string }[] = (() => {
  const seen = new Set<string>();
  const merged: { value: string; label: string }[] = [];
  for (const stage of [...PROGRAM_STAGES, ...ECOMMERCE_STAGES]) {
    if (seen.has(stage.id)) continue;
    seen.add(stage.id);
    merged.push({ value: stage.id, label: stage.label });
  }
  return merged;
})();

const pipelineOptions: { value: string; label: string }[] = [
  { value: "program", label: "Program" },
  { value: "ecommerce", label: "E-commerce" },
];

export const DEFAULT_DETAIL_SECTIONS: DetailSection[] = [
  {
    title: "Contact Information",
    columns: 3,
    fields: [
      { key: "firstName", label: "First Name", type: "text" },
      { key: "lastName", label: "Last Name", type: "text" },
      { key: "email", label: "Email", type: "text" },
      { key: "phone", label: "Phone / SMS Number", type: "text" },
      { key: "whatsappOptIn", label: "WhatsApp Opt-In", type: "boolean" },
    ],
  },
  {
    title: "Pipeline & Status",
    columns: 3,
    fields: [
      { key: "pipeline", label: "Pipeline", type: "select", options: pipelineOptions },
      { key: "stage", label: "Stage", type: "select", options: stageOptions },
      { key: "temperature", label: "Temperature", type: "select", options: temperatureOptions },
      { key: "score", label: "Score", type: "number", readOnly: true },
    ],
  },
  {
    title: "Source & Attribution",
    columns: 3,
    fields: [
      { key: "source", label: "Source", type: "select", options: sourceOptions },
      {
        key: "originalSource",
        label: "First Source",
        type: "select",
        options: sourceOptions,
        readOnly: true,
      },
      { key: "utmSource", label: "UTM Source", type: "text" },
      { key: "utmMedium", label: "UTM Medium", type: "text" },
      { key: "utmCampaign", label: "UTM Campaign", type: "text" },
      { key: "campaignSource", label: "Campaign Source", type: "text" },
      { key: "landingPageSlug", label: "Landing Page", type: "text" },
      { key: "programInterest", label: "Program Interest", type: "text" },
      { key: "healthCondition", label: "Health Condition", type: "text" },
    ],
  },
  {
    title: "Assignment",
    columns: 2,
    fields: [
      { key: "assignedTo", label: "Assigned To (ID)", type: "text" },
      { key: "assignedToName", label: "Assigned To (Name)", type: "text" },
    ],
  },
  {
    title: "Engagement",
    columns: 3,
    fields: [
      { key: "lastContactedAt", label: "Last Activity", type: "date" },
      { key: "nextFollowUpAt", label: "Next Follow-Up", type: "date" },
      { key: "followUpCount", label: "Follow-Up Count", type: "number", readOnly: true },
    ],
  },
];

export default DEFAULT_DETAIL_SECTIONS;
