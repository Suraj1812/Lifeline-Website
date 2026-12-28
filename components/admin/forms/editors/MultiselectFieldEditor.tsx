import { Plus, Trash2, GripVertical } from "lucide-react";
import type { FormField, FormFieldOption } from "../../../../types/form";

interface Props {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
}

export default function MultiselectFieldEditor({ field, onChange }: Props) {
  const options = field.options || [];

  const addOption = () => {
    const newOption: FormFieldOption = {
      label: `Option ${options.length + 1}`,
      value: `option_${options.length + 1}`,
    };
    onChange({ options: [...options, newOption] });
  };

  const updateOption = (index: number, updates: Partial<FormFieldOption>) => {
    const updated = options.map((opt, i) => i === index ? { ...opt, ...updates } : opt);
    onChange({ options: updated });
  };

  const removeOption = (index: number) => {
    onChange({ options: options.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Label</label>
        <input
          type="text"
          value={field.label}
          onChange={e => onChange({ label: e.target.value })}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Help Text</label>
        <input
          type="text"
          value={field.helpText || ""}
          onChange={e => onChange({ helpText: e.target.value })}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Min Selections</label>
          <input
            type="number"
            value={field.validation?.minSelections ?? ""}
            onChange={e => onChange({ validation: { ...field.validation, minSelections: e.target.value ? Number(e.target.value) : undefined } })}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            min={0}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Max Selections</label>
          <input
            type="number"
            value={field.validation?.maxSelections ?? ""}
            onChange={e => onChange({ validation: { ...field.validation, maxSelections: e.target.value ? Number(e.target.value) : undefined } })}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            min={0}
          />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Options</label>
        <div className="space-y-2">
          {options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <GripVertical className="w-4 h-4 text-gray-300 flex-shrink-0" />
              <input
                type="text"
                value={option.label}
                onChange={e => {
                  const label = e.target.value;
                  const value = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
                  updateOption(index, { label, value });
                }}
                placeholder="Option label"
                className="flex-1 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              />
              <button onClick={() => removeOption(index)} className="p-1.5 text-gray-400 hover:text-red-500 rounded hover:bg-red-50 dark:hover:bg-red-900/20">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
        <button onClick={addOption} className="mt-2 flex items-center gap-1.5 text-sm text-brand-primary hover:text-brand-primary/80">
          <Plus className="w-4 h-4" />
          Add option
        </button>
      </div>
    </div>
  );
}
