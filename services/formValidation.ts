/**
 * Form Validation Service
 * Client-side field validation and conditional logic evaluation
 */
import type { FormField, FormLogicRule, FieldVisibilityCondition } from "../types/form";
import { isDisplayField } from "../types/form";
import { validatePhoneNumber } from "./phoneValidation";

// Validation error for a single field
export interface FieldError {
  fieldKey: string;
  message: string;
}

// Validate a single field value
export function validateField(field: FormField, value: any): string | null {
  // Display fields don't need validation
  if (isDisplayField(field.type)) return null;

  // Required check
  if (field.required) {
    if (value === undefined || value === null || value === '') return `${field.label} is required`;
    if (Array.isArray(value) && value.length === 0) return `${field.label} is required`;
  }

  // Skip further validation if empty and not required
  if (value === undefined || value === null || value === '') return null;

  const v = field.validation;

  switch (field.type) {
    case 'text':
    case 'textarea': {
      const str = String(value);
      if (v?.minLength && str.length < v.minLength) {
        return `${field.label} must be at least ${v.minLength} characters`;
      }
      if (v?.maxLength && str.length > v.maxLength) {
        return `${field.label} must be at most ${v.maxLength} characters`;
      }
      if (v?.pattern) {
        const regex = new RegExp(v.pattern);
        if (!regex.test(str)) {
          return v.patternMessage || `${field.label} format is invalid`;
        }
      }
      break;
    }

    case 'email': {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(String(value))) {
        return 'Please enter a valid email address';
      }
      break;
    }

    case 'number': {
      const num = Number(value);
      if (isNaN(num)) return `${field.label} must be a number`;
      if (v?.min !== undefined && num < v.min) return `${field.label} must be at least ${v.min}`;
      if (v?.max !== undefined && num > v.max) return `${field.label} must be at most ${v.max}`;
      break;
    }

    case 'phone': {
      const phoneStr = String(value);
      const phoneMatch = phoneStr.match(/^(\+\d{1,3})\s*(.*)$/);
      if (phoneMatch) {
        const result = validatePhoneNumber(phoneMatch[2], phoneMatch[1]);
        if (!result.isValid && result.error) {
          return result.error;
        }
      } else {
        // No country code prefix - validate as raw number with default rules
        const result = validatePhoneNumber(phoneStr, '+1');
        if (!result.isValid && result.error) {
          return result.error;
        }
      }
      break;
    }

    case 'date': {
      if (v?.minDate && value < v.minDate) return `Date must be on or after ${v.minDate}`;
      if (v?.maxDate && value > v.maxDate) return `Date must be on or before ${v.maxDate}`;
      break;
    }

    case 'multiselect': {
      const arr = Array.isArray(value) ? value : [];
      if (v?.minSelections && arr.length < v.minSelections) {
        return `Select at least ${v.minSelections} options`;
      }
      if (v?.maxSelections && arr.length > v.maxSelections) {
        return `Select at most ${v.maxSelections} options`;
      }
      break;
    }

    case 'file': {
      // File validation handled during upload; this checks the stored references
      if (Array.isArray(value)) {
        if (v?.maxFiles && value.length > v.maxFiles) {
          return `Maximum ${v.maxFiles} file(s) allowed`;
        }
      }
      break;
    }

    case 'rating': {
      const rating = Number(value);
      if (rating < 1) return `Please provide a rating`;
      break;
    }

    case 'signature': {
      if (field.required && (!value || value.length < 100)) {
        return 'Please provide your signature';
      }
      break;
    }
  }

  return null;
}

// Validate all fields in a form
export function validateFormFields(
  fields: FormField[],
  values: Record<string, any>,
  visibleFields: Set<string>
): FieldError[] {
  const errors: FieldError[] = [];

  for (const field of fields) {
    // Skip validation for hidden fields
    if (!visibleFields.has(field.key)) continue;
    // Skip display fields
    if (isDisplayField(field.type)) continue;

    const error = validateField(field, values[field.key]);
    if (error) {
      errors.push({ fieldKey: field.key, message: error });
    }
  }

  return errors;
}

// Evaluate a single visibility condition
export function evaluateCondition(
  condition: FieldVisibilityCondition | FormLogicRule['condition'],
  values: Record<string, any>
): boolean {
  const fieldValue = values[condition.fieldKey];

  switch (condition.operator) {
    case 'equals':
      return fieldValue == condition.value;
    case 'not-equals':
      return fieldValue != condition.value;
    case 'contains':
      if (typeof fieldValue === 'string') {
        return fieldValue.toLowerCase().includes(String(condition.value).toLowerCase());
      }
      if (Array.isArray(fieldValue)) {
        return fieldValue.includes(condition.value);
      }
      return false;
    case 'not-empty':
      return fieldValue !== undefined && fieldValue !== null && fieldValue !== '' &&
        !(Array.isArray(fieldValue) && fieldValue.length === 0);
    case 'empty':
      return fieldValue === undefined || fieldValue === null || fieldValue === '' ||
        (Array.isArray(fieldValue) && fieldValue.length === 0);
    case 'greater-than':
      return Number(fieldValue) > Number(condition.value);
    case 'less-than':
      return Number(fieldValue) < Number(condition.value);
    default:
      return true;
  }
}

// Compute which fields are visible based on logic rules and inline visibility conditions
export function computeVisibleFields(
  fields: FormField[],
  logic: FormLogicRule[],
  values: Record<string, any>
): Set<string> {
  // Start with all fields visible
  const visible = new Set<string>(fields.map(f => f.key));
  const requiredOverrides = new Map<string, boolean>();

  // Apply inline visibility conditions
  for (const field of fields) {
    if (field.visibilityCondition) {
      const conditionMet = evaluateCondition(field.visibilityCondition, values);
      if (!conditionMet) {
        visible.delete(field.key);
      }
    }
  }

  // Apply logic rules
  for (const rule of logic) {
    const conditionMet = evaluateCondition(rule.condition, values);

    for (const action of rule.actions) {
      switch (action.type) {
        case 'show':
          if (conditionMet) visible.add(action.targetFieldKey);
          else visible.delete(action.targetFieldKey);
          break;
        case 'hide':
          if (conditionMet) visible.delete(action.targetFieldKey);
          break;
        case 'require':
          if (conditionMet) requiredOverrides.set(action.targetFieldKey, true);
          break;
        case 'unrequire':
          if (conditionMet) requiredOverrides.set(action.targetFieldKey, false);
          break;
      }
    }
  }

  return visible;
}

// Get required overrides from logic rules
export function computeRequiredOverrides(
  logic: FormLogicRule[],
  values: Record<string, any>
): Map<string, boolean> {
  const overrides = new Map<string, boolean>();

  for (const rule of logic) {
    const conditionMet = evaluateCondition(rule.condition, values);
    for (const action of rule.actions) {
      if (action.type === 'require' && conditionMet) {
        overrides.set(action.targetFieldKey, true);
      }
      if (action.type === 'unrequire' && conditionMet) {
        overrides.set(action.targetFieldKey, false);
      }
    }
  }

  return overrides;
}
