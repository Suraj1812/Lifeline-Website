import type { FormField } from "../../../../types/form";

interface Props {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
}

export default function SignatureFieldEditor({ field, onChange }: Props) {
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
          placeholder="e.g. Sign using your mouse or finger"
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Canvas Width</label>
          <input
            type="number"
            value={field.canvasWidth || 400}
            onChange={e => onChange({ canvasWidth: Number(e.target.value) })}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            min={200}
            max={800}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Canvas Height</label>
          <input
            type="number"
            value={field.canvasHeight || 200}
            onChange={e => onChange({ canvasHeight: Number(e.target.value) })}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            min={100}
            max={400}
          />
        </div>
      </div>
    </div>
  );
}
