/**
 * TagFilter Component
 * Multi-select tag filter with colors
 */
import { useState, useEffect, useRef, useMemo } from "react";
import { Tag, X, ChevronDown, Search } from "lucide-react";
import { firestoreLeadTagsApi } from "../../../services/firestoreLeadTags";
import type { LeadTag, Lead } from "../../../types/lead";

interface TagFilterProps {
  selectedTags: string[];
  onChange: (tags: string[]) => void;
  leads?: Lead[];
}

export default function TagFilter({ selectedTags, onChange, leads }: TagFilterProps) {
  const [tags, setTags] = useState<LeadTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadTags();
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadTags = async () => {
    try {
      setLoading(true);
      const data = await firestoreLeadTagsApi.list();
      setTags(data);
    } catch (error) {
      console.error("Error loading tags:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleTag = (tagName: string) => {
    if (selectedTags.includes(tagName)) {
      onChange(selectedTags.filter((t) => t !== tagName));
    } else {
      onChange([...selectedTags, tagName]);
    }
  };

  const handleClearAll = () => {
    onChange([]);
  };

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (!leads) return counts;
    for (const lead of leads) {
      if (lead.tags) {
        for (const tag of lead.tags) {
          counts.set(tag, (counts.get(tag) || 0) + 1);
        }
      }
    }
    return counts;
  }, [leads]);

  const filteredTags = tags.filter((tag) =>
    tag.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors
          ${selectedTags.length > 0
            ? "border-brand-primary bg-brand-primary/5 text-brand-primary"
            : "border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:border-gray-300"
          }`}
      >
        <Tag className="w-4 h-4" />
        <span className="text-sm">
          {selectedTags.length === 0
            ? "Tags"
            : `${selectedTags.length} tag${selectedTags.length > 1 ? "s" : ""}`}
        </span>
        <ChevronDown className="w-4 h-4" />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-72 bg-white dark:bg-dark-bgSecondary rounded-lg border border-gray-200 dark:border-dark-border shadow-lg z-20">
          {/* Search */}
          <div className="p-2 border-b border-gray-100 dark:border-dark-border">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tags..."
                className="w-full pl-8 pr-3 py-1.5 text-sm rounded border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-1 focus:ring-brand-primary"
              />
            </div>
          </div>

          {/* Selected tags */}
          {selectedTags.length > 0 && (
            <div className="p-2 border-b border-gray-100 dark:border-dark-border">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-gray-500 dark:text-gray-400">Selected</span>
                <button
                  onClick={handleClearAll}
                  className="text-xs text-gray-400 hover:text-red-500"
                >
                  Clear all
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {selectedTags.map((tagName) => {
                  const tag = tags.find((t) => t.name === tagName);
                  return (
                    <span
                      key={tagName}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full"
                      style={{
                        backgroundColor: `${tag?.color || "#6B7280"}20`,
                        color: tag?.color || "#6B7280",
                      }}
                    >
                      {tagName}
                      <button
                        onClick={() => handleToggleTag(tagName)}
                        className="hover:opacity-70"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tag list */}
          <div className="max-h-48 overflow-y-auto p-2">
            {loading ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-2">
                Loading...
              </p>
            ) : filteredTags.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-2">
                No tags found
              </p>
            ) : (
              <div className="space-y-1">
                {filteredTags.map((tag) => {
                  const isSelected = selectedTags.includes(tag.name);
                  return (
                    <button
                      key={tag.id}
                      onClick={() => handleToggleTag(tag.name)}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left text-sm transition-colors
                        ${isSelected
                          ? "bg-brand-primary/10"
                          : "hover:bg-gray-100 dark:hover:bg-dark-bg"
                        }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        readOnly
                        className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                      />
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span className="flex-1 text-gray-700 dark:text-gray-300 truncate">
                        {tag.name}
                      </span>
                      <span className="text-xs text-gray-400">
                        {tagCounts.get(tag.name) || tag.usageCount || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
