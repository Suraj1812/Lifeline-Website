/**
 * Create Template Modal Component
 * Modal to create new template (blank, duplicate, or from system template)
 */
import { useState } from "react";
import { X, Plus, Copy, FileText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { EmailTemplate } from "../../../types/emailTemplate";

interface CreateTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingTemplates: EmailTemplate[];
  onDuplicate: (templateId: string) => Promise<void>;
}

type CreateMode = "blank" | "duplicate";

export default function CreateTemplateModal({
  isOpen,
  onClose,
  existingTemplates,
  onDuplicate,
}: CreateTemplateModalProps) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<CreateMode>("blank");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [duplicating, setDuplicating] = useState(false);

  const handleCreate = async () => {
    if (mode === "blank") {
      navigate("/admin/crm/email-templates/new");
      onClose();
    } else if (mode === "duplicate" && selectedTemplateId) {
      setDuplicating(true);
      try {
        await onDuplicate(selectedTemplateId);
        onClose();
      } catch (error) {
        console.error("Error duplicating template:", error);
      } finally {
        setDuplicating(false);
      }
    }
  };

  if (!isOpen) return null;

  // Group templates for the dropdown
  const systemTemplates = existingTemplates.filter((t) => t.isSystem);
  const customTemplates = existingTemplates.filter((t) => !t.isSystem);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-md w-full shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Create New Template
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Mode Selection */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode("blank")}
              className={`p-4 rounded-xl border-2 transition-all text-left
                ${
                  mode === "blank"
                    ? "border-brand-primary bg-brand-primary/5"
                    : "border-gray-200 dark:border-dark-border hover:border-gray-300 dark:hover:border-gray-600"
                }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center
                  ${mode === "blank" ? "bg-brand-primary text-white" : "bg-gray-100 dark:bg-dark-bg text-gray-500"}`}
                >
                  <Plus className="w-5 h-5" />
                </div>
                <span
                  className={`font-medium ${mode === "blank" ? "text-brand-primary" : "text-gray-900 dark:text-white"}`}
                >
                  Blank
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Start from scratch with an empty template
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode("duplicate")}
              className={`p-4 rounded-xl border-2 transition-all text-left
                ${
                  mode === "duplicate"
                    ? "border-brand-primary bg-brand-primary/5"
                    : "border-gray-200 dark:border-dark-border hover:border-gray-300 dark:hover:border-gray-600"
                }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center
                  ${mode === "duplicate" ? "bg-brand-primary text-white" : "bg-gray-100 dark:bg-dark-bg text-gray-500"}`}
                >
                  <Copy className="w-5 h-5" />
                </div>
                <span
                  className={`font-medium ${mode === "duplicate" ? "text-brand-primary" : "text-gray-900 dark:text-white"}`}
                >
                  Duplicate
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Copy an existing template as a starting point
              </p>
            </button>
          </div>

          {/* Template Selection for Duplicate Mode */}
          {mode === "duplicate" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Select Template to Duplicate
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              >
                <option value="">Choose a template...</option>
                {systemTemplates.length > 0 && (
                  <optgroup label="System Templates">
                    {systemTemplates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {customTemplates.length > 0 && (
                  <optgroup label="Custom Templates">
                    {customTemplates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {/* Selected Template Preview */}
              {selectedTemplateId && (
                <div className="mt-3 p-3 bg-gray-50 dark:bg-dark-bg rounded-lg">
                  {(() => {
                    const selected = existingTemplates.find(
                      (t) => t.id === selectedTemplateId
                    );
                    if (!selected) return null;
                    return (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-gray-400" />
                          <span className="font-medium text-gray-900 dark:text-white">
                            {selected.name}
                          </span>
                          {selected.isSystem && (
                            <span className="px-1.5 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded">
                              System
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Subject: {selected.subject}
                        </p>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-4 border-t border-gray-200 dark:border-dark-border">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleCreate}
            disabled={mode === "duplicate" && (!selectedTemplateId || duplicating)}
            className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
              disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {mode === "blank" ? (
              <>
                <Plus className="w-4 h-4" />
                Create Template
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                {duplicating ? "Duplicating..." : "Duplicate Template"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
