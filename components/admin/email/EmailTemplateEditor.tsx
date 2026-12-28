/**
 * Email Template Editor Component
 * Main editor with mode toggle (Plain Text/HTML), subject field,
 * body editor, variable insertion, and live preview panel
 */
import { useState, useRef, useCallback } from "react";
import { FileText, Code, Save, X, AlertCircle } from "lucide-react";
import {
  type EmailTemplate,
  type TemplateCategory,
  TEMPLATE_CATEGORIES,
  TEMPLATE_VARIABLES,
} from "../../../types/emailTemplate";
import EmailTemplatePreview from "./EmailTemplatePreview";
import TemplateVariableHelper, { InlineVariableButton } from "./TemplateVariableHelper";

interface EmailTemplateEditorProps {
  template?: EmailTemplate;
  onSave: (data: EmailTemplateFormData) => Promise<void>;
  onCancel: () => void;
  saving?: boolean;
}

export interface EmailTemplateFormData {
  name: string;
  description: string;
  subject: string;
  body: string;
  htmlBody: string;
  isHtml: boolean;
  category: TemplateCategory;
  isActive: boolean;
}

// Default test values
const getDefaultTestValues = (): Record<string, string> => {
  const values: Record<string, string> = {};
  TEMPLATE_VARIABLES.forEach((v) => {
    values[v.key] = v.example;
  });
  return values;
};

export default function EmailTemplateEditor({
  template,
  onSave,
  onCancel,
  saving = false,
}: EmailTemplateEditorProps) {
  // Form state
  const [formData, setFormData] = useState<EmailTemplateFormData>({
    name: template?.name || "",
    description: template?.description || "",
    subject: template?.subject || "",
    body: template?.body || "",
    htmlBody: template?.htmlBody || "",
    isHtml: template?.isHtml || false,
    category: template?.category || "custom",
    isActive: template?.isActive !== false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testValues, setTestValues] = useState<Record<string, string>>(getDefaultTestValues());

  // Refs for cursor position
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const htmlBodyRef = useRef<HTMLTextAreaElement>(null);

  // Track which field is focused
  const [activeField, setActiveField] = useState<"subject" | "body" | "htmlBody">("body");

  // Update form data
  const updateField = <K extends keyof EmailTemplateFormData>(
    field: K,
    value: EmailTemplateFormData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when field is updated
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  // Insert variable at cursor position
  const insertVariable = useCallback(
    (variable: string) => {
      let ref: HTMLInputElement | HTMLTextAreaElement | null = null;

      if (activeField === "subject") {
        ref = subjectRef.current;
      } else if (activeField === "htmlBody" && formData.isHtml) {
        ref = htmlBodyRef.current;
      } else {
        ref = bodyRef.current;
      }

      if (!ref) return;

      const start = ref.selectionStart || 0;
      const end = ref.selectionEnd || 0;
      const currentValue =
        activeField === "subject"
          ? formData.subject
          : activeField === "htmlBody"
            ? formData.htmlBody
            : formData.body;

      const newValue =
        currentValue.substring(0, start) + variable + currentValue.substring(end);

      if (activeField === "subject") {
        updateField("subject", newValue);
      } else if (activeField === "htmlBody") {
        updateField("htmlBody", newValue);
      } else {
        updateField("body", newValue);
      }

      // Restore cursor position after React updates
      setTimeout(() => {
        if (ref) {
          ref.focus();
          const newPosition = start + variable.length;
          ref.setSelectionRange(newPosition, newPosition);
        }
      }, 0);
    },
    [activeField, formData, updateField]
  );

  // Validate form
  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = "Template name is required";
    }
    if (!formData.subject.trim()) {
      newErrors.subject = "Subject is required";
    }
    if (!formData.body.trim() && !formData.htmlBody.trim()) {
      newErrors.body = "Email body is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle save
  const handleSave = async () => {
    if (!validate()) return;
    await onSave(formData);
  };

  // Handle test value change
  const handleTestValueChange = (key: string, value: string) => {
    setTestValues((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header Section */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6 mb-6">
        <div className="grid md:grid-cols-3 gap-4">
          {/* Template Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Template Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="e.g., Welcome Email"
              className={`w-full px-3 py-2 rounded-lg border
                ${errors.name ? "border-red-500" : "border-gray-200 dark:border-dark-border"}
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50`}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {errors.name}
              </p>
            )}
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Category
            </label>
            <select
              value={formData.category}
              onChange={(e) => updateField("category", e.target.value as TemplateCategory)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            >
              {TEMPLATE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          {/* Active Toggle */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Status
            </label>
            <button
              type="button"
              onClick={() => updateField("isActive", !formData.isActive)}
              className={`w-full px-3 py-2 rounded-lg border transition-colors flex items-center justify-center gap-2
                ${
                  formData.isActive
                    ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400"
                    : "bg-gray-50 dark:bg-dark-bg border-gray-200 dark:border-dark-border text-gray-500 dark:text-gray-400"
                }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${formData.isActive ? "bg-green-500" : "bg-gray-400"}`}
              />
              {formData.isActive ? "Active" : "Inactive"}
            </button>
          </div>
        </div>

        {/* Description */}
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Description (optional)
          </label>
          <input
            type="text"
            value={formData.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Brief description of when to use this template"
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
              bg-white dark:bg-dark-bg text-gray-900 dark:text-white
              focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
          />
        </div>
      </div>

      {/* Subject Line */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-4 mb-6">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Subject *
          </label>
          <InlineVariableButton onInsert={insertVariable} />
        </div>
        <input
          ref={subjectRef}
          type="text"
          value={formData.subject}
          onChange={(e) => updateField("subject", e.target.value)}
          onFocus={() => setActiveField("subject")}
          placeholder="Email subject line..."
          className={`w-full px-3 py-2 rounded-lg border
            ${errors.subject ? "border-red-500" : "border-gray-200 dark:border-dark-border"}
            bg-white dark:bg-dark-bg text-gray-900 dark:text-white
            focus:outline-none focus:ring-2 focus:ring-brand-primary/50`}
        />
        {errors.subject && (
          <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            {errors.subject}
          </p>
        )}
      </div>

      {/* Editor and Preview */}
      <div className="flex-1 grid lg:grid-cols-2 gap-6 min-h-0">
        {/* Editor Panel */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border flex flex-col min-h-[400px]">
          {/* Mode Toggle */}
          <div className="flex items-center gap-2 p-3 border-b border-gray-200 dark:border-dark-border">
            <button
              type="button"
              onClick={() => updateField("isHtml", false)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors
                ${
                  !formData.isHtml
                    ? "bg-brand-primary text-white"
                    : "bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-border"
                }`}
            >
              <FileText className="w-4 h-4" />
              Plain Text
            </button>
            <button
              type="button"
              onClick={() => updateField("isHtml", true)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors
                ${
                  formData.isHtml
                    ? "bg-brand-primary text-white"
                    : "bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-border"
                }`}
            >
              <Code className="w-4 h-4" />
              HTML
            </button>
          </div>

          {/* Editor */}
          <div className="flex-1 p-4 flex flex-col">
            <textarea
              ref={formData.isHtml ? htmlBodyRef : bodyRef}
              value={formData.isHtml ? formData.htmlBody : formData.body}
              onChange={(e) =>
                updateField(formData.isHtml ? "htmlBody" : "body", e.target.value)
              }
              onFocus={() => setActiveField(formData.isHtml ? "htmlBody" : "body")}
              placeholder={
                formData.isHtml
                  ? "<p>Write your HTML email content here...</p>"
                  : "Write your email content here..."
              }
              className={`flex-1 w-full px-3 py-2 rounded-lg border resize-none font-mono text-sm
                ${errors.body ? "border-red-500" : "border-gray-200 dark:border-dark-border"}
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50`}
            />
            {errors.body && (
              <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {errors.body}
              </p>
            )}
          </div>

          {/* Variable Helper */}
          <div className="p-4 border-t border-gray-200 dark:border-dark-border">
            <TemplateVariableHelper
              onInsert={insertVariable}
              testValues={testValues}
              onTestValueChange={handleTestValueChange}
              compact
            />
          </div>
        </div>

        {/* Preview Panel */}
        <EmailTemplatePreview
          subject={formData.subject}
          body={formData.body}
          htmlBody={formData.htmlBody}
          isHtml={formData.isHtml}
          testValues={testValues}
        />
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-dark-border">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
            rounded-lg transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
            disabled:opacity-50 transition-colors flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : template ? "Save Changes" : "Create Template"}
        </button>
      </div>
    </div>
  );
}
