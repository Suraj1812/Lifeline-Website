import React from "react";
import { HeroSection } from "../../../../types/program";
import SingleImageUpload from "../../SingleImageUpload";

interface HeroEditorProps {
  section: HeroSection;
  onChange: (updates: Partial<HeroSection>) => void;
  programId?: string;
}

export default function HeroEditor({ section, onChange, programId }: HeroEditorProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Hero Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          The hero section displays at the top of the program page with a large background image.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Title Override
        </label>
        <input
          type="text"
          value={section.title || ""}
          onChange={(e) => onChange({ title: e.target.value || undefined })}
          placeholder="Leave empty to use program name"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Subtitle Override
        </label>
        <input
          type="text"
          value={section.subtitle || ""}
          onChange={(e) => onChange({ subtitle: e.target.value || undefined })}
          placeholder="Leave empty to use program tagline"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div>
        <SingleImageUpload
          value={section.backgroundImage}
          onChange={(url) => onChange({ backgroundImage: url })}
          folder={`programs/${programId || 'new'}/sections/hero`}
          label="Background Image"
          placeholder="Upload a background image or leave empty to use program hero image"
          aspectRatio="video"
        />
      </div>

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={section.showBadges}
          onChange={(e) => onChange({ showBadges: e.target.checked })}
          className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                   text-brand-primary focus:ring-brand-primary"
        />
        <span className="text-gray-700 dark:text-gray-300">Show badges</span>
        <span className="text-sm text-gray-500 dark:text-gray-400">
          (Duration, location indicators)
        </span>
      </label>
    </div>
  );
}
