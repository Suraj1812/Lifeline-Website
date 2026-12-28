import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { PhilosophySection, PhilosophyPrinciple } from "../../../../types/program";
import SingleImageUpload from "../../SingleImageUpload";

interface PhilosophyEditorProps {
  section: PhilosophySection;
  onChange: (updates: Partial<PhilosophySection>) => void;
  programId?: string;
}

const iconOptions = [
  { value: "apple", label: "Apple (Nutrition)" },
  { value: "droplets", label: "Droplets (Water)" },
  { value: "target", label: "Target (Purpose)" },
  { value: "timer", label: "Timer (Fasting)" },
  { value: "activity", label: "Activity (Exercise)" },
  { value: "moon", label: "Moon (Rest)" },
  { value: "wind", label: "Wind (Air)" },
  { value: "sun", label: "Sun (Sunlight)" },
  { value: "users", label: "Users (Relationships)" },
  { value: "heart", label: "Heart (Trust)" },
  { value: "leaf", label: "Leaf (Service)" },
  { value: "brain", label: "Brain (Emotional)" },
  { value: "home", label: "Home (Environment)" },
  { value: "shield", label: "Shield (Temperance)" },
];

export default function PhilosophyEditor({ section, onChange, programId }: PhilosophyEditorProps) {
  const addPrinciple = () => {
    const newPrinciple: PhilosophyPrinciple = {
      number: section.principles.length + 1,
      title: "",
      description: "",
      icon: "heart",
    };
    onChange({ principles: [...section.principles, newPrinciple] });
  };

  const updatePrinciple = (index: number, updates: Partial<PhilosophyPrinciple>) => {
    const newPrinciples = section.principles.map((p, i) =>
      i === index ? { ...p, ...updates } : p
    );
    onChange({ principles: newPrinciples });
  };

  const removePrinciple = (index: number) => {
    const newPrinciples = section.principles.filter((_, i) => i !== index);
    // Renumber
    const renumbered = newPrinciples.map((p, i) => ({ ...p, number: i + 1 }));
    onChange({ principles: renumbered });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          Philosophy Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Showcase core principles and values with icons and images.
        </p>
      </div>

      {/* Section Settings */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Eyebrow Text (optional)
          </label>
          <input
            type="text"
            value={section.eyebrow || ""}
            onChange={(e) => onChange({ eyebrow: e.target.value || undefined })}
            placeholder="OUR PHILOSOPHY"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Layout
          </label>
          <select
            value={section.layout}
            onChange={(e) => onChange({ layout: e.target.value as "cards" | "accordion" | "scroll" })}
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          >
            <option value="cards">Cards Grid</option>
            <option value="accordion">Accordion (Dark)</option>
            <option value="scroll">Horizontal Scroll</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Heading
        </label>
        <input
          type="text"
          value={section.heading}
          onChange={(e) => onChange({ heading: e.target.value })}
          placeholder="Our Philosophy"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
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
          placeholder="The principles that guide our approach..."
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
        />
      </div>

      {/* Principles */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Principles ({section.principles.length})
          </label>
          <button
            onClick={addPrinciple}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Principle
          </button>
        </div>

        <div className="space-y-4">
          {section.principles.map((principle, index) => (
            <div
              key={index}
              className="border border-gray-200 dark:border-dark-border rounded-lg p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Principle {principle.number}
                </span>
                <button
                  onClick={() => removePrinciple(index)}
                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Title</label>
                  <input
                    type="text"
                    value={principle.title}
                    onChange={(e) => updatePrinciple(index, { title: e.target.value })}
                    placeholder="Nutrition"
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Icon</label>
                  <select
                    value={principle.icon}
                    onChange={(e) => updatePrinciple(index, { icon: e.target.value })}
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  >
                    {iconOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-500 mb-1">Description</label>
                <textarea
                  value={principle.description}
                  onChange={(e) => updatePrinciple(index, { description: e.target.value })}
                  placeholder="Describe this principle..."
                  rows={3}
                  className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <SingleImageUpload
                  value={principle.image}
                  onChange={(url) => updatePrinciple(index, { image: url })}
                  folder={`programs/${programId || 'new'}/sections/philosophy`}
                  label="Image (optional)"
                  placeholder="Upload an image"
                  aspectRatio="video"
                  compact={!!principle.image}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
