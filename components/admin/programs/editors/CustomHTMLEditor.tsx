import React from "react";
import { AlertTriangle } from "lucide-react";
import { CustomHTMLSection } from "../../../../types/program";
import { useSafeHtml } from "../../../../utils/safeHtml";

interface CustomHTMLEditorProps {
  section: CustomHTMLSection;
  onChange: (updates: Partial<CustomHTMLSection>) => void;
}

export default function CustomHTMLEditor({ section, onChange }: CustomHTMLEditorProps) {
  const safeHtml = useSafeHtml();

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Custom HTML Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Add custom HTML content or video embeds to your page.
        </p>
      </div>

      <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg flex gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-amber-800 dark:text-amber-200">
          <p className="font-medium mb-1">The page shows a cleaned copy of this HTML</p>
          <p className="text-amber-700 dark:text-amber-300">
            Scripts, on-click code, forms, inline styles and frames from other sites are
            removed. YouTube and Vimeo videos are kept. An image needs a full https
            address. The preview below is cleaned the same way.
          </p>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          HTML Content
        </label>
        <textarea
          value={section.html || ""}
          onChange={(e) => onChange({ html: e.target.value })}
          rows={12}
          placeholder="<div class='custom-section'>
  <!-- Your HTML content here -->
  <h2>Custom Content</h2>
  <p>This will be rendered directly on the page.</p>
</div>"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent
                   font-mono text-sm"
        />
      </div>

      {section.html && (
        <div className="border-t border-gray-200 dark:border-dark-border pt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Preview
          </label>
          <div
            className="p-4 border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg"
            dangerouslySetInnerHTML={{ __html: safeHtml(section.html, "custom") }}
          />
        </div>
      )}

      <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
          Common Use Cases
        </h4>
        <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
          <li>- Embed YouTube or Vimeo videos</li>
          <li>- Add images and tables</li>
          <li>- Add content blocks styled with the site's classes</li>
        </ul>
      </div>
    </div>
  );
}
