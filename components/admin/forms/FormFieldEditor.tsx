import { isDisplayField } from "../../../types/form";
import type { FormField, FieldWidth } from "../../../types/form";
import TextFieldEditor from "./editors/TextFieldEditor";
import EmailFieldEditor from "./editors/EmailFieldEditor";
import NumberFieldEditor from "./editors/NumberFieldEditor";
import PhoneFieldEditor from "./editors/PhoneFieldEditor";
import TextareaFieldEditor from "./editors/TextareaFieldEditor";
import DateFieldEditor from "./editors/DateFieldEditor";
import DropdownFieldEditor from "./editors/DropdownFieldEditor";
import MultiselectFieldEditor from "./editors/MultiselectFieldEditor";
import CheckboxFieldEditor from "./editors/CheckboxFieldEditor";
import FileFieldEditor from "./editors/FileFieldEditor";
import RatingFieldEditor from "./editors/RatingFieldEditor";
import SignatureFieldEditor from "./editors/SignatureFieldEditor";
import HeadingFieldEditor from "./editors/HeadingFieldEditor";
import ParagraphFieldEditor from "./editors/ParagraphFieldEditor";
import DividerFieldEditor from "./editors/DividerFieldEditor";

interface FormFieldEditorProps {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
}

export default function FormFieldEditor({ field, onChange }: FormFieldEditorProps) {
  const renderTypeEditor = () => {
    const props = { field, onChange };
    switch (field.type) {
      case 'text': return <TextFieldEditor {...props} />;
      case 'email': return <EmailFieldEditor {...props} />;
      case 'number': return <NumberFieldEditor {...props} />;
      case 'phone': return <PhoneFieldEditor {...props} />;
      case 'textarea': return <TextareaFieldEditor {...props} />;
      case 'date': return <DateFieldEditor {...props} />;
      case 'dropdown': return <DropdownFieldEditor {...props} />;
      case 'multiselect': return <MultiselectFieldEditor {...props} />;
      case 'checkbox': return <CheckboxFieldEditor {...props} />;
      case 'file': return <FileFieldEditor {...props} />;
      case 'rating': return <RatingFieldEditor {...props} />;
      case 'signature': return <SignatureFieldEditor {...props} />;
      case 'heading': return <HeadingFieldEditor {...props} />;
      case 'paragraph': return <ParagraphFieldEditor {...props} />;
      case 'divider': return <DividerFieldEditor {...props} />;
      default: return <TextFieldEditor {...props} />;
    }
  };

  const isDisplay = isDisplayField(field.type);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white capitalize">
          {field.type} Field
        </h3>
        <span className="text-xs text-gray-400 font-mono">{field.key}</span>
      </div>

      {/* Type-specific editor */}
      {renderTypeEditor()}

      {/* Common settings (only for non-display fields) */}
      {!isDisplay && (
        <div className="pt-4 border-t border-gray-200 dark:border-dark-border space-y-4">
          <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Settings</h4>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Field Key</label>
            <input
              type="text"
              value={field.key}
              onChange={e => onChange({ key: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') })}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50 font-mono text-sm"
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Used as the data key in submissions</p>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={field.required}
              onChange={e => onChange({ required: e.target.checked })}
              className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">Required</span>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Width</label>
            <div className="flex gap-2">
              {(['full', 'half'] as FieldWidth[]).map(w => (
                <button
                  key={w}
                  onClick={() => onChange({ width: w })}
                  className={`flex-1 px-3 py-2 rounded-lg border text-sm font-medium transition-colors
                    ${field.width === w
                      ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                      : 'border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-400 hover:border-gray-300'
                    }`}
                >
                  {w === 'full' ? 'Full Width' : 'Half Width'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
