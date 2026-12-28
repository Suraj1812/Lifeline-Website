import React from "react";
import { CTASection } from "../../../../types/program";

interface CTAEditorProps {
  section: CTASection;
  onChange: (updates: Partial<CTASection>) => void;
}

export default function CTAEditor({ section, onChange }: CTAEditorProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Call to Action Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          A banner section with buttons to drive user action.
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
          placeholder="Ready to Get Started?"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Subheading (optional)
        </label>
        <input
          type="text"
          value={section.subheading || ""}
          onChange={(e) => onChange({ subheading: e.target.value || undefined })}
          placeholder="Take the first step toward lasting wellness"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Background Color
        </label>
        <select
          value={section.backgroundColor}
          onChange={(e) =>
            onChange({ backgroundColor: e.target.value as "dark" | "primary" | "accent" })
          }
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        >
          <option value="dark">Dark</option>
          <option value="primary">Primary (Brand Color)</option>
          <option value="accent">Accent</option>
        </select>
      </div>

      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
          Primary Button
        </h4>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
              Button Text
            </label>
            <input
              type="text"
              value={section.primaryButton.text}
              onChange={(e) =>
                onChange({
                  primaryButton: { ...section.primaryButton, text: e.target.value },
                })
              }
              placeholder="Contact Us"
              className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
              Link
            </label>
            <input
              type="text"
              value={section.primaryButton.link}
              onChange={(e) =>
                onChange({
                  primaryButton: { ...section.primaryButton, link: e.target.value },
                })
              }
              placeholder="/contact"
              className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
          Secondary Button (optional)
        </h4>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
              Button Text
            </label>
            <input
              type="text"
              value={section.secondaryButton?.text || ""}
              onChange={(e) => {
                if (e.target.value) {
                  onChange({
                    secondaryButton: {
                      text: e.target.value,
                      link: section.secondaryButton?.link || "/programs",
                    },
                  });
                } else {
                  onChange({ secondaryButton: undefined });
                }
              }}
              placeholder="View All Programs"
              className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
              Link
            </label>
            <input
              type="text"
              value={section.secondaryButton?.link || ""}
              onChange={(e) => {
                if (section.secondaryButton) {
                  onChange({
                    secondaryButton: { ...section.secondaryButton, link: e.target.value },
                  });
                }
              }}
              placeholder="/programs"
              disabled={!section.secondaryButton}
              className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
