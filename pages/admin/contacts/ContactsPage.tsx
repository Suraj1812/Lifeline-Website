import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { isNewCrmEnabled } from "@/services/featureFlags";
import { ensureContactSchema } from "@/services/contacts/contactSchemaCache";
import { ContactsDataProvider } from "@/contexts/ContactsDataContext";
import ContactsShell from "@/components/admin/contacts/chrome/ContactsShell";
import ContactsListTable from "@/components/admin/contacts/ContactsListTable";

/**
 * Entry point for the new Ontraport-style CRM. Gated by the `new_crm` feature
 * flag; when off, falls back to the legacy CRM so no link ever dead-ends.
 */
export default function ContactsPage() {
  // Warm the shared contact-schema cache (layout + custom fields) so opening any
  // contact is instant instead of re-reading ~200 field docs each time.
  useEffect(() => { void ensureContactSchema().catch(() => {}); }, []);

  if (!isNewCrmEnabled()) {
    return <Navigate to="/admin/crm/leads" replace />;
  }

  return (
    <ContactsDataProvider>
      <ContactsShell>
        <ContactsListTable />
      </ContactsShell>
    </ContactsDataProvider>
  );
}
