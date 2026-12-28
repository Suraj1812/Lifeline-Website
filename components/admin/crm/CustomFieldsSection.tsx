/**
 * CustomFieldsSection Component
 * Displays and allows editing of custom fields on lead detail page
 */
import { useState, useEffect } from "react";
import { Edit, Save, X, Settings, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { firestoreCustomFieldsApi } from "../../../services/firestoreCustomFields";
import { firestoreLeadsApi } from "../../../services/firestoreLeads";
import type { CustomFieldDefinition } from "../../../types/customField";
import type { Lead } from "../../../types/lead";
import CustomFieldInput from "./CustomFieldInput";

interface CustomFieldsSectionProps {
  lead: Lead;
  onUpdate: () => void;
}

export default function CustomFieldsSection({ lead, onUpdate }: CustomFieldsSectionProps) {
  const [fields, setFields] = useState<CustomFieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editValues, setEditValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    loadFields();
  }, []);

  const loadFields = async () => {
    try {
      setLoading(true);
      const data = await firestoreCustomFieldsApi.listActive();
      setFields(data);
      // Initialize edit values with current lead custom fields
      setEditValues(lead.customFields || {});
    } catch (error) {
      console.error("Error loading custom fields:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setErrors({});

    try {
      setSaving(true);
      await firestoreLeadsApi.update(lead.id, {
        customFields: editValues,
      });
      onUpdate();
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving custom fields:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditValues(lead.customFields || {});
    setErrors({});
    setIsEditing(false);
  };

  const handleFieldChange = (key: string, value: any) => {
    setEditValues((prev) => ({
      ...prev,
      [key]: value,
    }));
    // Clear error when field is changed
    if (errors[key]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[key];
        return newErrors;
      });
    }
  };

  const formatDisplayValue = (field: CustomFieldDefinition, value: any): string => {
    if (value === undefined || value === null || value === "") {
      return "-";
    }

    switch (field.type) {
      case "checkbox":
        return value ? "Yes" : "No";
      case "multiselect":
        return Array.isArray(value) ? value.join(", ") : String(value);
      case "date":
        try {
          return new Date(value).toLocaleDateString();
        } catch {
          return String(value);
        }
      case "url":
        return value;
      default:
        return String(value);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 dark:bg-dark-bg rounded w-1/3 mb-4"></div>
          <div className="space-y-3">
            <div className="h-4 bg-gray-200 dark:bg-dark-bg rounded w-full"></div>
            <div className="h-4 bg-gray-200 dark:bg-dark-bg rounded w-2/3"></div>
          </div>
        </div>
      </div>
    );
  }

  // Don't render if no custom fields are defined
  if (fields.length === 0) {
    return (
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900 dark:text-white">Custom Fields</h2>
          <Link
            to="/admin/crm/settings"
            className="text-sm text-brand-primary hover:underline flex items-center gap-1"
          >
            <Settings className="w-4 h-4" />
            Configure
          </Link>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          No custom fields have been configured yet.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-gray-900 dark:text-white">Custom Fields</h2>
        <div className="flex items-center gap-2">
          {isEditing ? (
            <>
              <button
                onClick={handleCancel}
                disabled={saving}
                className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg flex items-center gap-1"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-3 py-1.5 text-sm bg-brand-primary text-white hover:bg-opacity-90 rounded-lg flex items-center gap-1 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save"}
              </button>
            </>
          ) : (
            <>
              <Link
                to="/admin/crm/settings"
                className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                title="Configure Custom Fields"
              >
                <Settings className="w-4 h-4" />
              </Link>
              <button
                onClick={() => setIsEditing(true)}
                className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg flex items-center gap-1"
              >
                <Edit className="w-4 h-4" />
                Edit
              </button>
            </>
          )}
        </div>
      </div>

      {/* Fields */}
      {isEditing ? (
        <div className="space-y-4">
          {fields.map((field) => (
            <CustomFieldInput
              key={field.id}
              field={field}
              value={editValues[field.key]}
              onChange={(value) => handleFieldChange(field.key, value)}
              error={errors[field.key]}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {fields.map((field) => {
            const value = lead.customFields?.[field.key];
            const displayValue = formatDisplayValue(field, value);

            return (
              <div key={field.id} className="flex justify-between items-start">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {field.name}
                  {field.required && <span className="text-red-500 ml-0.5">*</span>}
                </span>
                <span className="text-sm text-gray-900 dark:text-white text-right max-w-[60%]">
                  {field.type === "url" && value ? (
                    <a
                      href={value}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-primary hover:underline flex items-center gap-1"
                    >
                      Visit
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    displayValue
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
