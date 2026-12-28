import { useState, useEffect, useRef } from "react";
import type { Form, FormField } from "../../types/form";
import { isDisplayField } from "../../types/form";
import { validateFormFields, computeVisibleFields, computeRequiredOverrides } from "../../services/formValidation";
import { safeNavigationUrl } from "../../utils/safeNavigationUrl";
import FormFieldInput from "./FormFieldInput";
import { CheckCircle } from "lucide-react";

interface FormRendererProps {
  form: Form;
  onSubmit: (data: Record<string, any>, files: { fieldKey: string; file: File }[]) => Promise<void>;
}

export default function FormRenderer({ form, onSubmit }: FormRendererProps) {
  const [values, setValues] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const loadTimeRef = useRef(Date.now());

  // Initialize default values
  useEffect(() => {
    const defaults: Record<string, any> = {};
    for (const field of form.fields) {
      if (field.type === 'checkbox' && field.defaultChecked) {
        defaults[field.key] = true;
      }
    }
    setValues(defaults);
  }, [form.id]);

  const visibleFields = computeVisibleFields(form.fields, form.logic, values);
  const requiredOverrides = computeRequiredOverrides(form.logic, values);

  // Apply required overrides
  const fieldsWithOverrides: FormField[] = form.fields.map(f => {
    const override = requiredOverrides.get(f.key);
    if (override !== undefined) return { ...f, required: override };
    return f;
  });

  const handleChange = (key: string, value: any) => {
    setValues(prev => ({ ...prev, [key]: value }));
    // Clear error on change
    if (errors[key]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Anti-spam: honeypot
    if (honeypot) return;

    // Anti-spam: timestamp check
    if (form.settings.enableCaptcha && Date.now() - loadTimeRef.current < 2000) return;

    // Validate
    const fieldErrors = validateFormFields(fieldsWithOverrides, values, visibleFields);
    if (fieldErrors.length > 0) {
      const errorMap: Record<string, string> = {};
      fieldErrors.forEach(e => { errorMap[e.fieldKey] = e.message; });
      setErrors(errorMap);
      return;
    }

    setSubmitting(true);
    try {
      // Collect file references
      const files: { fieldKey: string; file: File }[] = [];
      const submitData: Record<string, any> = {};

      for (const field of form.fields) {
        if (!visibleFields.has(field.key)) continue;
        if (isDisplayField(field.type)) continue;

        const val = values[field.key];
        if (field.type === 'file' && Array.isArray(val)) {
          for (const item of val) {
            if (item.file) files.push({ fieldKey: field.key, file: item.file });
          }
        } else {
          submitData[field.key] = val;
        }
      }

      await onSubmit(submitData, files);
      setSubmitted(true);
    } catch (error: any) {
      setErrors({ _form: error.message || 'Submission failed. Please try again.' });
    }
    setSubmitting(false);
  };

  if (submitted) {
    // The setting is stored where anyone can write it: follow it only to https or a path on this site.
    const redirectUrl = safeNavigationUrl(form.settings.successRedirectUrl);
    if (redirectUrl) {
      window.location.href = redirectUrl;
      return null;
    }
    return (
      <div className="text-center py-12 space-y-4">
        <CheckCircle className="w-16 h-16 text-green-500 mx-auto" />
        <p className="text-lg font-medium text-gray-900 dark:text-white">
          {form.settings.successMessage}
        </p>
        {form.settings.allowMultipleSubmissions && (
          <button
            onClick={() => { setSubmitted(false); setValues({}); }}
            className="text-brand-primary text-sm font-medium hover:underline"
          >
            Submit another response
          </button>
        )}
      </div>
    );
  }

  const isTwoCol = form.theme.layout === 'two-column';

  return (
    <form onSubmit={handleSubmit} className="space-y-1">
      {/* Honeypot (hidden) */}
      {form.settings.enableCaptcha && (
        <div className="absolute opacity-0 pointer-events-none h-0 overflow-hidden" aria-hidden="true" tabIndex={-1}>
          <input
            type="text"
            name="website_url_hp"
            value={honeypot}
            onChange={e => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>
      )}

      <div className={isTwoCol ? "grid grid-cols-1 sm:grid-cols-2 gap-4" : "space-y-4"}>
        {fieldsWithOverrides
          .filter(f => visibleFields.has(f.key))
          .sort((a, b) => a.order - b.order)
          .map(field => (
            <div
              key={field.id}
              className={field.width === 'half' && isTwoCol ? '' : isTwoCol ? 'sm:col-span-2' : ''}
            >
              <FormFieldInput
                field={field}
                value={values[field.key]}
                onChange={val => handleChange(field.key, val)}
                error={errors[field.key]}
                disabled={submitting}
                labelPosition={form.theme.labelPosition}
              />
            </div>
          ))}
      </div>

      {errors._form && (
        <p className="text-sm text-red-500 mt-2">{errors._form}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full mt-6 px-4 py-2.5 bg-brand-primary text-white rounded-lg font-medium
                 hover:bg-opacity-90 disabled:opacity-50 transition-colors"
      >
        {submitting ? "Submitting..." : form.settings.submitButtonText}
      </button>
    </form>
  );
}
