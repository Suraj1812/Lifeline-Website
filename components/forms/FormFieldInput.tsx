import { useState } from "react";
import { ChevronDown, Calendar, Phone, Mail, X } from "lucide-react";
import type { FormField } from "../../types/form";
import RatingField from "./RatingField";
import SignaturePad from "./SignaturePad";
import FileUploadField from "./FileUploadField";

interface FormFieldInputProps {
  field: FormField;
  value: any;
  onChange: (value: any) => void;
  error?: string;
  disabled?: boolean;
  labelPosition?: 'top' | 'left' | 'hidden';
}

export default function FormFieldInput({ field, value, onChange, error, disabled, labelPosition = 'top' }: FormFieldInputProps) {
  const [multiSelectOpen, setMultiSelectOpen] = useState(false);

  const baseInputClasses = `w-full px-3 py-2 rounded-lg border
    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
    focus:outline-none focus:ring-2 focus:ring-brand-primary/50
    disabled:opacity-50 disabled:cursor-not-allowed text-sm
    ${error ? "border-red-300 dark:border-red-700" : "border-gray-200 dark:border-dark-border"}`;

  const renderInput = () => {
    switch (field.type) {
      case 'heading': {
        const Tag = field.headingLevel || 'h3';
        const sizeClass = Tag === 'h2' ? 'text-xl font-bold' : Tag === 'h3' ? 'text-lg font-semibold' : 'text-base font-medium';
        return <Tag className={`${sizeClass} text-gray-900 dark:text-white`}>{field.content || ''}</Tag>;
      }

      case 'paragraph':
        return <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{field.content || ''}</p>;

      case 'divider': {
        const spacing = field.dividerSpacing === 'sm' ? 'my-2' : field.dividerSpacing === 'lg' ? 'my-6' : 'my-4';
        return <hr className={`${spacing} border-gray-300 dark:border-dark-border ${field.dividerStyle === 'dashed' ? 'border-dashed' : ''}`} />;
      }

      case 'text':
        return (
          <input
            type="text"
            value={value || ""}
            onChange={e => onChange(e.target.value)}
            placeholder={labelPosition === 'hidden' ? field.label : field.placeholder}
            disabled={disabled}
            className={baseInputClasses}
            minLength={field.validation?.minLength}
            maxLength={field.validation?.maxLength}
          />
        );

      case 'email':
        return (
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="email"
              value={value || ""}
              onChange={e => onChange(e.target.value)}
              placeholder={labelPosition === 'hidden' ? field.label : (field.placeholder || "email@example.com")}
              disabled={disabled}
              className={`${baseInputClasses} pl-10`}
            />
          </div>
        );

      case 'number':
        return (
          <input
            type="number"
            value={value ?? ""}
            onChange={e => onChange(e.target.value === "" ? null : Number(e.target.value))}
            placeholder={labelPosition === 'hidden' ? field.label : field.placeholder}
            disabled={disabled}
            className={baseInputClasses}
            min={field.validation?.min}
            max={field.validation?.max}
            step={field.validation?.step}
          />
        );

      case 'phone':
        return (
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="tel"
              value={value || ""}
              onChange={e => onChange(e.target.value)}
              placeholder={labelPosition === 'hidden' ? field.label : (field.placeholder || "+1 (555) 123-4567")}
              disabled={disabled}
              className={`${baseInputClasses} pl-10`}
            />
          </div>
        );

      case 'textarea':
        return (
          <textarea
            value={value || ""}
            onChange={e => onChange(e.target.value)}
            placeholder={labelPosition === 'hidden' ? field.label : field.placeholder}
            disabled={disabled}
            rows={4}
            className={`${baseInputClasses} resize-none`}
            minLength={field.validation?.minLength}
            maxLength={field.validation?.maxLength}
          />
        );

      case 'date':
        return (
          <div className="relative">
            <input
              type="date"
              value={value || ""}
              onChange={e => onChange(e.target.value)}
              disabled={disabled}
              className={baseInputClasses}
              min={field.validation?.minDate}
              max={field.validation?.maxDate}
            />
          </div>
        );

      case 'dropdown':
        return (
          <div className="relative">
            <select
              value={value || ""}
              onChange={e => onChange(e.target.value)}
              disabled={disabled}
              className={`${baseInputClasses} appearance-none pr-10`}
            >
              <option value="">{field.placeholder || "Select..."}</option>
              {field.options?.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
        );

      case 'multiselect': {
        const selected: string[] = Array.isArray(value) ? value : [];
        return (
          <div className="relative">
            <button
              type="button"
              onClick={() => !disabled && setMultiSelectOpen(!multiSelectOpen)}
              disabled={disabled}
              className={`${baseInputClasses} text-left flex items-center justify-between gap-2`}
            >
              <span className={selected.length === 0 ? "text-gray-400" : ""}>
                {selected.length === 0 ? (field.placeholder || "Select...") : `${selected.length} selected`}
              </span>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </button>
            {selected.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {selected.map(val => {
                  const opt = field.options?.find(o => o.value === val);
                  return (
                    <span key={val} className="inline-flex items-center gap-1 px-2 py-0.5 bg-brand-primary/10 text-brand-primary text-xs rounded-full">
                      {opt?.label || val}
                      <button type="button" onClick={() => onChange(selected.filter(v => v !== val))} className="hover:text-red-500">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            {multiSelectOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-dark-bgSecondary rounded-lg border border-gray-200 dark:border-dark-border shadow-lg z-10 max-h-48 overflow-y-auto">
                {field.options?.map(opt => {
                  const isSelected = selected.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        if (isSelected) onChange(selected.filter(v => v !== opt.value));
                        else onChange([...selected, opt.value]);
                      }}
                      className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-dark-bg flex items-center gap-2
                        ${isSelected ? "bg-brand-primary/5 text-brand-primary" : "text-gray-700 dark:text-gray-300"}`}
                    >
                      <input type="checkbox" checked={isSelected} readOnly className="rounded border-gray-300 text-brand-primary" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case 'checkbox':
        return (
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={value || false}
              onChange={e => onChange(e.target.checked)}
              disabled={disabled}
              className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
            />
          </div>
        );

      case 'rating':
        return (
          <RatingField
            value={value || 0}
            onChange={onChange}
            scale={field.validation?.ratingScale || 5}
            labels={field.ratingLabels}
            disabled={disabled}
          />
        );

      case 'signature':
        return (
          <SignaturePad
            value={value}
            onChange={onChange}
            width={field.canvasWidth}
            height={field.canvasHeight}
            disabled={disabled}
          />
        );

      case 'file':
        return (
          <FileUploadField
            value={value || []}
            onChange={onChange}
            maxFiles={field.validation?.maxFiles}
            maxFileSize={field.validation?.maxFileSize}
            allowedMimeTypes={field.validation?.allowedMimeTypes}
            disabled={disabled}
          />
        );

      default:
        return (
          <input
            type="text"
            value={value || ""}
            onChange={e => onChange(e.target.value)}
            disabled={disabled}
            className={baseInputClasses}
          />
        );
    }
  };

  // Display fields don't have labels
  if (['heading', 'paragraph', 'divider'].includes(field.type)) {
    return <div>{renderInput()}</div>;
  }

  const showLabel = labelPosition !== 'hidden';
  const isLeftLabel = labelPosition === 'left';

  return (
    <div className={isLeftLabel ? "flex items-start gap-4" : "space-y-1"} onClick={() => multiSelectOpen && setMultiSelectOpen(false)}>
      {showLabel && (
        <label className={`block text-sm font-medium text-gray-700 dark:text-gray-300 ${isLeftLabel ? 'w-1/3 pt-2' : 'mb-1'}`}>
          {field.label}
          {field.required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}

      <div className={isLeftLabel ? "flex-1" : ""} onClick={e => e.stopPropagation()}>
        {renderInput()}
      </div>

      {field.helpText && !error && (
        <p className={`text-xs text-gray-500 dark:text-gray-400 ${isLeftLabel ? 'ml-[33.33%] pl-4' : 'mt-1'}`}>
          {field.helpText}
        </p>
      )}

      {error && (
        <p className={`text-xs text-red-500 ${isLeftLabel ? 'ml-[33.33%] pl-4' : 'mt-1'}`}>
          {error}
        </p>
      )}
    </div>
  );
}
