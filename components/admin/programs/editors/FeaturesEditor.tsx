import React from "react";
import { Plus, Trash2, GripVertical, ChevronDown, ChevronUp } from "lucide-react";
import { FeaturesSection, FeatureItem } from "../../../../types/program";

interface FeaturesEditorProps {
  section: FeaturesSection;
  onChange: (updates: Partial<FeaturesSection>) => void;
}

// Common icon options
const ICON_OPTIONS = [
  "clipboard-check", "utensils", "book-open", "user-check", "dumbbell",
  "heart-pulse", "leaf", "users", "sparkles", "bed", "clipboard-list",
  "apple", "droplets", "target", "timer", "activity", "moon", "wind",
  "sun", "heart-handshake", "hand-heart", "brain", "trees", "scale",
  "check-circle", "star", "award", "zap", "shield", "home", "calendar",
];

export default function FeaturesEditor({ section, onChange }: FeaturesEditorProps) {
  const [expandedIndex, setExpandedIndex] = React.useState<number | null>(null);

  const addFeature = () => {
    const newFeature: FeatureItem = {
      icon: "check-circle",
      title: "",
      subtitle: "",
      items: [],
    };
    onChange({ features: [...section.features, newFeature] });
    setExpandedIndex(section.features.length);
  };

  const updateFeature = (index: number, updates: Partial<FeatureItem>) => {
    const newFeatures = section.features.map((f, i) =>
      i === index ? { ...f, ...updates } : f
    );
    onChange({ features: newFeatures });
  };

  const removeFeature = (index: number) => {
    onChange({ features: section.features.filter((_, i) => i !== index) });
    if (expandedIndex === index) {
      setExpandedIndex(null);
    }
  };

  const addSubItem = (featureIndex: number) => {
    const feature = section.features[featureIndex];
    const newItems = [...(feature.items || []), ""];
    updateFeature(featureIndex, { items: newItems });
  };

  const updateSubItem = (featureIndex: number, itemIndex: number, value: string) => {
    const feature = section.features[featureIndex];
    const newItems = (feature.items || []).map((item, i) =>
      i === itemIndex ? value : item
    );
    updateFeature(featureIndex, { items: newItems });
  };

  const removeSubItem = (featureIndex: number, itemIndex: number) => {
    const feature = section.features[featureIndex];
    const newItems = (feature.items || []).filter((_, i) => i !== itemIndex);
    updateFeature(featureIndex, { items: newItems });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Features Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Display program features with icons in a grid or list layout.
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
          placeholder="What's Included"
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
          placeholder="Everything you need for your transformation"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Layout
        </label>
        <select
          value={section.layout}
          onChange={(e) => onChange({ layout: e.target.value as "grid" | "list" })}
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        >
          <option value="grid">Grid (4 columns)</option>
          <option value="list">List (vertical)</option>
        </select>
      </div>

      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Features ({section.features.length})
          </label>
          <button
            onClick={addFeature}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Feature
          </button>
        </div>

        <div className="space-y-2">
          {section.features.map((feature, index) => (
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
                  {feature.title || `Feature ${index + 1}`}
                </span>
                {expandedIndex === index ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </button>

              {expandedIndex === index && (
                <div className="p-3 pt-0 space-y-3 border-t border-gray-200 dark:border-dark-border">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                        Icon
                      </label>
                      <select
                        value={feature.icon}
                        onChange={(e) => updateFeature(index, { icon: e.target.value })}
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                      >
                        {ICON_OPTIONS.map((icon) => (
                          <option key={icon} value={icon}>
                            {icon}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                        Title
                      </label>
                      <input
                        type="text"
                        value={feature.title}
                        onChange={(e) => updateFeature(index, { title: e.target.value })}
                        placeholder="Feature title"
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                      Subtitle (optional)
                    </label>
                    <input
                      type="text"
                      value={feature.subtitle || ""}
                      onChange={(e) => updateFeature(index, { subtitle: e.target.value || undefined })}
                      placeholder="at program start and end"
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Sub-items (optional)
                      </label>
                      <button
                        onClick={() => addSubItem(index)}
                        className="text-xs text-brand-primary hover:underline"
                      >
                        + Add item
                      </button>
                    </div>
                    {(feature.items || []).map((item, itemIndex) => (
                      <div key={itemIndex} className="flex gap-2 mb-1">
                        <input
                          type="text"
                          value={item}
                          onChange={(e) => updateSubItem(index, itemIndex, e.target.value)}
                          placeholder="Sub-item"
                          className="flex-1 px-2 py-1 text-sm border border-gray-300 dark:border-dark-border rounded
                                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                        />
                        <button
                          onClick={() => removeSubItem(index, itemIndex)}
                          className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => removeFeature(index)}
                    className="text-sm text-red-600 hover:underline"
                  >
                    Remove feature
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
