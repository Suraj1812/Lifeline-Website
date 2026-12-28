/**
 * Operator registry + comparison logic for the Groups condition engine.
 *
 * Operators are grouped by the engine field type (see fieldRegistry). `applyOperator`
 * evaluates a single condition against a resolved field value. All evaluation is
 * client-side over the already-decrypted, in-memory lead set.
 */

import type { EngineFieldType } from "./fieldRegistry";

export type OperatorArity = "none" | "one" | "two" | "list";

export interface OperatorDef {
  id: string;
  label: string;
  arity: OperatorArity; // none = no value input; two = range; list = multi-value
}

const TEXT_OPS: OperatorDef[] = [
  { id: "eq", label: "is", arity: "one" },
  { id: "neq", label: "is not", arity: "one" },
  { id: "contains", label: "contains", arity: "one" },
  { id: "notContains", label: "does not contain", arity: "one" },
  { id: "startsWith", label: "starts with", arity: "one" },
  { id: "endsWith", label: "ends with", arity: "one" },
  { id: "isEmpty", label: "is empty", arity: "none" },
  { id: "isNotEmpty", label: "is not empty", arity: "none" },
];

const NUMBER_OPS: OperatorDef[] = [
  { id: "eq", label: "equal to", arity: "one" },
  { id: "neq", label: "not equal to", arity: "one" },
  { id: "gt", label: "greater than", arity: "one" },
  { id: "gte", label: "greater than or equal", arity: "one" },
  { id: "lt", label: "less than", arity: "one" },
  { id: "lte", label: "less than or equal", arity: "one" },
  { id: "between", label: "between", arity: "two" },
  { id: "isEmpty", label: "is empty", arity: "none" },
];

const DATE_OPS: OperatorDef[] = [
  { id: "before", label: "before", arity: "one" },
  { id: "after", label: "after", arity: "one" },
  { id: "between", label: "between", arity: "two" },
  { id: "inLastNDays", label: "in the last N days", arity: "one" },
  { id: "isEmpty", label: "is empty", arity: "none" },
  { id: "isNotEmpty", label: "is not empty", arity: "none" },
];

const SELECT_OPS: OperatorDef[] = [
  { id: "eq", label: "is", arity: "one" },
  { id: "neq", label: "is not", arity: "one" },
  { id: "isAnyOf", label: "is any of", arity: "list" },
  { id: "isNoneOf", label: "is none of", arity: "list" },
  { id: "isEmpty", label: "is empty", arity: "none" },
];

const MULTI_OPS: OperatorDef[] = [
  { id: "contains", label: "contains", arity: "one" },
  { id: "notContains", label: "does not contain", arity: "one" },
  { id: "containsAny", label: "contains any of", arity: "list" },
  { id: "containsAll", label: "contains all of", arity: "list" },
  { id: "isEmpty", label: "is empty", arity: "none" },
  { id: "isNotEmpty", label: "is not empty", arity: "none" },
];

const BOOLEAN_OPS: OperatorDef[] = [
  { id: "isTrue", label: "is yes", arity: "none" },
  { id: "isFalse", label: "is no", arity: "none" },
];

export const OPERATORS_BY_TYPE: Record<EngineFieldType, OperatorDef[]> = {
  text: TEXT_OPS,
  number: NUMBER_OPS,
  date: DATE_OPS,
  select: SELECT_OPS,
  multiselect: MULTI_OPS,
  tags: MULTI_OPS,
  boolean: BOOLEAN_OPS,
};

export function operatorsForType(type: EngineFieldType): OperatorDef[] {
  return OPERATORS_BY_TYPE[type] ?? TEXT_OPS;
}

export function operatorDef(
  type: EngineFieldType,
  id: string
): OperatorDef | undefined {
  return operatorsForType(type).find((o) => o.id === id);
}

// ---- comparison helpers ----

function str(v: unknown): string {
  return v == null ? "" : String(v).toLowerCase().trim();
}

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isNaN(n) ? null : n;
}

function time(v: unknown): number | null {
  if (v == null || v === "") return null;
  const t = new Date(v as string).getTime();
  return Number.isNaN(t) ? null : t;
}

function asArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => str(x));
  return [];
}

function valList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => str(x)).filter(Boolean);
  return str(v) ? [str(v)] : [];
}

/**
 * Evaluate one operator. `fieldValue` is the resolved value from the lead;
 * `value` is the condition's stored value (shape depends on operator arity).
 */
export function applyOperator(
  type: EngineFieldType,
  fieldValue: unknown,
  operator: string,
  value: unknown
): boolean {
  switch (operator) {
    // shared emptiness
    case "isEmpty": {
      if (type === "tags" || type === "multiselect") return asArray(fieldValue).length === 0;
      return str(fieldValue) === "";
    }
    case "isNotEmpty": {
      if (type === "tags" || type === "multiselect") return asArray(fieldValue).length > 0;
      return str(fieldValue) !== "";
    }
    // boolean
    case "isTrue":
      return fieldValue === true;
    case "isFalse":
      return fieldValue !== true;
  }

  if (type === "number") {
    const a = num(fieldValue);
    switch (operator) {
      case "eq": return a !== null && a === num(value);
      case "neq": return a === null || a !== num(value);
      case "gt": return a !== null && num(value) !== null && a > (num(value) as number);
      case "gte": return a !== null && num(value) !== null && a >= (num(value) as number);
      case "lt": return a !== null && num(value) !== null && a < (num(value) as number);
      case "lte": return a !== null && num(value) !== null && a <= (num(value) as number);
      case "between": {
        const [lo, hi] = Array.isArray(value) ? value : [];
        const l = num(lo); const h = num(hi);
        return a !== null && l !== null && h !== null && a >= l && a <= h;
      }
      default: return false;
    }
  }

  if (type === "date") {
    const a = time(fieldValue);
    switch (operator) {
      case "before": return a !== null && time(value) !== null && a < (time(value) as number);
      case "after": return a !== null && time(value) !== null && a > (time(value) as number);
      case "between": {
        const [lo, hi] = Array.isArray(value) ? value : [];
        const l = time(lo); const h = time(hi);
        return a !== null && l !== null && h !== null && a >= l && a <= h;
      }
      case "inLastNDays": {
        const days = num(value);
        if (a === null || days === null) return false;
        const cutoff = Date.now() - days * 86_400_000;
        return a >= cutoff;
      }
      default: return false;
    }
  }

  if (type === "tags" || type === "multiselect") {
    const arr = asArray(fieldValue);
    switch (operator) {
      case "contains": return arr.includes(str(value));
      case "notContains": return !arr.includes(str(value));
      case "containsAny": return valList(value).some((v) => arr.includes(v));
      case "containsAll": return valList(value).every((v) => arr.includes(v));
      default: return false;
    }
  }

  if (type === "select") {
    const a = str(fieldValue);
    switch (operator) {
      case "eq": return a === str(value);
      case "neq": return a !== str(value);
      case "isAnyOf": return valList(value).includes(a);
      case "isNoneOf": return !valList(value).includes(a);
      default: return false;
    }
  }

  // text
  const a = str(fieldValue);
  const b = str(value);
  switch (operator) {
    case "eq": return a === b;
    case "neq": return a !== b;
    case "contains": return a.includes(b);
    case "notContains": return !a.includes(b);
    case "startsWith": return a.startsWith(b);
    case "endsWith": return a.endsWith(b);
    default: return false;
  }
}
