import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { TransformationSection, TransformationStory } from "../../../../types/program";
import SingleImageUpload from "../../SingleImageUpload";

interface TransformationEditorProps {
  section: TransformationSection;
  onChange: (updates: Partial<TransformationSection>) => void;
  programId?: string;
}

export default function TransformationEditor({ section, onChange, programId }: TransformationEditorProps) {
  const addStory = () => {
    const newStory: TransformationStory = {
      name: "",
      condition: "",
      duration: "",
      beforeStats: [],
      afterStats: [],
      quote: "",
      program: "",
    };
    onChange({ stories: [...section.stories, newStory] });
  };

  const updateStory = (index: number, updates: Partial<TransformationStory>) => {
    const newStories = section.stories.map((story, i) =>
      i === index ? { ...story, ...updates } : story
    );
    onChange({ stories: newStories });
  };

  const removeStory = (index: number) => {
    onChange({ stories: section.stories.filter((_, i) => i !== index) });
  };

  const addStat = (storyIndex: number, type: "before" | "after") => {
    const story = section.stories[storyIndex];
    const key = type === "before" ? "beforeStats" : "afterStats";
    updateStory(storyIndex, { [key]: [...story[key], { label: "", value: "" }] });
  };

  const updateStat = (storyIndex: number, type: "before" | "after", statIndex: number, updates: { label?: string; value?: string }) => {
    const story = section.stories[storyIndex];
    const key = type === "before" ? "beforeStats" : "afterStats";
    const newStats = story[key].map((stat, i) =>
      i === statIndex ? { ...stat, ...updates } : stat
    );
    updateStory(storyIndex, { [key]: newStats });
  };

  const removeStat = (storyIndex: number, type: "before" | "after", statIndex: number) => {
    const story = section.stories[storyIndex];
    const key = type === "before" ? "beforeStats" : "afterStats";
    updateStory(storyIndex, { [key]: story[key].filter((_, i) => i !== statIndex) });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          Transformation Stories
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Showcase before/after success stories with stats and quotes.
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
            placeholder="SUCCESS STORIES"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Heading
          </label>
          <input
            type="text"
            value={section.heading}
            onChange={(e) => onChange({ heading: e.target.value })}
            placeholder="Real Transformations"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Subheading (optional)
        </label>
        <input
          type="text"
          value={section.subheading || ""}
          onChange={(e) => onChange({ subheading: e.target.value || undefined })}
          placeholder="See how others transformed their health..."
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
        />
      </div>

      {/* Stories */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Stories ({section.stories.length})
          </label>
          <button
            onClick={addStory}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Story
          </button>
        </div>

        <div className="space-y-6">
          {section.stories.map((story, storyIndex) => (
            <div
              key={storyIndex}
              className="border border-gray-200 dark:border-dark-border rounded-lg p-4"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Story {storyIndex + 1}: {story.name || "Unnamed"}
                </span>
                <button
                  onClick={() => removeStory(storyIndex)}
                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Name</label>
                  <input
                    type="text"
                    value={story.name}
                    onChange={(e) => updateStory(storyIndex, { name: e.target.value })}
                    placeholder="John Doe"
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <SingleImageUpload
                    value={story.image}
                    onChange={(url) => updateStory(storyIndex, { image: url })}
                    folder={`programs/${programId || 'new'}/sections/transformation`}
                    label="Photo"
                    placeholder="Upload photo"
                    aspectRatio="square"
                    compact={!!story.image}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 mb-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Condition</label>
                  <input
                    type="text"
                    value={story.condition}
                    onChange={(e) => updateStory(storyIndex, { condition: e.target.value })}
                    placeholder="Diabetes, High BP"
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Duration</label>
                  <input
                    type="text"
                    value={story.duration}
                    onChange={(e) => updateStory(storyIndex, { duration: e.target.value })}
                    placeholder="14 days"
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Program</label>
                  <input
                    type="text"
                    value={story.program}
                    onChange={(e) => updateStory(storyIndex, { program: e.target.value })}
                    placeholder="TYH Residential"
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-500 mb-1">Quote</label>
                <textarea
                  value={story.quote}
                  onChange={(e) => updateStory(storyIndex, { quote: e.target.value })}
                  placeholder="Their testimonial quote..."
                  rows={2}
                  className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                />
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 gap-4">
                {/* Before Stats */}
                <div className="bg-rose-50 dark:bg-rose-900/10 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-rose-600">Before Stats</span>
                    <button
                      onClick={() => addStat(storyIndex, "before")}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      + Add
                    </button>
                  </div>
                  <div className="space-y-2">
                    {story.beforeStats.map((stat, statIndex) => (
                      <div key={statIndex} className="flex gap-2">
                        <input
                          type="text"
                          value={stat.label}
                          onChange={(e) => updateStat(storyIndex, "before", statIndex, { label: e.target.value })}
                          placeholder="Label"
                          className="flex-1 px-2 py-1 text-xs border rounded bg-white"
                        />
                        <input
                          type="text"
                          value={stat.value}
                          onChange={(e) => updateStat(storyIndex, "before", statIndex, { value: e.target.value })}
                          placeholder="Value"
                          className="w-20 px-2 py-1 text-xs border rounded bg-white"
                        />
                        <button
                          onClick={() => removeStat(storyIndex, "before", statIndex)}
                          className="text-rose-500 hover:text-rose-700"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* After Stats */}
                <div className="bg-emerald-50 dark:bg-emerald-900/10 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-emerald-600">After Stats</span>
                    <button
                      onClick={() => addStat(storyIndex, "after")}
                      className="text-xs text-emerald-600 hover:underline"
                    >
                      + Add
                    </button>
                  </div>
                  <div className="space-y-2">
                    {story.afterStats.map((stat, statIndex) => (
                      <div key={statIndex} className="flex gap-2">
                        <input
                          type="text"
                          value={stat.label}
                          onChange={(e) => updateStat(storyIndex, "after", statIndex, { label: e.target.value })}
                          placeholder="Label"
                          className="flex-1 px-2 py-1 text-xs border rounded bg-white"
                        />
                        <input
                          type="text"
                          value={stat.value}
                          onChange={(e) => updateStat(storyIndex, "after", statIndex, { value: e.target.value })}
                          placeholder="Value"
                          className="w-20 px-2 py-1 text-xs border rounded bg-white"
                        />
                        <button
                          onClick={() => removeStat(storyIndex, "after", statIndex)}
                          className="text-emerald-500 hover:text-emerald-700"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
