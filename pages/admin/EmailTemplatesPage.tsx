/**
 * Email Templates Management Page
 * List all templates with search/filter by category
 * Create, edit, duplicate, delete actions
 */
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Plus,
  Edit,
  Trash2,
  Search,
  Mail,
  Copy,
  Eye,
  ChevronRight,
  FileText,
  Code,
  Settings,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { firestoreEmailTemplatesApi } from "../../services/firestoreEmailTemplates";
import {
  type EmailTemplate,
  type TemplateCategory,
  TEMPLATE_CATEGORIES,
  getCategoryConfig,
} from "../../types/emailTemplate";
import { CompactPreview, CreateTemplateModal } from "../../components/admin/email";

export default function EmailTemplatesPage() {
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<TemplateCategory | "all">("all");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const data = await firestoreEmailTemplatesApi.list();
      setTemplates(data);
    } catch (error) {
      console.error("Error loading templates:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (template: EmailTemplate) => {
    const message = template.isSystem
      ? `Delete system template "${template.name}"? This is a system template used for automations. This action cannot be undone.`
      : `Delete template "${template.name}"? This action cannot be undone.`;

    if (!confirm(message)) {
      return;
    }

    try {
      setDeleting(template.id);
      await firestoreEmailTemplatesApi.delete(template.id);
      loadTemplates();
    } catch (error) {
      console.error("Error deleting template:", error);
    } finally {
      setDeleting(null);
    }
  };

  const handleDuplicate = async (templateId: string) => {
    if (!user?.uid || !userProfile?.displayName) {
      alert("Please log in to duplicate templates.");
      return;
    }

    const duplicated = await firestoreEmailTemplatesApi.duplicate(
      templateId,
      user.uid,
      userProfile.displayName
    );

    if (duplicated) {
      navigate(`/admin/crm/email-templates/${duplicated.id}`);
    }
  };

  // Filter templates
  const filteredTemplates = templates.filter((template) => {
    const matchesSearch =
      searchQuery === "" ||
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.subject.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      selectedCategory === "all" || template.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Group templates by category for display
  const groupedTemplates = filteredTemplates.reduce(
    (acc, template) => {
      if (!acc[template.category]) {
        acc[template.category] = [];
      }
      acc[template.category].push(template);
      return acc;
    },
    {} as Record<TemplateCategory, EmailTemplate[]>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Email Templates
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Create and manage email templates for your CRM
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
            transition-colors flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Create Template
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search templates..."
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
              bg-white dark:bg-dark-bg text-gray-900 dark:text-white
              focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
          />
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
              ${
                selectedCategory === "all"
                  ? "bg-brand-primary text-white"
                  : "bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-border"
              }`}
          >
            All
          </button>
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
                ${
                  selectedCategory === cat.id
                    ? "bg-brand-primary text-white"
                    : "bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-border"
                }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Template List */}
      {filteredTemplates.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <Mail className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-600 dark:text-gray-400">
            {searchQuery || selectedCategory !== "all"
              ? "No templates match your filters"
              : "No email templates yet"}
          </p>
          {!searchQuery && selectedCategory === "all" && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-2 text-brand-primary hover:underline"
            >
              Create your first template
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {selectedCategory === "all" ? (
            // Grouped by category
            (Object.keys(TEMPLATE_CATEGORIES.reduce((a, c) => ({ ...a, [c.id]: true }), {})) as TemplateCategory[]).map(
              (category) => {
                const categoryTemplates = groupedTemplates[category];
                if (!categoryTemplates || categoryTemplates.length === 0) return null;

                const categoryConfig = getCategoryConfig(category);

                return (
                  <div key={category}>
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: categoryConfig.color }}
                      />
                      {categoryConfig.label}
                      <span className="text-sm font-normal text-gray-500 dark:text-gray-400">
                        ({categoryTemplates.length})
                      </span>
                    </h2>
                    <TemplateGrid
                      templates={categoryTemplates}
                      onEdit={(t) => navigate(`/admin/crm/email-templates/${t.id}`)}
                      onDuplicate={handleDuplicate}
                      onDelete={handleDelete}
                      deletingId={deleting}
                    />
                  </div>
                );
              }
            )
          ) : (
            // Flat list for filtered category
            <TemplateGrid
              templates={filteredTemplates}
              onEdit={(t) => navigate(`/admin/crm/email-templates/${t.id}`)}
              onDuplicate={handleDuplicate}
              onDelete={handleDelete}
              deletingId={deleting}
            />
          )}
        </div>
      )}

      {/* Create Modal */}
      <CreateTemplateModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        existingTemplates={templates}
        onDuplicate={handleDuplicate}
      />
    </div>
  );
}

// Template Grid Component
interface TemplateGridProps {
  templates: EmailTemplate[];
  onEdit: (template: EmailTemplate) => void;
  onDuplicate: (templateId: string) => void;
  onDelete: (template: EmailTemplate) => void;
  deletingId: string | null;
}

function TemplateGrid({
  templates,
  onEdit,
  onDuplicate,
  onDelete,
  deletingId,
}: TemplateGridProps) {
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
      {templates.map((template) => {
        const categoryConfig = getCategoryConfig(template.category);

        return (
          <div
            key={template.id}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border
              overflow-hidden hover:shadow-lg transition-shadow group"
          >
            {/* Card Header */}
            <div className="p-4 border-b border-gray-100 dark:border-dark-border">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span
                    className="px-2 py-0.5 text-xs font-medium rounded"
                    style={{
                      backgroundColor: `${categoryConfig.color}20`,
                      color: categoryConfig.color,
                    }}
                  >
                    {categoryConfig.label}
                  </span>
                  {template.isSystem && (
                    <span className="px-2 py-0.5 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded">
                      System
                    </span>
                  )}
                  {template.isHtml && (
                    <Code className="w-4 h-4 text-gray-400" title="HTML Template" />
                  )}
                </div>
                {!template.isActive && (
                  <span className="px-2 py-0.5 text-xs font-medium bg-gray-100 dark:bg-dark-bg text-gray-500 dark:text-gray-400 rounded">
                    Inactive
                  </span>
                )}
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
                {template.name}
              </h3>
              {template.description && (
                <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-1">
                  {template.description}
                </p>
              )}
            </div>

            {/* Card Content */}
            <div className="p-4">
              <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                Subject:
              </div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 line-clamp-1">
                {template.subject || "No subject"}
              </p>

              <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                Preview:
              </div>
              <CompactPreview
                body={template.isHtml ? template.htmlBody || template.body : template.body}
                isHtml={template.isHtml}
                maxLength={80}
              />

              {/* Usage Stats */}
              <div className="flex items-center gap-4 mt-3 pt-3 border-t border-gray-100 dark:border-dark-border text-xs text-gray-500 dark:text-gray-400">
                <span>Used {template.usageCount} times</span>
                {template.lastUsedAt && (
                  <span>
                    Last used{" "}
                    {new Date(template.lastUsedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>

            {/* Card Actions */}
            <div className="px-4 py-3 bg-gray-50 dark:bg-dark-bg border-t border-gray-100 dark:border-dark-border
              flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onEdit(template)}
                  className="p-2 text-gray-400 hover:text-brand-primary hover:bg-white dark:hover:bg-dark-bgSecondary rounded-lg transition-colors"
                  title="Edit"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDuplicate(template.id)}
                  className="p-2 text-gray-400 hover:text-brand-primary hover:bg-white dark:hover:bg-dark-bgSecondary rounded-lg transition-colors"
                  title="Duplicate"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDelete(template)}
                  disabled={deletingId === template.id}
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors disabled:opacity-50"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <button
                onClick={() => onEdit(template)}
                className="text-sm text-brand-primary hover:underline flex items-center gap-1"
              >
                Edit
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
