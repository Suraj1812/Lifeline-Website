import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { firestoreFormsApi } from "../services/firestoreForms";
import type { Form } from "../types/form";
import FormRenderer from "../components/forms/FormRenderer";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../services/firebase";

export default function FormPage() {
  const { formSlug } = useParams<{ formSlug: string }>();
  const [form, setForm] = useState<Form | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (formSlug) loadForm(formSlug);
  }, [formSlug]);

  const loadForm = async (slug: string) => {
    setLoading(true);
    try {
      const data = await firestoreFormsApi.getBySlug(slug);
      if (!data) {
        setError("Form not found");
      } else if (data.status !== 'published') {
        setError("This form is not currently available");
      } else {
        setForm(data);
        // Increment views
        firestoreFormsApi.incrementViews(data.id).catch(() => {});
      }
    } catch (err) {
      setError("Failed to load form");
    }
    setLoading(false);
  };

  const handleSubmit = async (data: Record<string, any>, files: { fieldKey: string; file: File }[]) => {
    if (!form) return;

    // Upload files to Firebase Storage
    const uploadedFiles: { fieldKey: string; storagePath: string; fileName: string; fileSize: number; mimeType: string; downloadUrl: string }[] = [];

    for (const { fieldKey, file } of files) {
      const storagePath = `form_submissions/${form.id}/${Date.now()}_${file.name}`;
      if (storage) {
        const storageRef = ref(storage, storagePath);
        await uploadBytes(storageRef, file);
        const downloadUrl = await getDownloadURL(storageRef);
        uploadedFiles.push({
          fieldKey,
          storagePath,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          downloadUrl,
        });
      }
    }

    // Find email field value for submitterEmail
    const emailField = form.fields.find(f => f.type === 'email');
    const submitterEmail = emailField ? data[emailField.key] : undefined;

    // Get UTM params from URL
    const urlParams = new URLSearchParams(window.location.search);

    await firestoreFormsApi.createSubmission({
      formId: form.id,
      formName: form.name,
      data,
      files: uploadedFiles,
      status: 'complete',
      submittedAt: new Date().toISOString(),
      submitterEmail,
      utmSource: urlParams.get('utm_source') || undefined,
      utmMedium: urlParams.get('utm_medium') || undefined,
      utmCampaign: urlParams.get('utm_campaign') || undefined,
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-dark-bg">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-dark-bg">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Oops</h1>
          <p className="text-gray-500 dark:text-gray-400">{error}</p>
        </div>
      </div>
    );
  }

  if (!form) return null;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-dark-bg">
      {/* Minimal header */}
      <header className="bg-white dark:bg-dark-bgSecondary border-b border-gray-200 dark:border-dark-border">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <h1 className="text-lg font-semibold text-gray-900 dark:text-white">{form.name}</h1>
          {form.description && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{form.description}</p>
          )}
        </div>
      </header>

      {/* Form content */}
      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6 sm:p-8">
          <FormRenderer form={form} onSubmit={handleSubmit} />
        </div>
      </main>
    </div>
  );
}
