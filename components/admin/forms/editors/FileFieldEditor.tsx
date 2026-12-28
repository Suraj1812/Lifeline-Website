import type { FormField } from "../../../../types/form";

interface Props {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
}

export default function FileFieldEditor({ field, onChange }: Props) {
  const maxSizeMB = field.validation?.maxFileSize ? field.validation.maxFileSize / (1024 * 1024) : 10;
  const mimeTypes = field.validation?.allowedMimeTypes?.join(', ') || '';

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
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Max File Size (MB)</label>
        <input
          type="number"
          value={maxSizeMB}
          onChange={e => onChange({ validation: { ...field.validation, maxFileSize: Number(e.target.value) * 1024 * 1024 } })}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
          min={1}
          max={50}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Max Files</label>
        <input
          type="number"
          value={field.validation?.maxFiles ?? 1}
          onChange={e => onChange({ validation: { ...field.validation, maxFiles: Number(e.target.value) } })}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
          min={1}
          max={10}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Allowed File Types</label>
        <input
          type="text"
          value={mimeTypes}
          onChange={e => {
            const types = e.target.value.split(',').map(t => t.trim()).filter(Boolean);
            onChange({ validation: { ...field.validation, allowedMimeTypes: types.length > 0 ? types : undefined } });
          }}
          placeholder="e.g. image/png, image/jpeg, application/pdf"
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Comma-separated MIME types. Leave empty to allow all.</p>
      </div>
    </div>
  );
}
