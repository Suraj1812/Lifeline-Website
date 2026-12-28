/**
 * Pure helpers for building & cleaning Group condition trees.
 *
 * Kept dependency-light so both the builder UI and any future callers can use
 * them. IMPORTANT: never set a field to `undefined` on a node — this project
 * initializes Firestore without `ignoreUndefinedProperties`, so an `undefined`
 * value throws on write. `negate` is therefore left ABSENT (not `undefined`)
 * until the user toggles it.
 */

import type {
  ConditionGroupNode,
  ConditionLeaf,
  ConditionNode,
} from "@/types/group";
import type { FieldDescriptor } from "./fieldRegistry";
import { operatorsForType } from "./operators";

/** A blank leaf seeded with the first field + its first operator. */
export function newLeaf(fields: FieldDescriptor[]): ConditionLeaf {
  const f = fields[0];
  return {
    kind: "leaf",
    fieldKey: f?.key ?? "email",
    operator: f ? operatorsForType(f.type)[0]?.id ?? "eq" : "eq",
    value: null,
  };
}

/** A new sub-group: defaults to OR ("any"), seeded with one starter condition. */
export function newSubGroup(fields: FieldDescriptor[]): ConditionGroupNode {
  return { kind: "group", logic: "OR", children: [newLeaf(fields)] };
}

/**
 * Recursively drop any child GROUP whose children are empty (defensive Save-time
 * cleanup). The root itself is preserved even if it ends up empty — an empty root
 * is the legitimate "All" group (matches everyone).
 */
export function pruneEmptyGroups(node: ConditionGroupNode): ConditionGroupNode {
  const children = node.children.reduce<ConditionNode[]>((acc, child) => {
    if (child.kind === "group") {
      const pruned = pruneEmptyGroups(child);
      if (pruned.children.length === 0) return acc; // drop empty sub-group
      acc.push(pruned);
    } else {
      acc.push(child);
    }
    return acc;
  }, []);
  return { ...node, children };
}
