/**
 * Template Variable Helper Component
 * Shows available variables with click-to-insert functionality
 * Also provides test value inputs for preview
 */
import { useState } from "react";
import { ChevronDown, ChevronUp, Copy, Check, HelpCircle } from "lucide-react";
import { TEMPLATE_VARIABLES, type TemplateVariable } from "../../../types/emailTemplate";

interface TemplateVariableHelperProps {
  onInsert: (variable: string) => void;
  testValues: Record<string, string>;
  onTestValueChange: (key: string, value: string) => void;
  compact?: boolean;
}

export default function TemplateVariableHelper({
  onInsert,
  testValues,
  onTestValueChange,
  compact = false,
}: TemplateVariableHelperProps) {
  const [copiedVar, setCopiedVar] = useState<string | null>(null);
  const [showTestValues, setShowTestValues] = useState(!compact);

  const handleInsert = (variable: TemplateVariable) => {
    onInsert(`{{${variable.key}}}`);
    setCopiedVar(variable.key);
    setTimeout(() => setCopiedVar(null), 1500);
  };

  const handleCopy = (variable: TemplateVariable) => {
    navigator.clipboard.writeText(`{{${variable.key}}}`);
    setCopiedVar(variable.key);
    setTimeout(() => setCopiedVar(null), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Variables Section */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Available Variables
          </span>
          <div className="group relative">
            <HelpCircle className="w-3.5 h-3.5 text-gray-400 cursor-help" />
            <div className="absolute left-0 bottom-full mb-2 w-64 p-2 bg-gray-900 text-white text-xs rounded-lg
              opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
              Click a variable to insert it at the cursor position, or copy it to clipboard.
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {TEMPLATE_VARIABLES.map((variable) => (
            <button
              key={variable.key}
              onClick={() => handleInsert(variable)}
              className="group relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg
                bg-brand-primary/10 text-brand-primary text-sm font-mono
                hover:bg-brand-primary/20 transition-colors"
              title={variable.description}
            >
              <span>{"{{" + variable.key + "}}"}</span>
              {copiedVar === variable.key ? (
                <Check className="w-3 h-3 text-green-600" />
              ) : (
                <Copy
                  className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopy(variable);
                  }}
                />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Test Values Section */}
      <div>
        <button
          onClick={() => setShowTestValues(!showTestValues)}
          className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
        >
          <span>Test Values</span>
          {showTestValues ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>

        {showTestValues && (
          <div className="grid grid-cols-2 gap-3">
            {TEMPLATE_VARIABLES.map((variable) => (
              <div key={variable.key}>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  {variable.label}
                </label>
                <input
                  type="text"
                  value={testValues[variable.key] || ""}
                  onChange={(e) => onTestValueChange(variable.key, e.target.value)}
                  placeholder={variable.example}
                  className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Simple inline variable button for use in toolbars
interface InlineVariableButtonProps {
  onInsert: (variable: string) => void;
}

export function InlineVariableButton({ onInsert }: InlineVariableButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300
          bg-gray-100 dark:bg-dark-bg hover:bg-gray-200 dark:hover:bg-dark-border
          rounded-lg transition-colors flex items-center gap-1"
      >
        <span>+Variable</span>
        {isOpen ? (
          <ChevronUp className="w-4 h-4" />
        ) : (
          <ChevronDown className="w-4 h-4" />
        )}
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />

          {/* Dropdown */}
          <div className="absolute right-0 top-full mt-1 w-64 p-2 bg-white dark:bg-dark-bgSecondary
            rounded-lg shadow-lg border border-gray-200 dark:border-dark-border z-20">
            <div className="text-xs text-gray-500 dark:text-gray-400 mb-2 px-2">
              Click to insert
            </div>
            <div className="space-y-1">
              {TEMPLATE_VARIABLES.map((variable) => (
                <button
                  key={variable.key}
                  onClick={() => {
                    onInsert(`{{${variable.key}}}`);
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded
                    hover:bg-gray-100 dark:hover:bg-dark-bg transition-colors text-left"
                >
                  <div>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      {variable.label}
                    </span>
                    <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                      {variable.description}
                    </span>
                  </div>
                  <code className="text-xs text-brand-primary font-mono">
                    {"{{" + variable.key + "}}"}
                  </code>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
