import type { FormField } from "../../../../types/form";

interface Props {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
}

export default function PhoneFieldEditor({ field, onChange }: Props) {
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
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Placeholder</label>
        <input
          type="text"
          value={field.placeholder || ""}
          onChange={e => onChange({ placeholder: e.target.value })}
          placeholder="e.g. +1 (555) 123-4567"
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Help Text</label>
        <input
          type="text"
          value={field.helpText || ""}
          onChange={e => onChange({ helpText: e.target.value })}
          placeholder="e.g. Include country code"
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        />
      </div>
    </div>
  );
}
