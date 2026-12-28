/**
 * Email Template Edit Page
 * Full-page editor for creating/editing templates
 * Handles new (:id = "new") and existing templates
 */
import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Mail, AlertCircle } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { firestoreEmailTemplatesApi } from "../../services/firestoreEmailTemplates";
import { EmailTemplateEditor, type EmailTemplateFormData } from "../../components/admin/email";
import type { EmailTemplate, CreateEmailTemplateData } from "../../types/emailTemplate";

export default function EmailTemplateEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();

  const isNew = !id || id === "new";

  const [template, setTemplate] = useState<EmailTemplate | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isNew && id) {
      setLoading(true);
      loadTemplate(id);
    }
  }, [id, isNew]);

  const loadTemplate = async (templateId: string) => {
    try {
      setError(null);
      const data = await firestoreEmailTemplatesApi.get(templateId);
      if (!data) {
        setError("Template not found");
        return;
      }
      setTemplate(data);
    } catch (err) {
      console.error("Error loading template:", err);
      setError("Failed to load template");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (formData: EmailTemplateFormData) => {
    if (!user?.uid) {
      setError("Please log in to save templates");
      return;
    }

    try {
      setSaving(true);
      setError(null);

      if (isNew) {
        // Create new template
        const createData: CreateEmailTemplateData = {
          name: formData.name,
          description: formData.description,
          subject: formData.subject,
          body: formData.body,
          htmlBody: formData.htmlBody,
          isHtml: formData.isHtml,
          category: formData.category,
          isActive: formData.isActive,
          createdBy: user.uid,
          createdByName: userProfile?.displayName || "Unknown",
        };

        const created = await firestoreEmailTemplatesApi.create(createData);
        navigate(`/admin/crm/email-templates/${created.id}`, { replace: true });
      } else if (template) {
        // Update existing template
        await firestoreEmailTemplatesApi.update(template.id, {
          name: formData.name,
          description: formData.description,
          subject: formData.subject,
          body: formData.body,
          htmlBody: formData.htmlBody,
          isHtml: formData.isHtml,
          category: formData.category,
          isActive: formData.isActive,
        });

        // Reload template to get updated data
        await loadTemplate(template.id);
      }
    } catch (err) {
      console.error("Error saving template:", err);
      setError("Failed to save template. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate("/admin/crm/email-templates");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  if (error && !template && !isNew) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          {error}
        </h2>
        <p className="text-gray-600 dark:text-gray-400 mb-4">
          The template you're looking for might have been deleted.
        </p>
        <Link
          to="/admin/crm/email-templates"
          className="text-brand-primary hover:underline"
        >
          Back to Email Templates
        </Link>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link
          to="/admin/crm/email-templates"
          className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300
            hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-2">
          <Mail className="w-5 h-5 text-brand-primary" />
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">
            {isNew ? "Create New Template" : `Edit: ${template?.name}`}
          </h1>
        </div>
        {template?.isSystem && (
          <span className="px-2 py-0.5 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded">
            System Template
          </span>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      {/* Editor */}
      <div className="flex-1 min-h-0">
        <EmailTemplateEditor
          template={template || undefined}
          onSave={handleSave}
          onCancel={handleCancel}
          saving={saving}
        />
      </div>
    </div>
  );
}
