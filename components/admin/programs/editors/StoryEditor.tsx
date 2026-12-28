import React from "react";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { StorySection, StoryBlock } from "../../../../types/program";
import SingleImageUpload from "../../SingleImageUpload";

interface StoryEditorProps {
  section: StorySection;
  onChange: (updates: Partial<StorySection>) => void;
  programId?: string;
}

export default function StoryEditor({ section, onChange, programId }: StoryEditorProps) {
  const addBlock = () => {
    const newBlock: StoryBlock = {
      heading: "",
      content: "",
      imagePosition: "right",
    };
    onChange({ blocks: [...section.blocks, newBlock] });
  };

  const updateBlock = (index: number, updates: Partial<StoryBlock>) => {
    const newBlocks = section.blocks.map((block, i) =>
      i === index ? { ...block, ...updates } : block
    );
    onChange({ blocks: newBlocks });
  };

  const removeBlock = (index: number) => {
    onChange({ blocks: section.blocks.filter((_, i) => i !== index) });
  };

  const moveBlock = (index: number, direction: "up" | "down") => {
    const newBlocks = [...section.blocks];
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= newBlocks.length) return;
    [newBlocks[index], newBlocks[newIndex]] = [newBlocks[newIndex], newBlocks[index]];
    onChange({ blocks: newBlocks });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          Story Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Create narrative blocks with side images for storytelling.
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
            placeholder="OUR STORY"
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
            onChange={(e) => onChange({ theme: e.target.value as "light" | "warm" | "sage" })}
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          >
            <option value="light">Light</option>
            <option value="warm">Warm (Amber tones)</option>
            <option value="sage">Sage (Green tones)</option>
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
          placeholder="Your Journey Begins Here"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Subheading (optional)
        </label>
        <textarea
          value={section.subheading || ""}
          onChange={(e) => onChange({ subheading: e.target.value || undefined })}
          placeholder="Describe the story..."
          rows={2}
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
        />
      </div>

      {/* Story Blocks */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Story Blocks ({section.blocks.length})
          </label>
          <button
            onClick={addBlock}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Block
          </button>
        </div>

        <div className="space-y-4">
          {section.blocks.map((block, index) => (
            <div
              key={index}
              className="border border-gray-200 dark:border-dark-border rounded-lg p-4"
            >
              <div className="flex items-center gap-2 mb-3">
                <GripVertical className="w-4 h-4 text-gray-400 cursor-move" />
                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Block {index + 1}
                </span>
                <div className="flex-1" />
                <button
                  onClick={() => moveBlock(index, "up")}
                  disabled={index === 0}
                  className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  onClick={() => moveBlock(index, "down")}
                  disabled={index === section.blocks.length - 1}
                  className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  onClick={() => removeBlock(index)}
                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Block Heading
                  </label>
                  <input
                    type="text"
                    value={block.heading}
                    onChange={(e) => updateBlock(index, { heading: e.target.value })}
                    placeholder="Chapter heading..."
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Image Position
                  </label>
                  <select
                    value={block.imagePosition}
                    onChange={(e) => updateBlock(index, { imagePosition: e.target.value as "left" | "right" })}
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  >
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </div>
              </div>

              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Content (HTML supported)
                </label>
                <textarea
                  value={block.content}
                  onChange={(e) => updateBlock(index, { content: e.target.value })}
                  placeholder="<p>Tell your story...</p>"
                  rows={4}
                  className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <SingleImageUpload
                    value={block.image}
                    onChange={(url) => updateBlock(index, { image: url })}
                    folder={`programs/${programId || 'new'}/sections/story`}
                    label="Block Image (optional)"
                    placeholder="Upload an image"
                    aspectRatio="square"
                    compact={!!block.image}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Highlight Quote (optional)
                  </label>
                  <input
                    type="text"
                    value={block.highlight || ""}
                    onChange={(e) => updateBlock(index, { highlight: e.target.value || undefined })}
                    placeholder="A memorable quote..."
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
