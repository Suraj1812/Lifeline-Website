/**
 * CustomFieldsManager Component
 * Admin interface for managing custom field definitions
 */
import { useState, useEffect } from "react";
import {
  Plus,
  Edit,
  Trash2,
  GripVertical,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
  Type,
  AlignLeft,
  Hash,
  Calendar,
  ChevronDown,
  CheckSquare,
  Link,
  Phone,
  Mail,
  Search,
} from "lucide-react";
import { firestoreCustomFieldsApi } from "../../../../services/firestoreCustomFields";
import type { CustomFieldDefinition } from "../../../../types/customField";
import { FIELD_TYPE_CONFIGS } from "../../../../types/customField";
import CustomFieldEditor from "./CustomFieldEditor";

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
};

interface CustomFieldsManagerProps {
  onFieldsChange?: () => void;
}

export default function CustomFieldsManager({ onFieldsChange }: CustomFieldsManagerProps) {
  const [fields, setFields] = useState<CustomFieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [editingField, setEditingField] = useState<CustomFieldDefinition | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showInactive, setShowInactive] = useState(false);

  useEffect(() => {
    loadFields();
  }, [showInactive]);

  const loadFields = async () => {
    try {
      setLoading(true);
      const data = await firestoreCustomFieldsApi.list(showInactive);
      setFields(data);
    } catch (error) {
      console.error("Error loading custom fields:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (field: CustomFieldDefinition) => {
    setEditingField(field);
    setShowEditor(true);
  };

  const handleAdd = () => {
    setEditingField(null);
    setShowEditor(true);
  };

  const handleDelete = async (id: string) => {
    try {
      // Soft delete - keeps data, just hides from forms
      await firestoreCustomFieldsApi.softDelete(id);
      loadFields();
      onFieldsChange?.();
    } catch (error) {
      console.error("Error deleting field:", error);
    }
    setDeleteConfirm(null);
  };

  const handleToggleActive = async (field: CustomFieldDefinition) => {
    try {
      await firestoreCustomFieldsApi.update(field.id, {
        isActive: !field.isActive,
      });
      loadFields();
      onFieldsChange?.();
    } catch (error) {
      console.error("Error toggling field:", error);
    }
  };

  const handleEditorSave = () => {
    loadFields();
    onFieldsChange?.();
  };

  const getTypeIcon = (type: string) => {
    const config = FIELD_TYPE_CONFIGS.find((c) => c.type === type);
    const IconComponent = config ? ICONS[config.icon] || Type : Type;
    return <IconComponent className="w-4 h-4" />;
  };

  const getTypeLabel = (type: string) => {
    const config = FIELD_TYPE_CONFIGS.find((c) => c.type === type);
    return config?.label || type;
  };

  // Filter fields by search
  const filteredFields = fields.filter((field) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      field.name.toLowerCase().includes(query) ||
      field.key.toLowerCase().includes(query)
    );
  });

  const activeFields = filteredFields.filter((f) => f.isActive);
  const inactiveFields = filteredFields.filter((f) => !f.isActive);

  const maxOrder = Math.max(...fields.map((f) => f.order), 0);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="animate-pulse">
          <div className="h-10 bg-gray-200 dark:bg-dark-bg rounded w-1/3 mb-4"></div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-gray-200 dark:bg-dark-bg rounded mb-2"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Custom Fields
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Define additional fields for leads
          </p>
        </div>
        <button
          onClick={handleAdd}
          className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
            transition-colors flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Field
        </button>
      </div>

      {/* Search and filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search fields..."
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
              bg-white dark:bg-dark-bg text-gray-900 dark:text-white
              focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
          />
          Show inactive
        </label>
      </div>

      {/* Fields list */}
      {fields.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 dark:bg-dark-bg rounded-lg">
          <Type className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            No custom fields defined yet
          </p>
          <button
            onClick={handleAdd}
            className="text-brand-primary hover:underline"
          >
            Add your first custom field
          </button>
        </div>
      ) : filteredFields.length === 0 ? (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">
          No fields match your search
        </div>
      ) : (
        <div className="space-y-2">
          {/* Active fields */}
          {activeFields.map((field) => (
            <FieldRow
              key={field.id}
              field={field}
              onEdit={handleEdit}
              onToggleActive={handleToggleActive}
              onDelete={(id) => setDeleteConfirm(id)}
              getTypeIcon={getTypeIcon}
              getTypeLabel={getTypeLabel}
              deleteConfirm={deleteConfirm}
              onConfirmDelete={handleDelete}
              onCancelDelete={() => setDeleteConfirm(null)}
            />
          ))}

          {/* Inactive fields section */}
          {inactiveFields.length > 0 && showInactive && (
            <>
              <div className="pt-4 pb-2">
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  Inactive Fields ({inactiveFields.length})
                </p>
              </div>
              {inactiveFields.map((field) => (
                <FieldRow
                  key={field.id}
                  field={field}
                  onEdit={handleEdit}
                  onToggleActive={handleToggleActive}
                  onDelete={(id) => setDeleteConfirm(id)}
                  getTypeIcon={getTypeIcon}
                  getTypeLabel={getTypeLabel}
                  deleteConfirm={deleteConfirm}
                  onConfirmDelete={handleDelete}
                  onCancelDelete={() => setDeleteConfirm(null)}
                />
              ))}
            </>
          )}
        </div>
      )}

      {/* Editor modal */}
      <CustomFieldEditor
        isOpen={showEditor}
        onClose={() => {
          setShowEditor(false);
          setEditingField(null);
        }}
        onSave={handleEditorSave}
        field={editingField}
        maxOrder={maxOrder}
      />
    </div>
  );
}

// Field row component
interface FieldRowProps {
  field: CustomFieldDefinition;
  onEdit: (field: CustomFieldDefinition) => void;
  onToggleActive: (field: CustomFieldDefinition) => void;
  onDelete: (id: string) => void;
  getTypeIcon: (type: string) => JSX.Element;
  getTypeLabel: (type: string) => string;
  deleteConfirm: string | null;
  onConfirmDelete: (id: string) => void;
  onCancelDelete: () => void;
}

function FieldRow({
  field,
  onEdit,
  onToggleActive,
  onDelete,
  getTypeIcon,
  getTypeLabel,
  deleteConfirm,
  onConfirmDelete,
  onCancelDelete,
}: FieldRowProps) {
  const isDeleting = deleteConfirm === field.id;

  return (
    <div
      className={`flex items-center gap-3 p-3 rounded-lg border transition-colors
        ${field.isActive
          ? "bg-white dark:bg-dark-bgSecondary border-gray-200 dark:border-dark-border"
          : "bg-gray-50 dark:bg-dark-bg border-gray-100 dark:border-dark-border/50 opacity-60"
        }`}
    >
      {/* Drag handle (for future drag-to-reorder) */}
      <div className="text-gray-300 dark:text-gray-600 cursor-grab">
        <GripVertical className="w-4 h-4" />
      </div>

      {/* Field info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-gray-500 dark:text-gray-400">
            {getTypeIcon(field.type)}
          </span>
          <span className="font-medium text-gray-900 dark:text-white truncate">
            {field.name}
          </span>
          {field.required && (
            <span className="text-xs text-red-500">Required</span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          <code className="px-1 bg-gray-100 dark:bg-dark-bg rounded">
            {field.key}
          </code>
          <span>-</span>
          <span>{getTypeLabel(field.type)}</span>
          {field.options && field.options.length > 0 && (
            <>
              <span>-</span>
              <span>{field.options.length} options</span>
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      {isDeleting ? (
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Deactivate this field?
          </span>
          <button
            onClick={() => onConfirmDelete(field.id)}
            className="px-2 py-1 text-xs bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 rounded hover:bg-red-200 dark:hover:bg-red-900/50"
          >
            Yes
          </button>
          <button
            onClick={onCancelDelete}
            className="px-2 py-1 text-xs bg-gray-100 text-gray-600 dark:bg-dark-bg dark:text-gray-400 rounded hover:bg-gray-200 dark:hover:bg-gray-700"
          >
            No
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <button
            onClick={() => onToggleActive(field)}
            className={`p-1.5 rounded transition-colors ${
              field.isActive
                ? "text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                : "text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg"
            }`}
            title={field.isActive ? "Deactivate" : "Activate"}
          >
            {field.isActive ? (
              <ToggleRight className="w-5 h-5" />
            ) : (
              <ToggleLeft className="w-5 h-5" />
            )}
          </button>
          <button
            onClick={() => onEdit(field)}
            className="p-1.5 text-gray-400 hover:text-brand-primary hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
            title="Edit"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDelete(field.id)}
            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
