/**
 * CustomFieldEditor Component
 * Modal for adding/editing a single custom field definition
 */
import { useState, useEffect } from "react";
import {
  X,
  Plus,
  Trash2,
  GripVertical,
  Type,
  AlignLeft,
  Hash,
  Calendar,
  ChevronDown,
  CheckSquare,
  ToggleLeft,
  Link,
  Phone,
  Mail,
  List,
  Clock,
  Globe,
  Palette,
  MapPin,
  Paperclip,
  Image as ImageIcon,
  AlertCircle,
} from "lucide-react";
import {
  FIELD_TYPE_CONFIGS,
  generateFieldKey,
  isKeyReserved,
  type CustomFieldDefinition,
  type CreateCustomFieldData,
  type CustomFieldType,
  type FieldTypeConfig,
} from "../../../../types/customField";

// The repeatable Ontraport-style "+ADD" list type. Appended here (rather than in
// the shared types file) so it shows up as a selectable field type in this editor.
const LIST_SELECTION_CONFIG: FieldTypeConfig = {
  type: "listselection",
  label: "List (repeatable +ADD)",
  icon: "List",
  description: "Repeatable list of free-text items (value: array)",
  hasOptions: false,
  hasValidation: false,
};

const FIELD_TYPE_OPTIONS: FieldTypeConfig[] = [
  ...FIELD_TYPE_CONFIGS,
  LIST_SELECTION_CONFIG,
];

/** Default colors cycled through for new dropdown/multiselect options (Ontraport-style). */
const OPTION_COLOR_PALETTE = ["#3b82f6", "#8b5cf6", "#ef4444", "#f59e0b", "#10b981", "#06b6d4", "#ec4899", "#64748b"];
import { firestoreCustomFieldsApi } from "../../../../services/firestoreCustomFields";

interface CustomFieldEditorProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  field?: CustomFieldDefinition | null; // null = create mode
  maxOrder: number;
}

// Icon mapping
const ICONS: Record<string, any> = {
  Type,
  AlignLeft,
  Hash,
  Calendar,
  ChevronDown,
  CheckSquare,
  ToggleLeft,
  Link,
  Phone,
  Mail,
  List,
  Clock,
  Globe,
  Palette,
  MapPin,
  Paperclip,
  Image: ImageIcon,
};

export default function CustomFieldEditor({
  isOpen,
  onClose,
  onSave,
  field,
  maxOrder,
}: CustomFieldEditorProps) {
  const isEditMode = !!field;

  const [formData, setFormData] = useState<CreateCustomFieldData>({
    name: "",
    key: "",
    type: "text",
    required: false,
    placeholder: "",
    helpText: "",
    options: [],
    order: maxOrder + 1,
    isActive: true,
  });
  // Dropdown/multiselect options as editable rows (value + optional color).
  const [optionRows, setOptionRows] = useState<{ value: string; color: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyManuallyEdited, setKeyManuallyEdited] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (field) {
        setFormData({
          name: field.name,
          key: field.key,
          type: field.type,
          required: field.required,
          placeholder: field.placeholder || "",
          helpText: field.helpText || "",
          options: field.options || [],
          order: field.order,
          isActive: field.isActive,
          validation: field.validation,
          defaultValue: field.defaultValue,
        });
        setOptionRows((field.options || []).map((o) => ({ value: o, color: field.optionColors?.[o] || "" })));
        setKeyManuallyEdited(true); // Don't auto-generate key in edit mode
      } else {
        setFormData({
          name: "",
          key: "",
          type: "text",
          required: false,
          placeholder: "",
          helpText: "",
          options: [],
          order: maxOrder + 1,
          isActive: true,
        });
        setOptionRows([]);
        setKeyManuallyEdited(false);
      }
      setError(null);
    }
  }, [isOpen, field, maxOrder]);

  // Auto-generate key from name
  const handleNameChange = (name: string) => {
    setFormData((prev) => ({
      ...prev,
      name,
      key: keyManuallyEdited ? prev.key : generateFieldKey(name),
    }));
  };

  const handleKeyChange = (key: string) => {
    setKeyManuallyEdited(true);
    setFormData((prev) => ({ ...prev, key }));
  };

  const handleTypeChange = (type: CustomFieldType) => {
    setFormData((prev) => ({ ...prev, type }));
    if (!["dropdown", "multiselect"].includes(type)) {
      setOptionRows([]);
    } else if (optionRows.length === 0) {
      // Seed two starter rows so there's something to fill in.
      setOptionRows([
        { value: "", color: OPTION_COLOR_PALETTE[0] },
        { value: "", color: OPTION_COLOR_PALETTE[1] },
      ]);
    }
  };

  const addOptionRow = () =>
    setOptionRows((rows) => [...rows, { value: "", color: OPTION_COLOR_PALETTE[rows.length % OPTION_COLOR_PALETTE.length] }]);
  const updateOptionValue = (i: number, v: string) =>
    setOptionRows((rows) => rows.map((r, idx) => (idx === i ? { ...r, value: v } : r)));
  const updateOptionColor = (i: number, c: string) =>
    setOptionRows((rows) => rows.map((r, idx) => (idx === i ? { ...r, color: c } : r)));
  const removeOptionRow = (i: number) =>
    setOptionRows((rows) => rows.filter((_, idx) => idx !== i));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!formData.name.trim()) {
      setError("Field name is required");
      return;
    }

    if (!formData.key.trim()) {
      setError("Field key is required");
      return;
    }

    // Check reserved keys
    if (!isEditMode && isKeyReserved(formData.key)) {
      setError(`The key "${formData.key}" is reserved and cannot be used`);
      return;
    }

    // Build options + colors from the editable rows (dropdown/multiselect only).
    const hasOptionsType = ["dropdown", "multiselect"].includes(formData.type);
    const options = hasOptionsType ? optionRows.map((r) => r.value.trim()).filter(Boolean) : [];
    const optionColors: Record<string, string> = {};
    if (hasOptionsType) {
      if (options.length < 2) {
        setError("Please add at least 2 options for dropdown/multiselect fields");
        return;
      }
      const validation = firestoreCustomFieldsApi.validateDropdownOptions(options);
      if (!validation.valid) {
        setError(validation.error || "Invalid options");
        return;
      }
      for (const r of optionRows) {
        const v = r.value.trim();
        if (v && r.color) optionColors[v] = r.color;
      }
    }

    const dataToSave: CreateCustomFieldData = {
      ...formData,
      options,
      ...(hasOptionsType ? { optionColors } : {}),
    };

    try {
      setSaving(true);

      if (isEditMode && field) {
        await firestoreCustomFieldsApi.update(field.id, dataToSave);
      } else {
        await firestoreCustomFieldsApi.create(dataToSave);
      }

      onSave();
      onClose();
    } catch (err: any) {
      console.error("Error saving custom field:", err);
      setError(err.message || "Failed to save custom field");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!isEditMode || !field) return;
    if (!window.confirm(`Delete the field "${field.name}"? This can't be undone. Existing contact data for this field is not removed.`)) {
      return;
    }
    try {
      setSaving(true);
      await firestoreCustomFieldsApi.hardDelete(field.id);
      onSave();
      onClose();
    } catch (err: any) {
      console.error("Error deleting custom field:", err);
      setError(err.message || "Failed to delete field");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const selectedTypeConfig = FIELD_TYPE_OPTIONS.find((c) => c.type === formData.type);
  const showOptions = selectedTypeConfig?.hasOptions;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border sticky top-0 bg-white dark:bg-dark-bgSecondary">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {isEditMode ? "Edit Custom Field" : "Add Custom Field"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Field Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Field Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Company Name"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            />
          </div>

          {/* Field Key */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Field Key *
              <span className="font-normal text-gray-500 ml-1">(used in database)</span>
            </label>
            <input
              type="text"
              value={formData.key}
              onChange={(e) => handleKeyChange(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))}
              placeholder="e.g., company_name"
              disabled={isEditMode}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white font-mono text-sm
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50
                disabled:opacity-60 disabled:cursor-not-allowed"
            />
            {isEditMode && (
              <p className="text-xs text-gray-500 mt-1">
                Key cannot be changed after creation
              </p>
            )}
          </div>

          {/* Field Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Field Type *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {FIELD_TYPE_OPTIONS.map((config) => {
                const IconComponent = ICONS[config.icon] || Type;
                const isSelected = formData.type === config.type;
                return (
                  <button
                    key={config.type}
                    type="button"
                    onClick={() => handleTypeChange(config.type)}
                    className={`flex items-center gap-2 p-2 rounded-lg border text-left text-sm transition-colors
                      ${isSelected
                        ? "border-brand-primary bg-brand-primary/5 text-brand-primary"
                        : "border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg"
                      }`}
                  >
                    <IconComponent className="w-4 h-4" />
                    <span>{config.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Options (dropdown/multiselect) — value + optional color */}
          {showOptions && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Options *
                <span className="font-normal text-gray-500 ml-1">(pick a color for each)</span>
              </label>
              <div className="space-y-2">
                {optionRows.map((row, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="color"
                      value={row.color || "#3b82f6"}
                      onChange={(e) => updateOptionColor(i, e.target.value)}
                      title="Option color"
                      className="w-8 h-8 rounded border border-gray-200 dark:border-dark-border cursor-pointer shrink-0 bg-transparent p-0.5"
                    />
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) => updateOptionValue(i, e.target.value)}
                      placeholder={`Option ${i + 1}`}
                      className="flex-1 px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                        focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                    />
                    <button
                      type="button"
                      onClick={() => removeOptionRow(i)}
                      className="p-2 text-gray-400 hover:text-red-600 shrink-0"
                      title="Remove option"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {optionRows.length === 0 && (
                  <p className="text-xs text-gray-500">No options yet.</p>
                )}
              </div>
              <button
                type="button"
                onClick={addOptionRow}
                className="mt-2 flex items-center gap-1 text-sm text-brand-primary hover:underline"
              >
                <Plus className="w-4 h-4" /> Add option
              </button>
            </div>
          )}

          {/* Placeholder */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Placeholder
            </label>
            <input
              type="text"
              value={formData.placeholder}
              onChange={(e) => setFormData((prev) => ({ ...prev, placeholder: e.target.value }))}
              placeholder="e.g., Enter company name..."
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            />
          </div>

          {/* Help Text */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Help Text
            </label>
            <input
              type="text"
              value={formData.helpText}
              onChange={(e) => setFormData((prev) => ({ ...prev, helpText: e.target.value }))}
              placeholder="e.g., The company this lead works for"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            />
          </div>

          {/* Required */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="required"
              checked={formData.required}
              onChange={(e) => setFormData((prev) => ({ ...prev, required: e.target.checked }))}
              className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
            />
            <label htmlFor="required" className="text-sm text-gray-700 dark:text-gray-300">
              This field is required
            </label>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            {isEditMode && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="px-4 py-2 border border-red-200 dark:border-red-800 rounded-lg
                  text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50 transition-colors"
              >
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg
                hover:bg-opacity-90 disabled:opacity-50 transition-colors"
            >
              {saving ? "Saving..." : isEditMode ? "Update Field" : "Add Field"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
