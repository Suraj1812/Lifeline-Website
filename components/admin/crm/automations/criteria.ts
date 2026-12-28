/**
 * Pure helpers for automation condition trees (trigger filters + if/then criteria).
 *
 * Rule: the builder never rewrites a condition the user did not touch. Helpers here only
 * read, or rebuild the tree around the untouched nodes (same object references), so saving
 * without edits stores exactly what was loaded.
 */
import type { ConditionGroupNode, ConditionLeaf, ConditionNode } from "@/types/group";
import type { FieldDescriptor } from "@/services/groups/fieldRegistry";
import { OPERATORS_BY_TYPE, operatorDef } from "@/services/groups/operators";

/** The leaf key form triggers filter on (same shape the live form flows use). */
export const FORM_FIELD_KEY = "formId";

/** Narrow stored criteria to a condition group; anything else is treated as "not editable". */
export function asGroup(v: unknown): ConditionGroupNode | null {
  if (!v || typeof v !== "object") return null;
  const g = v as { kind?: unknown; logic?: unknown; children?: unknown };
  if (g.kind !== "group" || (g.logic !== "AND" && g.logic !== "OR") || !Array.isArray(g.children)) return null;
  return v as ConditionGroupNode;
}

/**
 * True when the normal row editor can show this leaf faithfully: the field is in the registry,
 * the operator belongs to that field type, and the value has the shape the operator expects.
 * Anything else is shown read-only, so it is never silently changed.
 */
export function isEditableLeaf(leaf: ConditionLeaf, fields: FieldDescriptor[]): boolean {
  const field = fields.find((f) => f.key === leaf.fieldKey);
  if (!field) return false;
  const op = operatorDef(field.type, leaf.operator);
  if (!op) return false;
  const v = leaf.value;
  if (op.arity === "list") return v == null || Array.isArray(v);
  if (op.arity === "two") return v == null || (Array.isArray(v) && v.length === 2);
  if (op.arity === "one") return v == null || typeof v === "string" || typeof v === "number";
  return true;
}

const FRIENDLY_KEYS: Record<string, string> = { formId: "Form" };

/** Plain-words parts of a leaf, for the read-only row. */
export function describeLeaf(leaf: ConditionLeaf, fields: FieldDescriptor[]): { field: string; operator: string; value: string } {
  const field = fields.find((f) => f.key === leaf.fieldKey);
  const fieldLabel = field?.label ?? FRIENDLY_KEYS[leaf.fieldKey] ?? (leaf.fieldKey || "(no field)");
  const typed = field ? operatorDef(field.type, leaf.operator)?.label : undefined;
  const anyType = Object.values(OPERATORS_BY_TYPE).flat().find((o) => o.id === leaf.operator)?.label;
  const opLabel = typed ?? anyType ?? leaf.operator;
  const v = leaf.value;
  const value =
    v == null ? "" :
    Array.isArray(v) ? v.map((x) => String(x)).join(", ") :
    typeof v === "object" ? JSON.stringify(v) :
    String(v);
  return { field: fieldLabel, operator: `${leaf.negate ? "NOT " : ""}${opLabel}`, value };
}

const isFormPickLeaf = (n: ConditionNode): n is ConditionLeaf =>
  n.kind === "leaf" && n.fieldKey === FORM_FIELD_KEY && n.operator === "eq" && !n.negate && typeof n.value === "string";

function containsFormLeaf(n: ConditionNode): boolean {
  return n.kind === "leaf" ? n.fieldKey === FORM_FIELD_KEY : n.children.some(containsFormLeaf);
}

export interface FormSplit {
  /** The top-level "formId is X" leaf the form picker owns (original object), or null. */
  formLeaf: ConditionLeaf | null;
  /** Where that leaf sat in the root's children (so it goes back to the same place). */
  index: number;
  /** Every other condition, as the editable tree (null when there are none). */
  rest: ConditionGroupNode | null;
  /** A formId condition exists but not as a simple top-level "is" under ALL (picker can't own it). */
  formElsewhere: boolean;
}

/** Separate the form picker's leaf from the other trigger conditions (read-only; no copies of untouched nodes). */
export function splitFormLeaf(criteria: ConditionGroupNode | null): FormSplit {
  if (!criteria) return { formLeaf: null, index: -1, rest: null, formElsewhere: false };
  const index = criteria.logic === "AND" ? criteria.children.findIndex(isFormPickLeaf) : -1;
  if (index < 0) return { formLeaf: null, index: -1, rest: criteria, formElsewhere: containsFormLeaf(criteria) };
  const remaining = criteria.children.filter((_, i) => i !== index);
  let rest: ConditionGroupNode | null = remaining.length ? { ...criteria, children: remaining } : null;
  // Stored as [form, ANY-group]: show the ANY group as the root so its all/any switch reads naturally.
  const only = remaining.length === 1 ? remaining[0] : null;
  if (only && only.kind === "group" && only.logic === "OR") rest = only;
  return { formLeaf: criteria.children[index] as ConditionLeaf, index, rest, formElsewhere: false };
}

/** Put the form leaf back with the other conditions. ALL root: same slot. ANY root: wrapped under ALL. */
export function joinFormLeaf(
  formLeaf: ConditionLeaf | null,
  index: number,
  rest: ConditionGroupNode | null
): ConditionGroupNode | null {
  if (!formLeaf) return rest;
  if (!rest) return { kind: "group", logic: "AND", children: [formLeaf] };
  if (rest.logic === "AND") {
    const children = [...rest.children];
    children.splice(Math.max(0, Math.min(index, children.length)), 0, formLeaf);
    return { ...rest, children };
  }
  return { kind: "group", logic: "AND", children: [formLeaf, rest] };
}

/** The exact leaf shape the 7 live form flows use. */
export const formLeafFor = (formId: string): ConditionLeaf => ({
  kind: "leaf",
  fieldKey: FORM_FIELD_KEY,
  operator: "eq",
  value: formId,
  negate: false,
});
