import type { FormField } from "../../../../types/form";

interface Props {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
}

export default function HeadingFieldEditor({ field, onChange }: Props) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Heading Text</label>
        <input
          type="text"
          value={field.content || ""}
          onChange={e => onChange({ content: e.target.value, label: e.target.value })}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Heading Level</label>
        <select
          value={field.headingLevel || "h3"}
          onChange={e => onChange({ headingLevel: e.target.value as 'h2' | 'h3' | 'h4' })}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        >
          <option value="h2">H2 - Large</option>
          <option value="h3">H3 - Medium</option>
          <option value="h4">H4 - Small</option>
        </select>
      </div>
    </div>
  );
}
