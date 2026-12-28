import type { FormField } from "../../../../types/form";

interface Props {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
}

export default function DividerFieldEditor({ field, onChange }: Props) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Style</label>
        <select
          value={field.dividerStyle || "solid"}
          onChange={e => onChange({ dividerStyle: e.target.value as 'solid' | 'dashed' })}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        >
          <option value="solid">Solid</option>
          <option value="dashed">Dashed</option>
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Spacing</label>
        <select
          value={field.dividerSpacing || "md"}
          onChange={e => onChange({ dividerSpacing: e.target.value as 'sm' | 'md' | 'lg' })}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        >
          <option value="sm">Small</option>
          <option value="md">Medium</option>
          <option value="lg">Large</option>
        </select>
      </div>
      <div className="pt-2">
        <p className="text-xs text-gray-500 dark:text-gray-400">Preview:</p>
        <div className={`${field.dividerSpacing === 'sm' ? 'my-2' : field.dividerSpacing === 'lg' ? 'my-6' : 'my-4'}`}>
          <hr className={`border-gray-300 dark:border-dark-border ${field.dividerStyle === 'dashed' ? 'border-dashed' : ''}`} />
        </div>
      </div>
    </div>
  );
}
