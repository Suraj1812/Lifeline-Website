import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Download } from "lucide-react";
import { firestoreFormsApi } from "../../services/firestoreForms";
import type { Form, FormSubmission } from "../../types/form";
import FormSubmissionsList from "../../components/admin/forms/FormSubmissionsList";
import FormSubmissionDetail from "../../components/admin/forms/FormSubmissionDetail";
import { useToast } from "../../contexts/ToastContext";

export default function FormSubmissionsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [form, setForm] = useState<Form | null>(null);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<FormSubmission | null>(null);

  useEffect(() => {
    if (id) loadData(id);
  }, [id]);

  const loadData = async (formId: string) => {
    setLoading(true);
    try {
      const [formData, subsData] = await Promise.all([
        firestoreFormsApi.get(formId),
        firestoreFormsApi.listSubmissions({ formId }),
      ]);
      setForm(formData);
      setSubmissions(subsData.submissions);
    } catch (error) {
      showToast("Failed to load submissions", "error");
      navigate("/admin/forms");
    }
    setLoading(false);
  };

  const handleDelete = async (subId: string) => {
    if (!confirm("Delete this submission?")) return;
    try {
      await firestoreFormsApi.deleteSubmission(subId);
      setSubmissions(submissions.filter(s => s.id !== subId));
      showToast("Submission deleted", "success");
    } catch (error: any) {
      showToast(error.message, "error");
    }
  };

  const handleExportCsv = () => {
    if (!form || submissions.length === 0) return;
    const fields = form.fields.filter(f => !['heading', 'paragraph', 'divider'].includes(f.type));
    const headers = ['Date', ...fields.map(f => f.label)];
    const rows = submissions.map(sub => [
      new Date(sub.submittedAt).toLocaleString(),
      ...fields.map(f => {
        const val = sub.data[f.key];
        if (val === undefined || val === null) return '';
        if (Array.isArray(val)) return val.join('; ');
        return String(val);
      }),
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${form.slug}-submissions.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(`/admin/forms/${id}`)} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{form?.name} - Submissions</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">{submissions.length} total submissions</p>
          </div>
        </div>
        {submissions.length > 0 && (
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
        <FormSubmissionsList
          submissions={submissions}
          fields={form?.fields || []}
          onView={setSelectedSubmission}
          onDelete={handleDelete}
        />
      </div>

      {selectedSubmission && form && (
        <FormSubmissionDetail
          submission={selectedSubmission}
          fields={form.fields}
          onClose={() => setSelectedSubmission(null)}
        />
      )}
    </div>
  );
}
