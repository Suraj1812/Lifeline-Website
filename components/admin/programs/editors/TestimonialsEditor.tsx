import React, { useState } from "react";
import { TestimonialsSection } from "../../../../types/program";

interface TestimonialsEditorProps {
  section: TestimonialsSection;
  onChange: (updates: Partial<TestimonialsSection>) => void;
}

export default function TestimonialsEditor({ section, onChange }: TestimonialsEditorProps) {
  // The ids box shows what was typed. The saved list has no commas, so a box drawn from that
  // list lost each comma the moment it was typed ("13, 14" became "1314").
  const [idsText, setIdsText] = useState(() => (section.testimonialIds || []).join(", "));

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Testimonials Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Display customer testimonials from your testimonials collection.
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
          placeholder="What Our Participants Say"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Number of Testimonials to Show
        </label>
        <input
          type="number"
          min={1}
          max={10}
          value={section.limit || 3}
          onChange={(e) => onChange({ limit: parseInt(e.target.value) || 3 })}
          className="w-32 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Leave empty to show all testimonials
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Specific Testimonial IDs (optional)
        </label>
        <input
          type="text"
          value={idsText}
          onChange={(e) => {
            setIdsText(e.target.value);
            const ids = e.target.value
              .split(",")
              .map((id) => id.trim())
              .filter(Boolean);
            onChange({ testimonialIds: ids.length > 0 ? ids : undefined });
          }}
          placeholder="7, 13"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Leave this box empty to let the site choose the stories for this program automatically.
          Or enter story ids separated by commas. Each story shows its id, with a "Copy id" button,
          in Admin → Site Content → Testimonials. An old number such as 7 also works.
        </p>
      </div>

      <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Stories come from Admin → Site Content → Testimonials, plus a few older stories kept in the site code.
          The section will automatically display the testimonials in a carousel format.
        </p>
      </div>
    </div>
  );
}
