import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { StatsSection, StatItem } from "../../../../types/program";

interface StatsEditorProps {
  section: StatsSection;
  onChange: (updates: Partial<StatsSection>) => void;
}

export default function StatsEditor({ section, onChange }: StatsEditorProps) {
  const addStat = () => {
    const newStat: StatItem = {
      value: "",
      label: "",
    };
    onChange({ stats: [...section.stats, newStat] });
  };

  const updateStat = (index: number, updates: Partial<StatItem>) => {
    const newStats = section.stats.map((stat, i) =>
      i === index ? { ...stat, ...updates } : stat
    );
    onChange({ stats: newStats });
  };

  const removeStat = (index: number) => {
    onChange({ stats: section.stats.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          Stats Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Display key metrics and numbers with animated counters.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Heading (optional)
          </label>
          <input
            type="text"
            value={section.heading || ""}
            onChange={(e) => onChange({ heading: e.target.value || undefined })}
            placeholder="Our Impact"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Theme
          </label>
          <select
            value={section.theme}
            onChange={(e) => onChange({ theme: e.target.value as "dark" | "light" | "accent" })}
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          >
            <option value="dark">Dark (Slate background)</option>
            <option value="light">Light (White background)</option>
            <option value="accent">Accent (Green gradient)</option>
          </select>
        </div>
      </div>

      {/* Stats */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Stats ({section.stats.length})
          </label>
          <button
            onClick={addStat}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Stat
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {section.stats.map((stat, index) => (
            <div
              key={index}
              className="border border-gray-200 dark:border-dark-border rounded-lg p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Stat {index + 1}
                </span>
                <button
                  onClick={() => removeStat(index)}
                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Prefix</label>
                    <input
                      type="text"
                      value={stat.prefix || ""}
                      onChange={(e) => updateStat(index, { prefix: e.target.value || undefined })}
                      placeholder="$"
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Value</label>
                    <input
                      type="text"
                      value={stat.value}
                      onChange={(e) => updateStat(index, { value: e.target.value })}
                      placeholder="1000"
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Suffix</label>
                    <input
                      type="text"
                      value={stat.suffix || ""}
                      onChange={(e) => updateStat(index, { suffix: e.target.value || undefined })}
                      placeholder="+, %, K"
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Label</label>
                  <input
                    type="text"
                    value={stat.label}
                    onChange={(e) => updateStat(index, { label: e.target.value })}
                    placeholder="Happy Participants"
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>

                {/* Preview */}
                <div className="pt-2 border-t border-gray-100 dark:border-dark-border">
                  <span className="text-xs text-gray-500">Preview:</span>
                  <div className="text-center mt-1">
                    <span className="text-2xl font-serif text-emerald-600">
                      {stat.prefix}{stat.value}{stat.suffix}
                    </span>
                    <span className="block text-xs text-gray-500 uppercase tracking-wider mt-1">
                      {stat.label}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {section.stats.length === 0 && (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            No stats added yet. Click "Add Stat" to get started.
          </div>
        )}
      </div>

      {/* Preview */}
      {section.stats.length > 0 && (
        <div className="border-t border-gray-200 dark:border-dark-border pt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Section Preview
          </label>
          <div
            className={`p-6 rounded-xl ${
              section.theme === "dark"
                ? "bg-slate-900"
                : section.theme === "accent"
                ? "bg-gradient-to-br from-emerald-700 to-teal-800"
                : "bg-gray-50"
            }`}
          >
            <div className="grid grid-cols-4 gap-4 text-center">
              {section.stats.map((stat, index) => (
                <div key={index}>
                  <div
                    className={`text-2xl font-serif ${
                      section.theme === "light" ? "text-emerald-600" : "text-emerald-400"
                    }`}
                  >
                    {stat.prefix}{stat.value}{stat.suffix}
                  </div>
                  <div
                    className={`text-xs uppercase tracking-wider mt-1 ${
                      section.theme === "light" ? "text-gray-600" : "text-white/60"
                    }`}
                  >
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
