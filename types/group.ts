/**
 * Ontraport-style "Groups" — dynamic, rule-based, auto-updating saved searches.
 *
 * A Group is a named condition tree. Membership is computed live by evaluating
 * the tree against the loaded contact set (see services/groups/evaluate.ts), so a
 * contact enters/leaves a group automatically as its data changes. Groups replace
 * the legacy preset pills + saved filters.
 */

export type ConditionLogic = "AND" | "OR";

/** A single field condition: field <operator> value, optionally negated. */
export interface ConditionLeaf {
  kind: "leaf";
  fieldKey: string; // 'email' | 'stage' | 'tags' | 'customFields.company'
  operator: string; // from services/groups/operators.ts
  value: unknown; // string | number | string[] | [a,b] | null — depends on field/operator
  negate?: boolean; // "is NOT" — independent of operator
}

/** A boolean group of conditions (supports nesting). */
export interface ConditionGroupNode {
  kind: "group";
  logic: ConditionLogic; // ALL = AND, ANY = OR
  children: ConditionNode[];
}

export type ConditionNode = ConditionLeaf | ConditionGroupNode;

export interface GroupPermissions {
  visibility: "private" | "shared"; // "Only I can view and edit" (default) vs shared
  ownerId: string;
  editableBy?: string[]; // user ids when shared + editable
}

export interface Group {
  id: string;
  name: string;
  permissions: GroupPermissions;
  root: ConditionGroupNode; // top-level "added if ALL the following are met"
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type CreateGroupData = Omit<Group, "id" | "createdAt" | "updatedAt">;

/** Per-user favorite (heart) on a group. */
export interface GroupFavorite {
  id: string;
  userId: string;
  groupId: string;
  createdAt: string;
}

/** The implicit, unsaveable "All" group id (no conditions → everyone). */
export const ALL_GROUP_ID = "__all__";

/** Build an empty AND group root for a brand-new group. */
export function emptyGroupRoot(): ConditionGroupNode {
  return { kind: "group", logic: "AND", children: [] };
}
