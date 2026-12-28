import React from "react";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { KitItem } from "../../../../types/programOffer";
import SingleImageUpload from "../../SingleImageUpload";

interface KitItemEditorProps {
  items: KitItem[];
  onChange: (items: KitItem[]) => void;
  programId?: string;
}

// Common icon options for kit items
const KIT_ICON_OPTIONS = [
  "package", "book", "bottle", "box", "briefcase", "calendar",
  "check-circle", "clipboard", "coffee", "droplets", "film",
  "flask", "gift", "heart", "leaf", "pill", "scale", "sparkles",
  "star", "sun", "thermometer", "utensils", "watch", "zap",
];

export default function KitItemEditor({ items, onChange, programId }: KitItemEditorProps) {
  const addItem = () => {
    const newItem: KitItem = {
      id: `kit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: "",
      description: "",
      icon: "package",
    };
    onChange([...items, newItem]);
  };

  const updateItem = (index: number, updates: Partial<KitItem>) => {
    const newItems = items.map((item, i) =>
      i === index ? { ...item, ...updates } : item
    );
    onChange(newItems);
  };

  const removeItem = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const moveItem = (fromIndex: number, direction: "up" | "down") => {
    const toIndex = direction === "up" ? fromIndex - 1 : fromIndex + 1;
    if (toIndex < 0 || toIndex >= items.length) return;

    const newItems = [...items];
    [newItems[fromIndex], newItems[toIndex]] = [newItems[toIndex], newItems[fromIndex]];
    onChange(newItems);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Kit Items ({items.length})
        </label>
        <button
          onClick={addItem}
          className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                   rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Item
        </button>
      </div>

      {items.length === 0 && (
        <div className="text-center py-6 border-2 border-dashed border-gray-200 dark:border-dark-border rounded-lg">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No items added yet. Click "Add Item" to add kit contents.
          </p>
        </div>
      )}

      <div className="space-y-2">
        {items.map((item, index) => (
          <div
            key={item.id}
            className="border border-gray-200 dark:border-dark-border rounded-lg p-4 bg-white dark:bg-dark-bgTertiary"
          >
            <div className="flex items-start gap-3">
              {/* Drag Handle */}
              <div className="flex flex-col gap-1 pt-2">
                <button
                  onClick={() => moveItem(index, "up")}
                  disabled={index === 0}
                  className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30"
                >
                  <GripVertical className="w-4 h-4" />
                </button>
              </div>

              {/* Main Content */}
              <div className="flex-1 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                      Name *
                    </label>
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => updateItem(index, { name: e.target.value })}
                      placeholder="e.g., Wellness Journal"
                      className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-dark-border rounded-lg
                               bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                               focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                      Icon
                    </label>
                    <select
                      value={item.icon || "package"}
                      onChange={(e) => updateItem(index, { icon: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-dark-border rounded-lg
                               bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                               focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    >
                      {KIT_ICON_OPTIONS.map((icon) => (
                        <option key={icon} value={icon}>
                          {icon}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    value={item.description || ""}
                    onChange={(e) => updateItem(index, { description: e.target.value || undefined })}
                    placeholder="Brief description of this item"
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  />
                </div>

                <div>
                  <SingleImageUpload
                    value={item.image}
                    onChange={(url) => updateItem(index, { image: url })}
                    folder={`programs/${programId || 'new'}/offers/kit-items`}
                    label="Item Image (optional)"
                    placeholder="Upload an image"
                    aspectRatio="square"
                    compact={!!item.image}
                  />
                </div>
              </div>

              {/* Delete Button */}
              <button
                onClick={() => removeItem(index)}
                className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
