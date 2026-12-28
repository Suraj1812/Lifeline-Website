/**
 * Fields of the business event that started a run (`trigger.*`), offered in the trigger filter
 * and if/then pickers only for the trigger types that carry them. The server tests them against
 * the signed event payload; `trigger.invoiceStatus` it reads live from the invoice at that step.
 * Added after the contact fields, so a new condition still starts on the first contact field.
 */
import type { FieldDescriptor } from "@/services/groups/fieldRegistry";
import type { AutomationNode } from "@/types/automationGraph";

const SECTION = "This invoice or payment";

const INVOICE_STATUS: FieldDescriptor = {
  key: "trigger.invoiceStatus",
  label: "This invoice's status (checked live)",
  type: "select",
  section: SECTION,
  options: [
    { value: "open", label: "Unpaid" },
    { value: "processing", label: "Bank transfer clearing" },
    { value: "paid", label: "Paid" },
    { value: "void", label: "Void" },
  ],
};

const PAYMENT_METHOD: FieldDescriptor = {
  key: "trigger.method",
  label: "Payment method",
  type: "select",
  section: SECTION,
  options: [
    { value: "card", label: "Card" },
    { value: "bank", label: "Bank transfer" },
    { value: "other", label: "Other" },
  ],
};

// The payload holds "yes" / "no" (a string, not a boolean).
const PAID_TWICE: FieldDescriptor = {
  key: "trigger.duplicate",
  label: "Paid twice",
  type: "select",
  section: SECTION,
  options: [
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
  ],
};

const PAYMENT_TRIGGERS: ReadonlySet<string> = new Set(["payment-received", "payment-started", "payment-failed"]);
const INVOICE_TRIGGERS: ReadonlySet<string> = new Set(["invoice-sent", "invoice-opened"]);

/** The trigger types of every start node in the automation. */
export function triggerTypesOf(nodes: AutomationNode[]): string[] {
  return nodes.filter((n) => n.type === "trigger").map((n) => String(n.config?.triggerType ?? ""));
}

/** `fields` plus the event fields any of these trigger types carry; `fields` itself when none do. */
export function withTriggerFields(fields: FieldDescriptor[], triggerTypes: string[]): FieldDescriptor[] {
  const hasPayment = triggerTypes.some((t) => PAYMENT_TRIGGERS.has(t));
  const hasInvoice = hasPayment || triggerTypes.some((t) => INVOICE_TRIGGERS.has(t));
  if (!hasInvoice) return fields;
  return hasPayment ? [...fields, INVOICE_STATUS, PAYMENT_METHOD, PAID_TWICE] : [...fields, INVOICE_STATUS];
}
