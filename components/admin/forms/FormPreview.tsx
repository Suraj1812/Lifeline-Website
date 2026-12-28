import type { Form } from "../../../types/form";
import { isDisplayField } from "../../../types/form";

interface FormPreviewProps {
  form: Partial<Form>;
}

export default function FormPreview({ form }: FormPreviewProps) {
  const fields = form.fields || [];
  const settings = form.settings;
  const theme = form.theme || { layout: 'single-column', labelPosition: 'top' };
  const isTwoCol = theme.layout === 'two-column';

  const inputClasses = "w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm";

  const renderField = (field: typeof fields[0]) => {
    const showLabel = theme.labelPosition !== 'hidden' && !isDisplayField(field.type);

    switch (field.type) {
      case 'heading':
        const Tag = field.headingLevel || 'h3';
        const sizeClass = Tag === 'h2' ? 'text-xl font-bold' : Tag === 'h3' ? 'text-lg font-semibold' : 'text-base font-medium';
        return <Tag className={`${sizeClass} text-gray-900 dark:text-white`}>{field.content || 'Heading'}</Tag>;

      case 'paragraph':
        return <p className="text-sm text-gray-600 dark:text-gray-400">{field.content || 'Paragraph text'}</p>;

      case 'divider':
        const spacing = field.dividerSpacing === 'sm' ? 'my-2' : field.dividerSpacing === 'lg' ? 'my-6' : 'my-4';
        return <hr className={`${spacing} border-gray-300 dark:border-dark-border ${field.dividerStyle === 'dashed' ? 'border-dashed' : ''}`} />;

      case 'textarea':
        return (
          <div>
            {showLabel && <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}</label>}
            <textarea rows={3} placeholder={field.placeholder || field.label} className={`${inputClasses} resize-none`} disabled />
            {field.helpText && <p className="mt-1 text-xs text-gray-500">{field.helpText}</p>}
          </div>
        );

      case 'dropdown':
        return (
          <div>
            {showLabel && <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}</label>}
            <select className={inputClasses} disabled>
              <option>{field.placeholder || 'Select...'}</option>
              {field.options?.map(o => <option key={o.value}>{o.label}</option>)}
            </select>
            {field.helpText && <p className="mt-1 text-xs text-gray-500">{field.helpText}</p>}
          </div>
        );

      case 'checkbox':
        return (
          <div className="flex items-center gap-2">
            <input type="checkbox" disabled className="w-4 h-4 rounded border-gray-300" />
            <span className="text-sm text-gray-700 dark:text-gray-300">{field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}</span>
          </div>
        );

      case 'rating':
        const scale = field.validation?.ratingScale || 5;
        return (
          <div>
            {showLabel && <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}</label>}
            <div className="flex gap-1">
              {Array.from({ length: scale }, (_, i) => (
                <span key={i} className="text-gray-300 text-lg">&#9733;</span>
              ))}
            </div>
            {field.helpText && <p className="mt-1 text-xs text-gray-500">{field.helpText}</p>}
          </div>
        );

      case 'signature':
        return (
          <div>
            {showLabel && <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}</label>}
            <div className="border-2 border-dashed border-gray-300 dark:border-dark-border rounded-lg h-24 flex items-center justify-center text-gray-400 text-sm">
              Sign here
            </div>
            {field.helpText && <p className="mt-1 text-xs text-gray-500">{field.helpText}</p>}
          </div>
        );

      case 'file':
        return (
          <div>
            {showLabel && <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}</label>}
            <div className="border-2 border-dashed border-gray-300 dark:border-dark-border rounded-lg p-4 text-center text-gray-400 text-sm">
              Drop files here or click to upload
            </div>
            {field.helpText && <p className="mt-1 text-xs text-gray-500">{field.helpText}</p>}
          </div>
        );

      default:
        return (
          <div>
            {showLabel && <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}</label>}
            <input
              type={field.type === 'email' ? 'email' : field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
              placeholder={theme.labelPosition === 'hidden' ? field.label : field.placeholder}
              className={inputClasses}
              disabled
            />
            {field.helpText && <p className="mt-1 text-xs text-gray-500">{field.helpText}</p>}
          </div>
        );
    }
  };

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">{form.name || 'Untitled Form'}</h3>
      {form.description && <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">{form.description}</p>}

      <div className={isTwoCol ? "grid grid-cols-2 gap-4" : "space-y-4"}>
        {fields.map(field => (
          <div key={field.id} className={field.width === 'half' && isTwoCol ? '' : isTwoCol ? 'col-span-2' : ''}>
            {renderField(field)}
          </div>
        ))}
      </div>

      {fields.length > 0 && (
        <button
          disabled
          className="mt-6 w-full px-4 py-2.5 bg-brand-primary text-white rounded-lg font-medium opacity-80"
        >
          {settings?.submitButtonText || 'Submit'}
        </button>
      )}

      {fields.length === 0 && (
        <p className="text-center text-gray-400 py-8 text-sm">Add fields to see a preview</p>
      )}
    </div>
  );
}
