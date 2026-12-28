/**
 * TagInput Component
 * Autocomplete tag input with create capability
 */
import { useState, useEffect, useRef } from "react";
import { X, Plus, Tag } from "lucide-react";
import { firestoreLeadTagsApi, TAG_CATEGORY_COLORS } from "../../../services/firestoreLeadTags";
import type { LeadTag, TagCategory } from "../../../types/lead";

interface TagInputProps {
  selectedTags: string[];
  onAdd: (tag: string) => void;
  onRemove: (tag: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function TagInput({
  selectedTags,
  onAdd,
  onRemove,
  disabled = false,
  placeholder = "Add tag...",
}: TagInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [allTags, setAllTags] = useState<LeadTag[]>([]);
  const [filteredTags, setFilteredTags] = useState<LeadTag[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load all tags on mount
  useEffect(() => {
    loadTags();
  }, []);

  // Filter tags based on search
  useEffect(() => {
    if (searchQuery) {
      const filtered = allTags.filter(
        (tag) =>
          tag.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
          !selectedTags.includes(tag.name)
      );
      setFilteredTags(filtered);
    } else {
      setFilteredTags(allTags.filter((tag) => !selectedTags.includes(tag.name)));
    }
  }, [searchQuery, allTags, selectedTags]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadTags = async () => {
    const tags = await firestoreLeadTagsApi.list();
    setAllTags(tags);
  };

  const handleAddTag = async (tagName: string) => {
    if (!tagName.trim() || selectedTags.includes(tagName)) return;

    // Create tag if it doesn't exist
    const existingTag = allTags.find(
      (t) => t.name.toLowerCase() === tagName.toLowerCase()
    );
    if (!existingTag) {
      setIsCreating(true);
      try {
        await firestoreLeadTagsApi.create({
          name: tagName,
          color: TAG_CATEGORY_COLORS.custom,
          category: "custom",
        });
        await loadTags();
      } catch (error) {
        console.error("Failed to create tag:", error);
      } finally {
        setIsCreating(false);
      }
    }

    onAdd(tagName);
    setSearchQuery("");
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && searchQuery.trim()) {
      e.preventDefault();
      handleAddTag(searchQuery.trim());
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Selected tags */}
      <div className="flex flex-wrap gap-1.5 mb-2">
        {selectedTags.map((tag) => {
          const tagData = allTags.find((t) => t.name === tag);
          return (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-sm
                bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400"
              style={tagData ? { backgroundColor: `${tagData.color}20`, color: tagData.color } : undefined}
            >
              <Tag className="w-3 h-3" />
              {tag}
              {!disabled && (
                <button
                  onClick={() => onRemove(tag)}
                  className="ml-0.5 hover:text-red-600 dark:hover:text-red-400"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          );
        })}
      </div>

      {/* Input */}
      {!disabled && (
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-dark-border
              bg-white dark:bg-dark-bg text-gray-900 dark:text-white
              focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
          />

          {/* Dropdown */}
          {isOpen && (
            <div className="absolute z-10 w-full mt-1 py-1 bg-white dark:bg-dark-bgSecondary
              rounded-lg border border-gray-200 dark:border-dark-border shadow-lg max-h-48 overflow-y-auto">
              {filteredTags.length > 0 ? (
                filteredTags.map((tag) => (
                  <button
                    key={tag.id}
                    onClick={() => handleAddTag(tag.name)}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-dark-bg
                      flex items-center gap-2"
                  >
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: tag.color }}
                    />
                    <span className="text-gray-900 dark:text-white">{tag.name}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 ml-auto">
                      {tag.usageCount} uses
                    </span>
                  </button>
                ))
              ) : searchQuery ? (
                <button
                  onClick={() => handleAddTag(searchQuery)}
                  disabled={isCreating}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-dark-bg
                    flex items-center gap-2 text-brand-primary"
                >
                  <Plus className="w-4 h-4" />
                  Create "{searchQuery}"
                  {isCreating && (
                    <span className="ml-auto animate-spin">⏳</span>
                  )}
                </button>
              ) : (
                <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
                  No tags available. Type to create one.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Simple inline tag display
export function TagList({ tags }: { tags: string[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs
            bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
        >
          {tag}
        </span>
      ))}
    </div>
  );
}
