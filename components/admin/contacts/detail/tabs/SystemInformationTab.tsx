import CollapsibleSection from "@/components/admin/contacts/detail/CollapsibleSection";
import FieldRenderer from "@/components/admin/contacts/detail/FieldRenderer";
import type { Lead } from "@/types/lead";

interface Props {
  lead: Lead;
}

type FieldType = "text" | "number" | "date" | "boolean" | "longtext" | "select";

const FIELDS: { key: string; label: string; type: FieldType }[] = [
  { key: "id", label: "Contact ID", type: "text" },
  { key: "createdAt", label: "Date Added", type: "date" },
  { key: "updatedAt", label: "Date Modified", type: "date" },
  { key: "createdBy", label: "Created By", type: "text" },
  { key: "source", label: "Source", type: "text" },
  { key: "originalSource", label: "First Source", type: "text" },
  { key: "dialpadContactId", label: "Dialpad Contact ID", type: "text" },
  { key: "convertedAt", label: "Converted At", type: "date" },
  { key: "enrollmentId", label: "Enrollment ID", type: "text" },
  { key: "orderId", label: "Order ID", type: "text" },
  { key: "revenue", label: "Revenue", type: "number" },
  { key: "marketingEmailStatus", label: "Marketing Email Status", type: "text" },
  { key: "deliveryEmailStatus", label: "Delivery Email Status", type: "text" },
];

/** Read-only "System Information" tab for the contact Detail view. */
export default function SystemInformationTab({ lead }: Props) {
  return (
    <CollapsibleSection title="System Information" columns={2}>
      {FIELDS.map((field) => (
        <FieldRenderer
          key={field.key}
          label={field.label}
          value={(lead as any)[field.key]}
          type={field.type}
          editing={false}
        />
      ))}
    </CollapsibleSection>
  );
}
