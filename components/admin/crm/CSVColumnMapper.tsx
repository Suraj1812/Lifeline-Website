/**
 * CSVColumnMapper Component
 * UI for mapping CSV columns to lead fields
 */
import React, { useState } from "react";
import { ChevronDown, Check, X, AlertCircle, Plus, Loader2 } from "lucide-react";
import type { ColumnMapping, LeadFieldMapping } from "../../../types/csvImport";
import type { CustomFieldType } from "../../../types/customField";

// Simple field types for quick inline creation (no options configuration needed)
const INLINE_FIELD_TYPES: { value: CustomFieldType; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "checkbox", label: "Checkbox" },
  { value: "textarea", label: "Text Area" },
];

interface CSVColumnMapperProps {
  mappings: ColumnMapping[];
  fieldMappings: LeadFieldMapping[];
  onMappingChange: (index: number, mappedTo: string | null) => void;
  onCreateField?: (name: string, type: CustomFieldType, columnIndex: number) => Promise<void>;
  onCreateAllFields?: () => Promise<void>;
  previewData?: string[][]; // First few rows for preview
}

export default function CSVColumnMapper({
  mappings,
  fieldMappings,
  onMappingChange,
  onCreateField,
  onCreateAllFields,
  previewData = [],
}: CSVColumnMapperProps) {
  // State for inline field creation
  const [creatingFieldForIndex, setCreatingFieldForIndex] = useState<number | null>(null);
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldType, setNewFieldType] = useState<CustomFieldType>("text");
  const [isCreating, setIsCreating] = useState(false);
  const [isCreatingAll, setIsCreatingAll] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Handle dropdown change - check for create new action
  const handleSelectChange = (index: number, value: string) => {
    if (value === "__create_new__") {
      // Pre-populate field name from CSV column header
      setNewFieldName(mappings[index].csvColumn);
      setNewFieldType("text");
      setCreateError(null);
      setCreatingFieldForIndex(index);
    } else {
      onMappingChange(index, value || null);
    }
  };

  // Handle cancel create
  const handleCancelCreate = () => {
    setCreatingFieldForIndex(null);
    setNewFieldName("");
    setNewFieldType("text");
    setCreateError(null);
  };

  // Handle create field
  const handleCreateField = async () => {
    if (!onCreateField || creatingFieldForIndex === null) return;

    const trimmedName = newFieldName.trim();
    if (!trimmedName) {
      setCreateError("Field name is required");
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      await onCreateField(trimmedName, newFieldType, creatingFieldForIndex);
      handleCancelCreate();
    } catch (err: any) {
      setCreateError(err.message || "Failed to create field");
    } finally {
      setIsCreating(false);
    }
  };

  // Track which fields have been mapped
  const mappedFields = new Set(
    mappings.map((m) => m.mappedTo).filter((m) => m !== null)
  );

  // Identify required fields that haven't been mapped
  const unmappedRequired = fieldMappings
    .filter((f) => f.required && !mappedFields.has(f.key))
    .map((f) => f.label);

  return (
    <div className="space-y-4">
      {/* Warning for unmapped required fields */}
      {unmappedRequired.length > 0 && (
        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg flex items-start gap-2">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              Required fields not mapped
            </p>
            <p className="text-sm text-amber-700 dark:text-amber-400">
              {unmappedRequired.join(", ")}
            </p>
          </div>
        </div>
      )}

      {/* Create All as New Fields button */}
      {onCreateAllFields && mappings.filter((m) => !m.mappedTo).length > 0 && (
        <div>
          <button
            onClick={async () => {
              setIsCreatingAll(true);
              try {
                await onCreateAllFields();
              } finally {
                setIsCreatingAll(false);
              }
            }}
            disabled={isCreatingAll}
            className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
              text-sm font-medium text-gray-700 dark:text-gray-300
              hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors
              disabled:opacity-50 flex items-center gap-2"
          >
            {isCreatingAll ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating fields...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Create All as New Fields ({mappings.filter((m) => !m.mappedTo).length} unmapped columns)
              </>
            )}
          </button>
        </div>
      )}

      {/* Mapping table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-dark-border">
              <th className="text-left py-2 px-3 font-medium text-gray-700 dark:text-gray-300">
                CSV Column
              </th>
              <th className="text-left py-2 px-3 font-medium text-gray-700 dark:text-gray-300">
                Maps To
              </th>
              <th className="text-left py-2 px-3 font-medium text-gray-700 dark:text-gray-300">
                Preview
              </th>
            </tr>
          </thead>
          <tbody>
            {mappings.map((mapping, index) => {
              const mappedField = fieldMappings.find(
                (f) => f.key === mapping.mappedTo
              );
              const isRequired = mappedField?.required;
              const isMapped = mapping.mappedTo !== null;

              // Get preview value from first data row
              const previewValue = previewData[0]?.[index] || "";

              return (
                <React.Fragment key={index}>
                <tr
                  className="border-b border-gray-100 dark:border-dark-border/50"
                >
                  <td className="py-2 px-3">
                    <span className="font-mono text-gray-900 dark:text-white">
                      {mapping.csvColumn}
                    </span>
                  </td>
                  <td className="py-2 px-3">
                    <div className="relative">
                      <select
                        value={mapping.mappedTo || ""}
                        onChange={(e) => handleSelectChange(index, e.target.value)}
                        className={`w-full px-3 py-1.5 pr-8 rounded border appearance-none
                          bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                          focus:outline-none focus:ring-2 focus:ring-brand-primary/50
                          ${isMapped
                            ? "border-green-300 dark:border-green-700"
                            : "border-gray-200 dark:border-dark-border"
                          }`}
                      >
                        <option value="">-- Skip this column --</option>
                        <optgroup label="Required Fields">
                          {fieldMappings
                            .filter((f) => f.required)
                            .map((field) => (
                              <option
                                key={field.key}
                                value={field.key}
                                disabled={
                                  mappedFields.has(field.key) &&
                                  mapping.mappedTo !== field.key
                                }
                              >
                                {field.label}
                                {mappedFields.has(field.key) &&
                                mapping.mappedTo !== field.key
                                  ? " (already mapped)"
                                  : ""}
                              </option>
                            ))}
                        </optgroup>
                        <optgroup label="Optional Fields">
                          {fieldMappings
                            .filter((f) => !f.required && !f.isCustomField)
                            .map((field) => (
                              <option
                                key={field.key}
                                value={field.key}
                                disabled={
                                  mappedFields.has(field.key) &&
                                  mapping.mappedTo !== field.key
                                }
                              >
                                {field.label}
                                {mappedFields.has(field.key) &&
                                mapping.mappedTo !== field.key
                                  ? " (already mapped)"
                                  : ""}
                              </option>
                            ))}
                        </optgroup>
                        {fieldMappings.some((f) => f.isCustomField) && (
                          <optgroup label="Custom Fields">
                            {fieldMappings
                              .filter((f) => f.isCustomField)
                              .map((field) => (
                                <option
                                  key={field.key}
                                  value={field.key}
                                  disabled={
                                    mappedFields.has(field.key) &&
                                    mapping.mappedTo !== field.key
                                  }
                                >
                                  {field.label}
                                  {mappedFields.has(field.key) &&
                                  mapping.mappedTo !== field.key
                                    ? " (already mapped)"
                                    : ""}
                                </option>
                              ))}
                          </optgroup>
                        )}
                        {onCreateField && (
                          <option value="__create_new__">+ Create New Field</option>
                        )}
                      </select>
                      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    </div>
                  </td>
                  <td className="py-2 px-3">
                    <span className="text-gray-500 dark:text-gray-400 truncate block max-w-[200px]">
                      {previewValue || <span className="italic">empty</span>}
                    </span>
                  </td>
                </tr>
                {/* Inline field creation form */}
                {creatingFieldForIndex === index && (
                  <tr className="bg-blue-50 dark:bg-blue-900/20">
                    <td colSpan={3} className="py-3 px-3">
                      <div className="flex items-start gap-3">
                        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                          <Plus className="w-4 h-4" />
                          <span className="text-sm font-medium">Create Custom Field</span>
                        </div>
                        <div className="flex-1 flex flex-wrap items-center gap-3">
                          <div className="flex-1 min-w-[180px]">
                            <input
                              type="text"
                              value={newFieldName}
                              onChange={(e) => setNewFieldName(e.target.value)}
                              placeholder="Field name"
                              autoFocus
                              className={`w-full px-3 py-1.5 rounded border text-sm
                                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                focus:outline-none focus:ring-2 focus:ring-brand-primary/50
                                ${createError ? "border-red-300 dark:border-red-700" : "border-gray-200 dark:border-dark-border"}`}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleCreateField();
                                if (e.key === "Escape") handleCancelCreate();
                              }}
                            />
                          </div>
                          <div className="relative min-w-[120px]">
                            <select
                              value={newFieldType}
                              onChange={(e) => setNewFieldType(e.target.value as CustomFieldType)}
                              className="w-full px-3 py-1.5 pr-8 rounded border text-sm appearance-none
                                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                border-gray-200 dark:border-dark-border
                                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                            >
                              {INLINE_FIELD_TYPES.map((type) => (
                                <option key={type.value} value={type.value}>
                                  {type.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={handleCancelCreate}
                              disabled={isCreating}
                              className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400
                                hover:bg-gray-100 dark:hover:bg-dark-bg rounded transition-colors"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={handleCreateField}
                              disabled={isCreating || !newFieldName.trim()}
                              className="px-3 py-1.5 text-sm bg-brand-primary text-white rounded
                                hover:bg-opacity-90 disabled:opacity-50 transition-colors
                                flex items-center gap-1"
                            >
                              {isCreating ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  Creating...
                                </>
                              ) : (
                                "Create"
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                      {createError && (
                        <div className="mt-2 text-sm text-red-600 dark:text-red-400 flex items-center gap-1">
                          <AlertCircle className="w-4 h-4" />
                          {createError}
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
        <span className="flex items-center gap-1">
          <Check className="w-4 h-4 text-green-500" />
          {mappings.filter((m) => m.mappedTo).length} mapped
        </span>
        <span className="flex items-center gap-1">
          <X className="w-4 h-4 text-gray-400" />
          {mappings.filter((m) => !m.mappedTo).length} skipped
        </span>
      </div>
    </div>
  );
}
