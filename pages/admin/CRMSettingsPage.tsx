/**
 * CRM Settings Page
 * One unified Ontraport-style Field Editor: create/edit/delete custom fields,
 * arrange them into sections, and manage the contact-detail layout — all in one place.
 */
import { Link } from "react-router-dom";
import { ArrowLeft, Settings } from "lucide-react";
import ContactLayoutEditor from "../../components/admin/crm/settings/ContactLayoutEditor";

export default function CRMSettingsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          to="/admin/crm"
          className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Settings className="w-6 h-6 text-gray-500" />
            Field Editor
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Create fields, arrange them into sections, and shape the contact page
          </p>
        </div>
      </div>

      {/* Field Editor (custom fields + sections + layout, all in one) */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
        <ContactLayoutEditor />
      </div>
    </div>
  );
}
