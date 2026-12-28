import type { FormField } from "../../../../types/form";

interface Props {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
}

export default function ParagraphFieldEditor({ field, onChange }: Props) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Content</label>
        <textarea
          value={field.content || ""}
          onChange={e => onChange({ content: e.target.value, label: 'Paragraph' })}
          rows={4}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none"
          placeholder="Enter informational text to display on the form..."
        />
      </div>
    </div>
  );
}
