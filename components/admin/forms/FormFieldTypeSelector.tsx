import React from "react";
import {
  Type, Mail, Hash, Phone, AlignLeft, Calendar,
  ChevronDown, ListChecks, CheckSquare,
  Upload, Star, PenTool,
  Heading, FileText, Minus,
} from "lucide-react";
import { FormFieldType, FORM_FIELD_TYPE_CONFIGS, FIELD_CATEGORY_LABELS, FieldTypeCategory } from "../../../types/form";

const iconMap: Record<string, React.ElementType> = {
  Type, Mail, Hash, Phone, AlignLeft, Calendar,
  ChevronDown, ListChecks, CheckSquare,
  Upload, Star, PenTool,
  Heading, FileText, Minus,
};

interface FormFieldTypeSelectorProps {
  onSelect: (type: FormFieldType) => void;
  onClose: () => void;
}

export default function FormFieldTypeSelector({ onSelect, onClose }: FormFieldTypeSelectorProps) {
  const categories: FieldTypeCategory[] = ['input', 'selection', 'advanced', 'display'];

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border shadow-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Add Field</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm">
          Cancel
        </button>
      </div>

      <div className="space-y-4">
        {categories.map(category => {
          const fields = FORM_FIELD_TYPE_CONFIGS.filter(f => f.category === category);
          return (
            <div key={category}>
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                {FIELD_CATEGORY_LABELS[category]}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {fields.map(field => {
                  const Icon = iconMap[field.icon] || FileText;
                  return (
                    <button
                      key={field.type}
                      onClick={() => onSelect(field.type)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-left
                               hover:bg-gray-100 dark:hover:bg-dark-bgTertiary transition-colors
                               text-gray-700 dark:text-gray-300"
                    >
                      <Icon className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{field.label}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
