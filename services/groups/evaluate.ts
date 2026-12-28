/**
 * Group condition evaluation — pure functions over the in-memory lead set.
 *
 * Membership is computed live: a contact is in a group iff its data satisfies the
 * group's condition tree right now. No Firestore, no decryption here (leads are
 * already decrypted by firestoreLeads.docToLead).
 */

import type { Lead } from "@/types/lead";
import type {
  ConditionNode,
  ConditionLeaf,
  ConditionGroupNode,
  Group,
} from "@/types/group";
import type { FieldDescriptor } from "./fieldRegistry";
import { applyOperator } from "./operators";

/** Resolve a field key (supports `customFields.<key>` dot paths) to a value. */
export function resolveField(lead: Lead, fieldKey: string): unknown {
  if (fieldKey.startsWith("customFields.")) {
    const key = fieldKey.slice("customFields.".length);
    return lead.customFields ? lead.customFields[key] : undefined;
  }
  // The CRM-facing "Source" reflects the LATEST activity (lastSource) for the contacts
  // list, sort, and Group filters. The raw lead.source / originalSource stay first-touch
  // and are read DIRECTLY (not via resolveField) by attribution/analytics — so those are
  // unaffected. "First Source" (originalSource) remains available for the original touch.
  if (fieldKey === "source") {
    const l = lead as unknown as Record<string, unknown>;
    return l.lastSource || l.source;
  }
  return (lead as unknown as Record<string, unknown>)[fieldKey];
}

function evaluateLeaf(
  lead: Lead,
  leaf: ConditionLeaf,
  fieldsByKey: Map<string, FieldDescriptor>
): boolean {
  const field = fieldsByKey.get(leaf.fieldKey);
  // Unknown field (e.g. a custom field deleted after the group was saved):
  // treat as non-matching rather than throwing.
  if (!field) return false;
  const fieldValue = resolveField(lead, leaf.fieldKey);
  const result = applyOperator(field.type, fieldValue, leaf.operator, leaf.value);
  return leaf.negate ? !result : result;
}

function evaluateNode(
  lead: Lead,
  node: ConditionNode,
  fieldsByKey: Map<string, FieldDescriptor>
): boolean {
  if (node.kind === "leaf") return evaluateLeaf(lead, node, fieldsByKey);
  return evaluateGroupNode(lead, node, fieldsByKey);
}

function evaluateGroupNode(
  lead: Lead,
  node: ConditionGroupNode,
  fieldsByKey: Map<string, FieldDescriptor>
): boolean {
  // An empty group matches everyone (the implicit "All").
  if (node.children.length === 0) return true;
  if (node.logic === "OR") {
    return node.children.some((c) => evaluateNode(lead, c, fieldsByKey));
  }
  return node.children.every((c) => evaluateNode(lead, c, fieldsByKey));
}

function indexFields(fields: FieldDescriptor[]): Map<string, FieldDescriptor> {
  const m = new Map<string, FieldDescriptor>();
  for (const f of fields) m.set(f.key, f);
  return m;
}

/** Evaluate a whole group against a single lead. */
export function evaluateGroup(
  lead: Lead,
  group: Group,
  fields: FieldDescriptor[]
): boolean {
  return evaluateGroupNode(lead, group.root, indexFields(fields));
}

/** Filter a lead set to a group's members. Null group => all leads. */
export function filterByGroup(
  leads: Lead[],
  group: Group | null,
  fields: FieldDescriptor[]
): Lead[] {
  if (!group || group.root.children.length === 0) return leads;
  const fieldsByKey = indexFields(fields);
  return leads.filter((lead) => evaluateGroupNode(lead, group.root, fieldsByKey));
}

/** Count members without materializing the filtered array. */
export function countGroupMembers(
  leads: Lead[],
  group: Group | null,
  fields: FieldDescriptor[]
): number {
  if (!group || group.root.children.length === 0) return leads.length;
  const fieldsByKey = indexFields(fields);
  let n = 0;
  for (const lead of leads) {
    if (evaluateGroupNode(lead, group.root, fieldsByKey)) n++;
  }
  return n;
}
