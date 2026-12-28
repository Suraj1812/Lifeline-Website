import React from "react";
import { QuoteSection } from "../../../../types/program";
import SingleImageUpload from "../../SingleImageUpload";

interface QuoteEditorProps {
  section: QuoteSection;
  onChange: (updates: Partial<QuoteSection>) => void;
  programId?: string;
}

export default function QuoteEditor({ section, onChange, programId }: QuoteEditorProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          Quote Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Display an inspirational quote with optional background image.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Quote
        </label>
        <textarea
          value={section.quote}
          onChange={(e) => onChange({ quote: e.target.value })}
          placeholder="Enter an inspirational quote..."
          rows={4}
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Author (optional)
          </label>
          <input
            type="text"
            value={section.author || ""}
            onChange={(e) => onChange({ author: e.target.value || undefined })}
            placeholder="Author name"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Author Title (optional)
          </label>
          <input
            type="text"
            value={section.authorTitle || ""}
            onChange={(e) => onChange({ authorTitle: e.target.value || undefined })}
            placeholder="Founder, Lifeline Wellness"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Theme
        </label>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: "dark", label: "Dark", desc: "Dark background with light text" },
            { value: "light", label: "Light", desc: "Light background with warm accents" },
            { value: "image", label: "Image", desc: "Use a background image" },
          ].map((theme) => (
            <button
              key={theme.value}
              onClick={() => onChange({ theme: theme.value as "dark" | "light" | "image" })}
              className={`p-3 rounded-lg border-2 text-left transition-all ${
                section.theme === theme.value
                  ? "border-brand-primary bg-brand-primary/5"
                  : "border-gray-200 dark:border-dark-border hover:border-gray-300"
              }`}
            >
              <span className="block font-medium text-sm text-gray-900 dark:text-white">
                {theme.label}
              </span>
              <span className="block text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {theme.desc}
              </span>
            </button>
          ))}
        </div>
      </div>

      {section.theme === "image" && (
        <div>
          <SingleImageUpload
            value={section.backgroundImage}
            onChange={(url) => onChange({ backgroundImage: url })}
            folder={`programs/${programId || 'new'}/sections/quote`}
            label="Background Image"
            placeholder="Upload a background image"
            aspectRatio="video"
          />
        </div>
      )}

      {/* Preview */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Preview
        </label>
        <div
          className={`p-8 rounded-xl text-center ${
            section.theme === "dark"
              ? "bg-slate-900 text-white"
              : section.theme === "light"
              ? "bg-gradient-to-br from-amber-50 to-emerald-50 text-gray-900"
              : "bg-gray-100 text-gray-900"
          }`}
        >
          <p className="text-lg italic mb-4">"{section.quote || "Your quote here..."}"</p>
          {section.author && (
            <div>
              <span className="font-medium">{section.author}</span>
              {section.authorTitle && (
                <span className="block text-sm opacity-60">{section.authorTitle}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
