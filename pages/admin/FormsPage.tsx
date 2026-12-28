// Original imports commented out for future use
// import { useState, useEffect } from "react";
// import { useNavigate } from "react-router-dom";
// import { Plus, FileText, Eye, Copy, Trash2, BarChart3 } from "lucide-react";
// import { firestoreFormsApi } from "../../services/firestoreForms";
// import type { Form, FormStatus } from "../../types/form";
// import { useToast } from "../../contexts/ToastContext";

import ComingSoon from '../../components/admin/ComingSoon';

export default function FormsPage() {
  return (
    <ComingSoon
      title="Forms"
      message="The form builder feature is under development and will be available soon."
      showBackButton={false}
    />
  );
}

/* Original implementation preserved for future re-enablement:

const statusTabs: { value: FormStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
  { value: 'archived', label: 'Archived' },
];

export default function FormsPageOriginal() {
  const [forms, setForms] = useState<Form[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<FormStatus | 'all'>('all');
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    loadForms();
  }, []);

  const loadForms = async () => {
    setLoading(true);
    try {
      const { forms } = await firestoreFormsApi.list();
      setForms(forms);
    } catch (error) {
      showToast("Failed to load forms", "error");
    }
    setLoading(false);
  };

  const handleDuplicate = async (id: string) => {
    try {
      await firestoreFormsApi.duplicate(id);
      showToast("Form duplicated", "success");
      loadForms();
    } catch (error: any) {
      showToast(error.message, "error");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this form?")) return;
    try {
      await firestoreFormsApi.delete(id);
      showToast("Form deleted", "success");
      loadForms();
    } catch (error: any) {
      showToast(error.message, "error");
    }
  };

  const handleToggleStatus = async (form: Form) => {
    const newStatus: FormStatus = form.status === 'published' ? 'draft' : 'published';
    try {
      await firestoreFormsApi.update(form.id, { status: newStatus });
      showToast(`Form ${newStatus === 'published' ? 'published' : 'unpublished'}`, "success");
      loadForms();
    } catch (error: any) {
      showToast(error.message, "error");
    }
  };

  const filteredForms = statusFilter === 'all' ? forms : forms.filter(f => f.status === statusFilter);

  const totalSubmissions = forms.reduce((sum, f) => sum + f.stats.totalSubmissions, 0);
  const publishedCount = forms.filter(f => f.status === 'published').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Forms</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Build and manage forms</p>
        </div>
        <button
          onClick={() => navigate("/admin/forms/new")}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Form
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">Total Forms</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{forms.length}</p>
        </div>
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">Published</p>
          <p className="text-2xl font-bold text-green-600">{publishedCount}</p>
        </div>
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">Total Submissions</p>
          <p className="text-2xl font-bold text-brand-primary">{totalSubmissions}</p>
        </div>
      </div>

      <div className="flex gap-1 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg p-1 w-fit">
        {statusTabs.map(tab => (
          <button
            key={tab.value}
            onClick={() => setStatusFilter(tab.value)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors
              ${statusFilter === tab.value
                ? 'bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredForms.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <p className="text-gray-500 dark:text-gray-400">No forms found</p>
          <button
            onClick={() => navigate("/admin/forms/new")}
            className="mt-3 text-brand-primary text-sm font-medium hover:underline"
          >
            Create your first form
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredForms.map(form => (
            <div
              key={form.id}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-4 hover:border-gray-300 dark:hover:border-gray-600 transition-colors"
            >
              <div className="flex items-center justify-between">
                <button
                  onClick={() => navigate(`/admin/forms/${form.id}`)}
                  className="flex-1 text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-brand-primary/10 flex items-center justify-center">
                      <FileText className="w-5 h-5 text-brand-primary" />
                    </div>
                    <div>
                      <h3 className="font-medium text-gray-900 dark:text-white">{form.name}</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        /{form.slug} • {form.fields.length} fields • {form.stats.totalSubmissions} submissions
                      </p>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 text-xs rounded-full font-medium
                    ${form.status === 'published' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                      form.status === 'draft' ? 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400' :
                        'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'}`}>
                    {form.status}
                  </span>

                  <button
                    onClick={() => handleToggleStatus(form)}
                    className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bgTertiary text-gray-400 hover:text-gray-600"
                    title={form.status === 'published' ? 'Unpublish' : 'Publish'}
                  >
                    <Eye className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => navigate(`/admin/forms/${form.id}/submissions`)}
                    className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bgTertiary text-gray-400 hover:text-gray-600"
                    title="View submissions"
                  >
                    <BarChart3 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleDuplicate(form.id)}
                    className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bgTertiary text-gray-400 hover:text-gray-600"
                    title="Duplicate"
                  >
                    <Copy className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleDelete(form.id)}
                    className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
*/
