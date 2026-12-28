import React from "react";
import { Plus, Trash2, GripVertical, Star } from "lucide-react";
import { JourneySection, JourneyDay } from "../../../../types/program";
import SingleImageUpload from "../../SingleImageUpload";

interface JourneyEditorProps {
  section: JourneySection;
  onChange: (updates: Partial<JourneySection>) => void;
  programId?: string;
}

export default function JourneyEditor({ section, onChange, programId }: JourneyEditorProps) {
  const addDay = () => {
    const newDay: JourneyDay = {
      day: `Day ${section.days.length + 1}`,
      title: "",
      description: "",
      activities: [],
    };
    onChange({ days: [...section.days, newDay] });
  };

  const updateDay = (index: number, updates: Partial<JourneyDay>) => {
    const newDays = section.days.map((day, i) =>
      i === index ? { ...day, ...updates } : day
    );
    onChange({ days: newDays });
  };

  const removeDay = (index: number) => {
    onChange({ days: section.days.filter((_, i) => i !== index) });
  };

  const addActivity = (dayIndex: number) => {
    const day = section.days[dayIndex];
    updateDay(dayIndex, { activities: [...day.activities, ""] });
  };

  const updateActivity = (dayIndex: number, actIndex: number, value: string) => {
    const day = section.days[dayIndex];
    const newActivities = day.activities.map((act, i) => (i === actIndex ? value : act));
    updateDay(dayIndex, { activities: newActivities });
  };

  const removeActivity = (dayIndex: number, actIndex: number) => {
    const day = section.days[dayIndex];
    updateDay(dayIndex, { activities: day.activities.filter((_, i) => i !== actIndex) });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          Journey Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Create a day-by-day program timeline with activities and visuals.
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
            placeholder="YOUR JOURNEY"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Layout Style
          </label>
          <select
            value={section.layout}
            onChange={(e) => onChange({ layout: e.target.value as "timeline" | "cards" | "immersive" })}
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          >
            <option value="timeline">Timeline (Interactive)</option>
            <option value="cards">Cards Grid</option>
            <option value="immersive">Immersive (Full-screen)</option>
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
          placeholder="Your Program Journey"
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
          placeholder="What to expect each day..."
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
        />
      </div>

      {/* Days */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Days ({section.days.length})
          </label>
          <button
            onClick={addDay}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Day
          </button>
        </div>

        <div className="space-y-4">
          {section.days.map((day, dayIndex) => (
            <div
              key={dayIndex}
              className={`border rounded-lg p-4 ${
                day.highlight
                  ? "border-amber-300 bg-amber-50 dark:bg-amber-900/10 dark:border-amber-700"
                  : "border-gray-200 dark:border-dark-border"
              }`}
            >
              <div className="flex items-center gap-2 mb-3">
                <GripVertical className="w-4 h-4 text-gray-400 cursor-move" />
                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  {day.day || `Day ${dayIndex + 1}`}
                </span>
                {day.highlight && (
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                )}
                <div className="flex-1" />
                <label className="flex items-center gap-2 text-xs text-gray-500">
                  <input
                    type="checkbox"
                    checked={day.highlight || false}
                    onChange={(e) => updateDay(dayIndex, { highlight: e.target.checked })}
                    className="rounded border-gray-300"
                  />
                  Highlight
                </label>
                <button
                  onClick={() => removeDay(dayIndex)}
                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 mb-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Day Label
                  </label>
                  <input
                    type="text"
                    value={day.day}
                    onChange={(e) => updateDay(dayIndex, { day: e.target.value })}
                    placeholder="Day 1"
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    value={day.title}
                    onChange={(e) => updateDay(dayIndex, { title: e.target.value })}
                    placeholder="Arrival & Assessment"
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Description
                </label>
                <textarea
                  value={day.description}
                  onChange={(e) => updateDay(dayIndex, { description: e.target.value })}
                  placeholder="What happens on this day..."
                  rows={2}
                  className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                />
              </div>

              <div className="mb-3">
                <SingleImageUpload
                  value={day.image}
                  onChange={(url) => updateDay(dayIndex, { image: url })}
                  folder={`programs/${programId || 'new'}/sections/journey`}
                  label="Day Image (optional)"
                  placeholder="Upload an image for this day"
                  aspectRatio="video"
                  compact={!!day.image}
                />
              </div>

              {/* Activities */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Activities ({day.activities.length})
                  </label>
                  <button
                    onClick={() => addActivity(dayIndex)}
                    className="text-xs text-brand-primary hover:underline"
                  >
                    + Add Activity
                  </button>
                </div>
                <div className="space-y-2">
                  {day.activities.map((activity, actIndex) => (
                    <div key={actIndex} className="flex gap-2">
                      <input
                        type="text"
                        value={activity}
                        onChange={(e) => updateActivity(dayIndex, actIndex, e.target.value)}
                        placeholder="Activity..."
                        className="flex-1 px-2 py-1 text-sm border border-gray-300 dark:border-dark-border rounded
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                      />
                      <button
                        onClick={() => removeActivity(dayIndex, actIndex)}
                        className="p-1 text-red-500 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
