import React from "react";
import { DescriptionSection } from "../../../../types/program";

interface DescriptionEditorProps {
  section: DescriptionSection;
  onChange: (updates: Partial<DescriptionSection>) => void;
}

export default function DescriptionEditor({ section, onChange }: DescriptionEditorProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Description Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          A text content block with optional highlighted content and notes.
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
          placeholder="About This Program"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Main Content
        </label>
        <textarea
          value={section.content || ""}
          onChange={(e) => onChange({ content: e.target.value })}
          rows={6}
          placeholder="Enter the main description content... (supports HTML)"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent font-mono text-sm"
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          You can use HTML tags like &lt;p&gt;, &lt;strong&gt;, &lt;em&gt;, &lt;ul&gt;, &lt;li&gt;
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Highlighted Content (optional)
        </label>
        <textarea
          value={section.highlightedContent || ""}
          onChange={(e) => onChange({ highlightedContent: e.target.value || undefined })}
          rows={4}
          placeholder="Content for a highlighted box..."
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent font-mono text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Highlight Note (optional)
        </label>
        <input
          type="text"
          value={section.highlightNote || ""}
          onChange={(e) => onChange({ highlightNote: e.target.value || undefined })}
          placeholder="Small note with icon"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>
    </div>
  );
}
