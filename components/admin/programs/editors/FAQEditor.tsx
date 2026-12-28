import React from "react";
import { Plus, Trash2, ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { FAQSection, FAQItem } from "../../../../types/program";

interface FAQEditorProps {
  section: FAQSection;
  onChange: (updates: Partial<FAQSection>) => void;
}

export default function FAQEditor({ section, onChange }: FAQEditorProps) {
  const [expandedIndex, setExpandedIndex] = React.useState<number | null>(null);

  const addFAQ = () => {
    const newFAQ: FAQItem = {
      question: "",
      answer: "",
    };
    onChange({ faqs: [...section.faqs, newFAQ] });
    setExpandedIndex(section.faqs.length);
  };

  const updateFAQ = (index: number, updates: Partial<FAQItem>) => {
    const newFAQs = section.faqs.map((f, i) =>
      i === index ? { ...f, ...updates } : f
    );
    onChange({ faqs: newFAQs });
  };

  const removeFAQ = (index: number) => {
    onChange({ faqs: section.faqs.filter((_, i) => i !== index) });
    if (expandedIndex === index) {
      setExpandedIndex(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          FAQ Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Frequently asked questions displayed as an accordion.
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
          placeholder="Frequently Asked Questions"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Questions ({section.faqs.length})
          </label>
          <button
            onClick={addFAQ}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Question
          </button>
        </div>

        <div className="space-y-2">
          {section.faqs.map((faq, index) => (
            <div
              key={index}
              className="border border-gray-200 dark:border-dark-border rounded-lg overflow-hidden"
            >
              <button
                onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
                className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
              >
                <GripVertical className="w-4 h-4 text-gray-400" />
                <span className="flex-1 text-left text-gray-900 dark:text-white font-medium truncate">
                  {faq.question || `Question ${index + 1}`}
                </span>
                {expandedIndex === index ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </button>

              {expandedIndex === index && (
                <div className="p-3 pt-0 space-y-3 border-t border-gray-200 dark:border-dark-border">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                      Question
                    </label>
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) => updateFAQ(index, { question: e.target.value })}
                      placeholder="What is the program duration?"
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                      Answer
                    </label>
                    <textarea
                      value={faq.answer}
                      onChange={(e) => updateFAQ(index, { answer: e.target.value })}
                      rows={4}
                      placeholder="The program runs for 14 days..."
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white resize-none"
                    />
                  </div>

                  <button
                    onClick={() => removeFAQ(index)}
                    className="text-sm text-red-600 hover:underline"
                  >
                    Remove question
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
