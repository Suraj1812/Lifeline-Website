/**
 * CustomFieldInput Component
 * Dynamic input component that renders the appropriate input based on field type
 */
import { useState } from "react";
import {
  Calendar,
  ChevronDown,
  Link as LinkIcon,
  Phone,
  Mail,
  X,
} from "lucide-react";
import type { CustomFieldDefinition } from "../../../types/customField";
import { COUNTRIES } from "@/constants/countries";
import { uploadFile, uploadImage } from "../../../services/firebaseStorage";

/** Parse a human-readable filename out of a (Firebase Storage) download URL. */
function fileNameFromUrl(url: string): string {
  try {
    const path = decodeURIComponent(new URL(url).pathname);
    return path.split("/").pop() || "View file";
  } catch {
    return "View file";
  }
}

interface CustomFieldInputProps {
  field: CustomFieldDefinition;
  value: any;
  onChange: (value: any) => void;
  error?: string;
  disabled?: boolean;
}

export default function CustomFieldInput({
  field,
  value,
  onChange,
  error,
  disabled = false,
}: CustomFieldInputProps) {
  const [multiSelectOpen, setMultiSelectOpen] = useState(false);
  const [newListItem, setNewListItem] = useState("");
  const [uploading, setUploading] = useState(false);

  const baseInputClasses = `w-full px-3 py-2 rounded-lg border
    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
    focus:outline-none focus:ring-2 focus:ring-brand-primary/50
    disabled:opacity-50 disabled:cursor-not-allowed
    ${error ? "border-red-300 dark:border-red-700" : "border-gray-200 dark:border-dark-border"}`;

  const renderInput = () => {
    switch (field.type) {
      case "text":
        return (
          <input
            type="text"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder}
            disabled={disabled}
            className={baseInputClasses}
            minLength={field.validation?.minLength}
            maxLength={field.validation?.maxLength}
          />
        );

      case "textarea":
        return (
          <textarea
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder}
            disabled={disabled}
            rows={3}
            className={`${baseInputClasses} resize-none`}
            minLength={field.validation?.minLength}
            maxLength={field.validation?.maxLength}
          />
        );

      case "number":
        return (
          <input
            type="number"
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
            placeholder={field.placeholder}
            disabled={disabled}
            className={baseInputClasses}
            min={field.validation?.min}
            max={field.validation?.max}
          />
        );

      case "date":
        return (
          <div className="relative">
            <input
              type="date"
              value={value || ""}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              className={baseInputClasses}
            />
            <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
        );

      case "dropdown":
        return (
          <div className="relative">
            <select
              value={value || ""}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              className={`${baseInputClasses} appearance-none pr-10`}
            >
              <option value="">{field.placeholder || "Select..."}</option>
              {field.options?.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
        );

      case "multiselect":
        const selectedValues: string[] = Array.isArray(value) ? value : [];
        return (
          <div className="relative">
            <button
              type="button"
              onClick={() => !disabled && setMultiSelectOpen(!multiSelectOpen)}
              disabled={disabled}
              className={`${baseInputClasses} text-left flex items-center justify-between gap-2`}
            >
              <span className={selectedValues.length === 0 ? "text-gray-400" : ""}>
                {selectedValues.length === 0
                  ? field.placeholder || "Select..."
                  : `${selectedValues.length} selected`}
              </span>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </button>

            {/* Selected tags */}
            {selectedValues.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {selectedValues.map((val) => (
                  <span
                    key={val}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-brand-primary/10 text-brand-primary text-xs rounded-full"
                  >
                    {val}
                    <button
                      type="button"
                      onClick={() => onChange(selectedValues.filter((v) => v !== val))}
                      className="hover:text-red-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Dropdown */}
            {multiSelectOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-dark-bgSecondary rounded-lg border border-gray-200 dark:border-dark-border shadow-lg z-10 max-h-48 overflow-y-auto">
                {field.options?.map((option) => {
                  const isSelected = selectedValues.includes(option);
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          onChange(selectedValues.filter((v) => v !== option));
                        } else {
                          onChange([...selectedValues, option]);
                        }
                      }}
                      className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-dark-bg flex items-center gap-2
                        ${isSelected ? "bg-brand-primary/5 text-brand-primary" : "text-gray-700 dark:text-gray-300"}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        readOnly
                        className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                      />
                      {option}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );

      case "checkbox":
        return (
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={value || false}
              onChange={(e) => onChange(e.target.checked)}
              disabled={disabled}
              className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
            />
            {field.placeholder && (
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {field.placeholder}
              </span>
            )}
          </div>
        );

      case "url":
        return (
          <div className="relative">
            <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="url"
              value={value || ""}
              onChange={(e) => onChange(e.target.value)}
              placeholder={field.placeholder || "https://example.com"}
              disabled={disabled}
              className={`${baseInputClasses} pl-10`}
            />
          </div>
        );

      case "phone":
        return (
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="tel"
              value={value || ""}
              onChange={(e) => onChange(e.target.value)}
              placeholder={field.placeholder || "+1 (555) 123-4567"}
              disabled={disabled}
              className={`${baseInputClasses} pl-10`}
            />
          </div>
        );

      case "email":
        return (
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="email"
              value={value || ""}
              onChange={(e) => onChange(e.target.value)}
              placeholder={field.placeholder || "email@example.com"}
              disabled={disabled}
              className={`${baseInputClasses} pl-10`}
            />
          </div>
        );

      case "listselection": {
        const listValues: string[] = Array.isArray(value) ? value : [];
        const addItem = () => {
          const trimmed = newListItem.trim();
          if (!trimmed) return;
          onChange([...listValues, trimmed]);
          setNewListItem("");
        };
        return (
          <div className="space-y-2">
            {/* Existing items */}
            {listValues.length > 0 && (
              <div className="space-y-1">
                {listValues.map((item, idx) => (
                  <div
                    key={`${item}-${idx}`}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg
                      border border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg"
                  >
                    <span className="flex-1 text-sm text-gray-900 dark:text-white truncate">
                      {item}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChange(listValues.filter((_, i) => i !== idx))}
                      disabled={disabled}
                      className="text-gray-400 hover:text-red-500 disabled:opacity-50"
                      title="Remove"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {/* Add row */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newListItem}
                onChange={(e) => setNewListItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addItem();
                  }
                }}
                placeholder={field.placeholder || "Add an item..."}
                disabled={disabled}
                className={baseInputClasses}
              />
              <button
                type="button"
                onClick={addItem}
                disabled={disabled || !newListItem.trim()}
                className="px-3 py-2 bg-brand-primary text-white rounded-lg text-sm font-medium
                  hover:bg-opacity-90 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                + ADD
              </button>
            </div>
          </div>
        );
      }

      case "datetime":
        return (
          <div className="relative">
            <input
              type="datetime-local"
              value={value ? String(value).slice(0, 16) : ""}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              className={baseInputClasses}
            />
            <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
        );

      case "country":
        return (
          <div className="relative">
            <select
              value={value || ""}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              className={`${baseInputClasses} appearance-none pr-10`}
            >
              <option value="">{field.placeholder || "Select country..."}</option>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
        );

      case "color":
        return (
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={value ? String(value) : "#000000"}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              className="h-9 w-14 rounded border border-gray-200 dark:border-dark-border bg-transparent cursor-pointer disabled:opacity-50"
            />
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {value ? String(value) : "#000000"}
            </span>
          </div>
        );

      case "file":
      case "image": {
        const isImage = field.type === "image";
        const url = value ? String(value) : "";
        return (
          <div className="space-y-2">
            {url &&
              (isImage ? (
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <img
                    src={url}
                    alt=""
                    className="max-h-[120px] rounded-lg border border-gray-200 dark:border-dark-border"
                  />
                </a>
              ) : (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-sm text-brand-primary hover:underline break-all"
                >
                  {fileNameFromUrl(url)}
                </a>
              ))}
            <label
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm cursor-pointer
                border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300
                hover:bg-gray-50 dark:hover:bg-dark-bg
                ${disabled || uploading ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              {uploading ? "Uploading…" : url ? "Replace" : isImage ? "Upload image" : "Upload file"}
              <input
                type="file"
                accept={isImage ? "image/*" : undefined}
                className="hidden"
                disabled={disabled || uploading}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  try {
                    const downloadURL = isImage
                      ? await uploadImage(file, "crm/custom-fields")
                      : await uploadFile(file, "crm/custom-fields");
                    onChange(downloadURL);
                  } catch (err) {
                    console.error("Custom-field upload failed:", err);
                  } finally {
                    setUploading(false);
                    e.target.value = "";
                  }
                }}
              />
            </label>
          </div>
        );
      }

      default:
        return (
          <input
            type="text"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder}
            disabled={disabled}
            className={baseInputClasses}
          />
        );
    }
  };

  // Close multiselect on outside click
  const handleClickOutside = () => {
    if (multiSelectOpen) {
      setMultiSelectOpen(false);
    }
  };

  return (
    <div className="space-y-1" onClick={handleClickOutside}>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        {field.name}
        {field.required && <span className="text-red-500 ml-1">*</span>}
      </label>

      <div onClick={(e) => e.stopPropagation()}>
        {renderInput()}
      </div>

      {field.helpText && !error && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {field.helpText}
        </p>
      )}

      {error && (
        <p className="text-xs text-red-500 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
