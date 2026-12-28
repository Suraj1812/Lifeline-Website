import React from "react";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { OutcomesSection } from "../../../../types/program";

interface OutcomesEditorProps {
  section: OutcomesSection;
  onChange: (updates: Partial<OutcomesSection>) => void;
}

export default function OutcomesEditor({ section, onChange }: OutcomesEditorProps) {
  const addOutcome = () => {
    onChange({ outcomes: [...section.outcomes, ""] });
  };

  const updateOutcome = (index: number, value: string) => {
    const newOutcomes = section.outcomes.map((o, i) => (i === index ? value : o));
    onChange({ outcomes: newOutcomes });
  };

  const removeOutcome = (index: number) => {
    onChange({ outcomes: section.outcomes.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Outcomes Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Display expected outcomes with optional lead capture form.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Heading
        </label>
        <input
          type="text"
          value={section.heading || ""}
          onChange={(e) => onChange({ heading: e.target.value })}
          placeholder="Expected Outcomes"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Outcomes ({section.outcomes.length})
          </label>
          <button
            onClick={addOutcome}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Outcome
          </button>
        </div>

        <div className="space-y-2">
          {section.outcomes.map((outcome, index) => (
            <div key={index} className="flex items-center gap-2">
              <GripVertical className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <input
                type="text"
                value={outcome}
                onChange={(e) => updateOutcome(index, e.target.value)}
                placeholder="Enter outcome..."
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
              <button
                onClick={() => removeOutcome(index)}
                className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-3 pt-2">
        <input
          type="checkbox"
          checked={section.showLeadForm}
          onChange={(e) => onChange({ showLeadForm: e.target.checked })}
          className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                   text-brand-primary focus:ring-brand-primary"
        />
        <span className="text-gray-700 dark:text-gray-300">Show lead capture form</span>
        <span className="text-sm text-gray-500 dark:text-gray-400">
          ("Ready to Transform?" form)
        </span>
      </label>
    </div>
  );
}
